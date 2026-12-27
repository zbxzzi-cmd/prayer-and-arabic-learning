import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import { getGuidedStepAudioIds } from '../../utils/guidedLinks';
import MissingImageDropBox from '../MissingImageDropBox/MissingImageDropBox';
import SuperadminImageDeleteButton from '../MissingImageDropBox/SuperadminImageDeleteButton';
import { getVisualFilenameFromPath, useVisualInventory } from '../../utils/imageUpload';
import './GuidedRepetition.css';

const REP_OPTIONS = [3, 5, 10];

function buildPlaylist(section, phrases, targetReps) {
    const steps = [];
    const chainReps = Math.min(targetReps, 3);
    const linkIds = getGuidedStepAudioIds(section, PrayerModeService.getMode());
    for (let i = 0; i < phrases.length; i++) {
        steps.push({
            type: 'single',
            audioId: phrases[i].id,
            phrase: phrases[i],
            phrases: [phrases[i]],
            reps: targetReps,
            label: `Phrase ${i + 1}`,
        });
        if (i > 0) {
            steps.push({
                type: 'link',
                audioId: linkIds.link(i),
                phrases: [phrases[i - 1], phrases[i]],
                reps: targetReps,
                label: `Link ${i} → ${i + 1}`,
            });
        }
        // Milestone Snowball after Phrase 3 (if section has more than 3 phrases)
        if (i === 2 && phrases.length > 3) {
            steps.push({
                type: 'milestone',
                audioId: linkIds.milestone(),
                phrases: phrases.slice(0, 3),
                reps: chainReps,
                label: 'Milestone: Phrases 1–3',
            });
        }
    }
    // Final Full Run for sections with 3+ phrases
    if (phrases.length >= 3) {
        steps.push({
            type: 'full',
            audioId: linkIds.full(),
            phrases: [...phrases],
            reps: chainReps,
            label: 'Final Run: Full Section',
        });
    }
    return steps;
}

function getTurnDurationMs(phrases, measuredAudioMs = 0) {
    if (Number.isFinite(measuredAudioMs) && measuredAudioMs > 0) {
        return Math.max(3000, Math.round(measuredAudioMs * 1.15 + 1000));
    }
    const words = phrases
        .map(p => (p.transliteration || '').trim().split(/\s+/).filter(Boolean).length)
        .reduce((a, b) => a + b, 0);
    return Math.max(3000, Math.round(words * 650 + 1000));
}

function getPreferredMimeType() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
    return candidates.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
}

const GuidedRepetition = ({ section, onComplete }) => {
    const [targetReps, setTargetReps] = useState(3);
    const [playlist, setPlaylist] = useState([]);
    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [repetitionCount, setRepetitionCount] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [phase, setPhase] = useState('idle'); // 'idle' | 'listen' | 'turn'
    const [isFinished, setIsFinished] = useState(false);
    const [hasAwarded, setHasAwarded] = useState(false);
    const [imgFailed, setImgFailed] = useState(false);
    const [uploadedVisuals, setUploadedVisuals] = useState({});
    const { isKnownMissing, resolveUrl } = useVisualInventory();
    const [audioNotice, setAudioNotice] = useState('');
    const [audioUrls, setAudioUrls] = useState({});
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());

    // Fade / per-card Peek hint on final repetition & "Your turn"
    const [fadeEnabled, setFadeEnabled] = useState(true);
    const [peekedIds, setPeekedIds] = useState({});

    // Dynamic "Your turn" countdown bar state
    const [turnDurationMs, setTurnDurationMs] = useState(0);
    const [turnRemainingMs, setTurnRemainingMs] = useState(0);
    const [isReplaying, setIsReplaying] = useState(false);

    // Hide Text hint toast when toggled
    const [hideTextHint, setHideTextHint] = useState('');
    const hideHintTimerRef = useRef(null);

    const handleToggleHideText = () => {
        setFadeEnabled(prev => {
            const next = !prev;
            setHideTextHint(
                next
                    ? 'Memory boost on! Hides transliteration on the last rep so you practice from memory'
                    : 'No worries! Transliteration stays visible on every repetition'
            );
            if (hideHintTimerRef.current) clearTimeout(hideHintTimerRef.current);
            hideHintTimerRef.current = setTimeout(() => setHideTextHint(''), 2800);
            return next;
        });
    };

    // One-time dismissible micro-tip on first "Your turn"
    const [showTurnTip, setShowTurnTip] = useState(() => {
        try {
            return localStorage.getItem('salat-gr-turn-tip-seen') !== '1';
        } catch {
            return false;
        }
    });

    const dismissTurnTip = () => {
        setShowTurnTip(false);
        try {
            localStorage.setItem('salat-gr-turn-tip-seen', '1');
        } catch { /* ignore */ }
    };

    // Optional local-only self-recording (zero ONNX/MFCC)
    const [isRecordingSelf, setIsRecordingSelf] = useState(false);
    const [selfAudioUrl, setSelfAudioUrl] = useState(null);
    const [isPlayingSelf, setIsPlayingSelf] = useState(false);
    const [micError, setMicError] = useState('');

    // Inline <audio playsInline> elements (iOS Safari safe)
    const teacherAudioRef = useRef(null);
    const selfAudioRef = useRef(null);
    const timerRef = useRef(null);
    const countdownIntervalRef = useRef(null);
    const lastAudioDurationMsRef = useRef(0);
    const turnRemainingRef = useRef(0);
    const mediaRecorderRef = useRef(null);
    const micStreamRef = useRef(null);
    const selfChunksRef = useRef([]);
    const selfUrlRef = useRef(null);

    const isPlayingRef = useRef(false);
    const audioUrlsRef = useRef({});
    const playlistRef = useRef([]);
    const stepIndexRef = useRef(0);
    const repCountRef = useRef(0);
    const advanceAfterTurnRef = useRef(null);

    useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
    useEffect(() => { audioUrlsRef.current = audioUrls; }, [audioUrls]);
    useEffect(() => { playlistRef.current = playlist; }, [playlist]);
    useEffect(() => { stepIndexRef.current = currentStepIndex; }, [currentStepIndex]);
    useEffect(() => { repCountRef.current = repetitionCount; }, [repetitionCount]);

    const releaseMicTracks = useCallback(() => {
        if (micStreamRef.current) {
            micStreamRef.current.getTracks().forEach(track => {
                try { track.stop(); } catch { /* ignore */ }
            });
            micStreamRef.current = null;
        }
    }, []);

    const clearSelfRecording = useCallback(() => {
        if (selfAudioRef.current) {
            selfAudioRef.current.pause();
            selfAudioRef.current.currentTime = 0;
        }
        setIsPlayingSelf(false);
        if (selfUrlRef.current) {
            URL.revokeObjectURL(selfUrlRef.current);
            selfUrlRef.current = null;
        }
        setSelfAudioUrl(null);
    }, []);

    const stopSelfRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            try { mediaRecorderRef.current.stop(); } catch { /* ignore */ }
        }
        releaseMicTracks();
        setIsRecordingSelf(false);
    }, [releaseMicTracks]);

    const clearTurnCountdown = useCallback(() => {
        if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
        }
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const pauseTurnCountdown = useCallback(() => {
        clearTurnCountdown();
        isPlayingRef.current = false;
        setIsPlaying(false);
    }, [clearTurnCountdown]);

    const startTurnCountdown = useCallback((ms) => {
        clearTurnCountdown();
        const safeMs = Math.max(100, ms);
        turnRemainingRef.current = safeMs;
        setTurnRemainingMs(safeMs);
        countdownIntervalRef.current = setInterval(() => {
            const next = Math.max(0, turnRemainingRef.current - 100);
            turnRemainingRef.current = next;
            setTurnRemainingMs(next);
            if (next <= 0) {
                clearTurnCountdown();
                if (advanceAfterTurnRef.current) {
                    const fn = advanceAfterTurnRef.current;
                    advanceAfterTurnRef.current = null;
                    fn();
                }
            }
        }, 100);
    }, [clearTurnCountdown]);

    const stopTeacherPlayback = useCallback(() => {
        clearTurnCountdown();
        advanceAfterTurnRef.current = null;
        setIsReplaying(false);
        const el = teacherAudioRef.current;
        if (el) {
            el.onended = null;
            el.onerror = null;
            el.pause();
            try { el.currentTime = 0; } catch { /* ignore */ }
        }
        setPhase('idle');
    }, [clearTurnCountdown]);

    useEffect(() => {
        const handler = (e) => {
            if (e.detail?.target === 'visuals' && e.detail?.filename) {
                if (e.detail?.url) {
                    setUploadedVisuals(prev => ({ ...prev, [e.detail.filename]: e.detail.url }));
                    setImgFailed(false);
                } else {
                    setUploadedVisuals(prev => {
                        const next = { ...prev };
                        delete next[e.detail.filename];
                        return next;
                    });
                    setImgFailed(true);
                }
            }
        };
        window.addEventListener('visual-image-updated', handler);
        return () => window.removeEventListener('visual-image-updated', handler);
    }, []);

    // Listen to global Brother/Sister voice changes
    useEffect(() => {
        const handler = (e) => {
            setStudentVoice(e.detail?.voice || VoiceTransformationService.getStudentVoice());
        };
        window.addEventListener('reciter-voice-change', handler);
        return () => window.removeEventListener('reciter-voice-change', handler);
    }, []);

    // Preload exact teacher audio Blob URLs (Brother/Sister voice + offline cache)
    useEffect(() => {
        let isMounted = true;
        const createdUrls = [];
        const phrases = PrayerModeService.getPhrasesForSection(section);
        const voiceKey = studentVoice === VOICE_TYPES.SISTER ? 'female' : 'male';

        const preloadAll = async () => {
            const urlMap = {};
            // Preload individual phrases
            const idsToLoad = phrases.map(p => ({ id: p.id, fallback: p.audio }));
            // Also preload any continuous linked/milestone/full clips recorded in TeacherDashboard
            const builtSteps = buildPlaylist(section, phrases, targetReps);
            builtSteps.forEach(step => {
                if (step.type !== 'single' && step.audioId) {
                    idsToLoad.push({ id: step.audioId, fallback: null });
                }
            });

            await Promise.all(idsToLoad.map(async (entry) => {
                try {
                    const details = await AudioManager.getRecordingDetails(entry.id, voiceKey);
                    if (details?.exists && details?.url) {
                        const res = await fetch(details.url);
                        if (res.ok) {
                            const blob = await res.blob();
                            const objUrl = URL.createObjectURL(blob);
                            createdUrls.push(objUrl);
                            urlMap[entry.id] = objUrl;
                            return;
                        }
                    }
                } catch {
                    // Fallback below
                }
                if (entry.fallback) urlMap[entry.id] = entry.fallback;
            }));
            if (isMounted) setAudioUrls(urlMap);
        };

        preloadAll();

        return () => {
            isMounted = false;
            createdUrls.forEach(u => URL.revokeObjectURL(u));
        };
    }, [section, studentVoice]);

    // Build playlist whenever section or targetReps changes
    useEffect(() => {
        stopTeacherPlayback();
        stopSelfRecording();
        clearSelfRecording();
        setIsPlaying(false);
        setAudioNotice('');
        setMicError('');
        setPeekedIds({});
        const phrases = PrayerModeService.getPhrasesForSection(section);
        if (!phrases || phrases.length === 0) {
            setPlaylist([]);
            return;
        }
        setPlaylist(buildPlaylist(section, phrases, targetReps));
        setCurrentStepIndex(0);
        setRepetitionCount(0);
        setIsFinished(false);
    }, [section, targetReps, stopTeacherPlayback, stopSelfRecording, clearSelfRecording]);

    // Reset per-step UI state on step change
    useEffect(() => {
        setImgFailed(false);
        setPeekedIds({});
        setMicError('');
        stopSelfRecording();
        clearSelfRecording();
    }, [currentStepIndex, section, stopSelfRecording, clearSelfRecording]);

    // Cleanup everything on unmount
    useEffect(() => {
        return () => {
            stopTeacherPlayback();
            stopSelfRecording();
            clearSelfRecording();
        };
    }, [stopTeacherPlayback, stopSelfRecording, clearSelfRecording]);

    const completeSection = useCallback(() => {
        stopTeacherPlayback();
        stopSelfRecording();
        setIsPlaying(false);
        setIsFinished(true);
        if (!hasAwarded) {
            setHasAwarded(true);
            ProgressionManager.addHasanat(40, 'guided_repetition');
            ProgressService.markActivityComplete(section.id, 'guided_memorization');
            if (onComplete) onComplete('guided_memorization');
        }
    }, [hasAwarded, onComplete, section?.id, stopTeacherPlayback, stopSelfRecording]);

    const playStepFromRef = useCallback(() => {
        stopTeacherPlayback();
        if (!isPlayingRef.current) return;

        const list = playlistRef.current;
        const idx = stepIndexRef.current;
        const step = list[idx];
        if (!step) return;

        const clipPhrases = step.phrases;

        // Reset duration accumulator at the start of EACH repetition (1 single pass only)
        lastAudioDurationMsRef.current = 0;

        const moveNextAfterTurn = () => {
            if (!isPlayingRef.current) return;
            dismissTurnTip();
            setPhase('idle');
            setPeekedIds({});
            const currentRep = repCountRef.current;
            if (currentRep < step.reps - 1) {
                const nextRep = currentRep + 1;
                repCountRef.current = nextRep;
                setRepetitionCount(nextRep);
                timerRef.current = setTimeout(() => playStepFromRef(), 250);
            } else {
                repCountRef.current = 0;
                setRepetitionCount(0);
                if (idx < list.length - 1) {
                    const nextIdx = idx + 1;
                    stepIndexRef.current = nextIdx;
                    setCurrentStepIndex(nextIdx);
                    timerRef.current = setTimeout(() => playStepFromRef(), 350);
                } else {
                    completeSection();
                }
            }
        };

        const startYourTurnPause = () => {
            if (!isPlayingRef.current) return;
            setPeekedIds({}); // Fresh recall state even if user peeked during final listen rep
            setPhase('turn');
            advanceAfterTurnRef.current = moveNextAfterTurn;
            const pauseMs = getTurnDurationMs(clipPhrases, lastAudioDurationMsRef.current);
            setTurnDurationMs(pauseMs);
            startTurnCountdown(pauseMs);
        };

        const playClipAt = (clipIdx) => {
            if (!isPlayingRef.current) return;
            if (clipIdx >= clipPhrases.length) {
                const currentRep = repCountRef.current;
                const shouldPauseForTurn = (step.reps === 10 && currentRep === 4) || currentRep === step.reps - 1;
                if (shouldPauseForTurn) {
                    startYourTurnPause();
                } else {
                    moveNextAfterTurn();
                }
                return;
            }

            setPhase('listen');
            const phrase = clipPhrases[clipIdx];
            const src = audioUrlsRef.current[phrase.id] || phrase.audio;
            const el = teacherAudioRef.current;

            if (!src || !el) {
                setAudioNotice("We're very sorry, teacher clip is coming soon — let's move to your turn");
                timerRef.current = setTimeout(() => playClipAt(clipIdx + 1), 1600);
                return;
            }

            let hasCompleted = false;
            const finishClip = () => {
                if (hasCompleted) return;
                hasCompleted = true;
                if (Number.isFinite(el.duration) && el.duration > 0) {
                    lastAudioDurationMsRef.current += el.duration * 1000;
                }
                el.onended = null;
                el.onerror = null;
                el.pause();
                try { el.currentTime = 0; } catch { /* ignore */ }
                setAudioNotice('');
                playClipAt(clipIdx + 1);
            };

            el.src = src;
            el.onended = finishClip;
            el.onerror = () => {
                setAudioNotice("We're very sorry for the hiccup! Audio is unavailable right now — moving to your turn");
                timerRef.current = setTimeout(() => finishClip(), 1400);
            };

            setAudioNotice('');
            el.play().catch(() => {
                setAudioNotice("We're very sorry for affecting your learning experience 😢 — audio could not autoplay, moving to your turn");
                timerRef.current = setTimeout(() => finishClip(), 1400);
            });
        };

        // Prefer the dedicated continuous teacher clip for link/milestone/full steps if recorded
        const continuousUrl = step.type !== 'single' && step.audioId
            ? audioUrlsRef.current[step.audioId]
            : null;
        if (continuousUrl && teacherAudioRef.current) {
            setPhase('listen');
            const el = teacherAudioRef.current;
            let hasCompleted = false;
            const finishContinuous = () => {
                if (hasCompleted) return;
                hasCompleted = true;
                if (Number.isFinite(el.duration) && el.duration > 0) {
                    lastAudioDurationMsRef.current = el.duration * 1000;
                }
                el.onended = null;
                el.onerror = null;
                el.pause();
                try { el.currentTime = 0; } catch { /* ignore */ }
                setAudioNotice('');
                const currentRep = repCountRef.current;
                const shouldPauseForTurn = (step.reps === 10 && currentRep === 4) || currentRep === step.reps - 1;
                if (shouldPauseForTurn) {
                    startYourTurnPause();
                } else {
                    moveNextAfterTurn();
                }
            };
            el.src = continuousUrl;
            el.onended = finishContinuous;
            el.onerror = () => playClipAt(0);
            setAudioNotice('');
            el.play().catch(() => playClipAt(0));
            return;
        }

        playClipAt(0);
    }, [completeSection, stopTeacherPlayback]);

    const handleTogglePlay = () => {
        if (isRecordingSelf) {
            stopSelfRecording();
        }
        if (selfAudioRef.current) {
            selfAudioRef.current.pause();
            setIsPlayingSelf(false);
        }

        // Stay inside "Your turn" when pausing/resuming — only pause/resume the countdown timer
        if (phase === 'turn') {
            if (isPlaying) {
                pauseTurnCountdown();
            } else {
                isPlayingRef.current = true;
                setIsPlaying(true);
                if (advanceAfterTurnRef.current) {
                    const remaining = turnRemainingRef.current > 0
                        ? turnRemainingRef.current
                        : getTurnDurationMs(playlistRef.current[stepIndexRef.current]?.phrases || [], lastAudioDurationMsRef.current);
                    startTurnCountdown(remaining);
                } else {
                    handleSkipTurn();
                }
            }
            return;
        }

        if (isPlaying) {
            isPlayingRef.current = false;
            setIsPlaying(false);
            setAudioNotice('');
            stopTeacherPlayback();
        } else {
            isPlayingRef.current = true;
            setIsPlaying(true);
            playStepFromRef();
        }
    };

    const handleSkipTurn = () => {
        if (showTurnTip) dismissTurnTip();
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        if (advanceAfterTurnRef.current) {
            const fn = advanceAfterTurnRef.current;
            advanceAfterTurnRef.current = null;
            fn();
        }
    };

    const handlePrevStep = () => {
        stopTeacherPlayback();
        setAudioNotice('');
        const nextIdx = Math.max(0, currentStepIndex - 1);
        repCountRef.current = 0;
        stepIndexRef.current = nextIdx;
        setRepetitionCount(0);
        setCurrentStepIndex(nextIdx);
        if (isPlayingRef.current) {
            timerRef.current = setTimeout(() => playStepFromRef(), 150);
        }
    };

    const handleManualNextStep = () => {
        stopTeacherPlayback();
        setAudioNotice('');
        repCountRef.current = 0;
        setRepetitionCount(0);
        if (currentStepIndex < playlist.length - 1) {
            const nextIdx = currentStepIndex + 1;
            stepIndexRef.current = nextIdx;
            setCurrentStepIndex(nextIdx);
            if (isPlayingRef.current) {
                timerRef.current = setTimeout(() => playStepFromRef(), 150);
            }
        } else {
            completeSection();
        }
    };

    const handleRestartSession = () => {
        stopTeacherPlayback();
        stopSelfRecording();
        clearSelfRecording();
        isPlayingRef.current = false;
        repCountRef.current = 0;
        stepIndexRef.current = 0;
        setAudioNotice('');
        setCurrentStepIndex(0);
        setRepetitionCount(0);
        setIsPlaying(false);
        setIsFinished(false);
    };

    // Optional local-only MediaRecorder ("Record & hear myself")
    // Replay teacher audio once during "Your turn", then reliably resume the countdown
    const handleReplayDuringTurn = () => {
        if (isRecordingSelf) {
            stopSelfRecording();
        }
        if (selfAudioRef.current) {
            selfAudioRef.current.pause();
            setIsPlayingSelf(false);
        }
        pauseTurnCountdown();
        const step = playlistRef.current[stepIndexRef.current];
        const el = teacherAudioRef.current;
        if (!step || !el) return;

        const resumeCountdown = () => {
            el.onended = null;
            el.onerror = null;
            el.ontimeupdate = null;
            setIsReplaying(false);
            if (advanceAfterTurnRef.current) {
                isPlayingRef.current = true;
                setIsPlaying(true);
                const remaining = turnRemainingRef.current > 0
                    ? turnRemainingRef.current
                    : getTurnDurationMs(step.phrases, lastAudioDurationMsRef.current);
                startTurnCountdown(remaining);
            }
        };

        if (isReplaying) {
            el.pause();
            try { el.currentTime = 0; } catch { /* ignore */ }
            resumeCountdown();
            return;
        }

        const continuousUrl = step.type !== 'single' && step.audioId ? audioUrlsRef.current[step.audioId] : null;
        const sources = continuousUrl
            ? [continuousUrl]
            : step.phrases.map(p => audioUrlsRef.current[p.id] || p.audio).filter(Boolean);

        if (sources.length === 0) {
            resumeCountdown();
            return;
        }

        setIsReplaying(true);
        const playIdx = (i) => {
            if (i >= sources.length) {
                resumeCountdown();
                return;
            }
            let done = false;
            const finishOne = () => {
                if (done) return;
                done = true;
                el.onended = null;
                el.onerror = null;
                el.ontimeupdate = null;
                el.pause();
                try { el.currentTime = 0; } catch { /* ignore */ }
                playIdx(i + 1);
            };
            el.src = sources[i];
            try { el.currentTime = 0; } catch { /* ignore */ }
            el.onended = finishOne;
            el.onerror = finishOne;
            el.ontimeupdate = () => {
                if (Number.isFinite(el.duration) && el.duration > 0 && el.currentTime >= el.duration - 0.15) {
                    finishOne();
                }
            };
            el.play().catch(finishOne);
        };
        playIdx(0);
    };

    const handleToggleRecordSelf = async () => {
        setMicError('');
        if (isRecordingSelf) {
            stopSelfRecording();
            return;
        }

        // Auto-pause countdown during "Your turn" & stop any replay so Replay & Record never overlap
        if (phase === 'turn') {
            pauseTurnCountdown();
            if (teacherAudioRef.current) {
                teacherAudioRef.current.onended = null;
                teacherAudioRef.current.onerror = null;
                teacherAudioRef.current.pause();
            }
            setIsReplaying(false);
        } else if (isPlaying) {
            isPlayingRef.current = false;
            setIsPlaying(false);
            stopTeacherPlayback();
        }
        clearSelfRecording();

        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
            setMicError('Recording is not supported on this browser.');
            return;
        }

        try {
            // { audio: true } keeps iOS Safari mic preamp active (no competing AudioContext)
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            micStreamRef.current = stream;
            const mimeType = getPreferredMimeType();
            const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            selfChunksRef.current = [];

            recorder.ondataavailable = (ev) => {
                if (ev.data && ev.data.size > 0) {
                    selfChunksRef.current.push(ev.data);
                }
            };

            recorder.onstop = () => {
                releaseMicTracks();
                const blobType = recorder.mimeType || mimeType || 'audio/mp4';
                const blob = new Blob(selfChunksRef.current, { type: blobType });
                selfChunksRef.current = [];
                if (blob.size > 0) {
                    if (selfUrlRef.current) URL.revokeObjectURL(selfUrlRef.current);
                    const url = URL.createObjectURL(blob);
                    selfUrlRef.current = url;
                    setSelfAudioUrl(url);
                }
                setIsRecordingSelf(false);
            };

            recorder.start();
            setIsRecordingSelf(true);
        } catch {
            releaseMicTracks();
            setIsRecordingSelf(false);
            setMicError('Microphone permission is needed to record your voice.');
        }
    };

    const handlePlaySelf = () => {
        const el = selfAudioRef.current;
        if (!el || !selfAudioUrl) return;
        if (isPlayingSelf) {
            el.pause();
            try { el.currentTime = 0; } catch { /* ignore */ }
            setIsPlayingSelf(false);
            return;
        }
        if (isPlaying) {
            isPlayingRef.current = false;
            setIsPlaying(false);
            stopTeacherPlayback();
        }
        el.src = selfAudioUrl;
        el.onended = () => setIsPlayingSelf(false);
        el.onerror = () => setIsPlayingSelf(false);
        setIsPlayingSelf(true);
        el.play().catch(() => setIsPlayingSelf(false));
    };

    const activePhrases = PrayerModeService.getPhrasesForSection(section);
    if (!activePhrases || activePhrases.length === 0) {
        return (
            <div className="guided-repetition-container">
                <h3>Guided Memorization</h3>
                <p>No phrases available for this section yet.</p>
            </div>
        );
    }

    const currentStep = playlist[currentStepIndex];
    if (!currentStep) return <div className="loading">Preparing Repetition Playlist...</div>;

    const isFinalRep = currentStep.reps > 1 && repetitionCount === currentStep.reps - 1;
    const hideTranslitStep = fadeEnabled && (isFinalRep || phase === 'turn');
    const peekLabel = phase === 'turn' ? 'Try from memory · Tap to peek' : 'Listen without reading · Tap to peek';

    const handlePeekPhrase = (phraseId) => {
        setPeekedIds(prev => ({ ...prev, [phraseId]: true }));
        if (phase === 'turn') {
            pauseTurnCountdown();
        }
    };

    const renderThreeLayers = (phrase, compact = false) => {
        const isHidden = hideTranslitStep && !peekedIds[phrase.id];
        return (
            <div className={`gr-layers ${compact ? 'gr-layers--compact' : ''}`}>
                <p className="gr-arabic" dir="rtl">{phrase.arabic}</p>
                {phrase.transliteration && (
                    isHidden ? (
                        <button
                            type="button"
                            className="gr-peek-btn"
                            onClick={() => handlePeekPhrase(phrase.id)}
                        >
                            {peekLabel}
                        </button>
                    ) : (
                        <p className="gr-translit">{phrase.transliteration}</p>
                    )
                )}
                <span className="gr-divider" aria-hidden="true" />
                <p className="gr-translation">{phrase.translation}</p>
            </div>
        );
    };

    const renderContent = () => {
        if (currentStep.type === 'single') {
            const { phrase } = currentStep;
            const visualName = getVisualFilenameFromPath(phrase.image);
            const activeVisualSrc = (visualName && uploadedVisuals[visualName]) || resolveUrl(phrase.image);
            const isLongSingle =
                (phrase.transliteration || '').length > 48 ||
                (phrase.translation || '').length > 52;
            return (
                <div className={`step-content single ${isLongSingle ? 'step-content--long' : ''}`}>
                    {activeVisualSrc && !imgFailed && !isKnownMissing(phrase.image) ? (
                        <div className="visual-anchor">
                            <img
                                src={activeVisualSrc}
                                alt={phrase.visual_description || 'Visual Anchor'}
                                onError={() => setImgFailed(true)}
                            />
                            <SuperadminImageDeleteButton
                                targetPath={phrase.image}
                                onDeleted={() => {
                                    if (visualName) {
                                        setUploadedVisuals(prev => {
                                            const next = { ...prev };
                                            delete next[visualName];
                                            return next;
                                        });
                                    }
                                    setImgFailed(true);
                                }}
                            />
                        </div>
                    ) : phrase.image ? (
                        <MissingImageDropBox
                            targetPath={phrase.image}
                            description={phrase.visual_description}
                            fallback={phrase.visual_description ? (
                                <div className="visual-anchor-fallback">
                                    <p>{phrase.visual_description}</p>
                                </div>
                            ) : null}
                            onUploaded={(url) => {
                                if (visualName) setUploadedVisuals(prev => ({ ...prev, [visualName]: url }));
                                setImgFailed(false);
                            }}
                        />
                    ) : phrase.visual_description ? (
                        <div className="visual-anchor-fallback">
                            <p>{phrase.visual_description}</p>
                        </div>
                    ) : null}
                    {renderThreeLayers(phrase)}
                </div>
            );
        }

        const isLongStack = currentStep.phrases.some(p => (p.transliteration || '').length > 65);
        const isFullStack = currentStep.type === 'full';
        return (
            <div className="step-content stack">
                <div className={`stack-list ${currentStep.phrases.length === 2 ? 'stack-list--pair' : ''} ${isLongStack ? 'stack-list--long' : ''} ${isFullStack ? 'stack-list--full' : ''}`}>
                    {currentStep.phrases.map((phrase, idx) => (
                        <React.Fragment key={phrase.id}>
                            <div className="stack-card stack-card--focus">
                                {renderThreeLayers(phrase, true)}
                            </div>
                            {idx < currentStep.phrases.length - 1 && (
                                <div className="stack-arrow" aria-hidden="true">↓</div>
                            )}
                        </React.Fragment>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <div className={`guided-repetition-container ${phase === 'turn' ? 'is-turn' : ''} ${hideTranslitStep ? 'is-faded' : ''} ${currentStep.type === 'milestone' || currentStep.type === 'full' ? 'is-chain' : ''}`}>
            {/* Hidden inline <audio playsInline> elements for iOS Safari reliability */}
            <audio ref={teacherAudioRef} playsInline preload="auto" style={{ display: 'none' }} />
            <audio ref={selfAudioRef} playsInline preload="auto" style={{ display: 'none' }} />

            <header className="guided-header guided-header--compact">
                <div className="rep-selector" role="group" aria-label="Repetitions per step">
                    {REP_OPTIONS.map(opt => (
                        <button
                            key={opt}
                            type="button"
                            className={`rep-pill ${targetReps === opt ? 'active' : ''}`}
                            onClick={() => setTargetReps(opt)}
                        >
                            {opt}×
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    className={`fade-toggle-pill ${fadeEnabled ? 'active' : ''}`}
                    onClick={handleToggleHideText}
                    title="Hides transliteration on the final repetition"
                >
                    {fadeEnabled ? 'Hide Text: On' : 'Hide Text: Off'}
                </button>
                <span className="step-tracker">Step {currentStepIndex + 1} of {playlist.length}</span>
            </header>

            {isFinished ? (
                <div className="guided-victory-card">
                    <div style={{ fontSize: '4rem', marginBottom: '12px' }}>🧠✨</div>
                    <h3>Masha&apos;Allah, you did it!</h3>
                    <p>You should be very proud of yourself! You practiced every phrase and linked it all together in {section.title}!</p>
                    <div className="hasanat-reward">+40 Hasanat 💚</div>
                    <button className="guided-play-btn" onClick={handleRestartSession} style={{ marginTop: '20px' }}>
                        Start Over
                    </button>
                </div>
            ) : (
                <>
                    <div className="guided-progress-bar">
                        <div
                            className="guided-progress-fill"
                            style={{
                                width: (isPlaying || phase !== 'idle' || repetitionCount > 0)
                                    ? `${((repetitionCount + 1) / currentStep.reps) * 100}%`
                                    : '0%'
                            }}
                        ></div>
                    </div>
                    <div className="rep-counter">
                        {currentStep.type === 'single' && `Repetition ${repetitionCount + 1} of ${currentStep.reps}`}
                        {currentStep.type === 'link' && (
                            <span className="rep-counter-link">
                                <span>Now link these verses together!</span>
                                <span className="rep-fraction">{repetitionCount + 1}/{currentStep.reps}</span>
                            </span>
                        )}
                        {currentStep.type === 'milestone' && (
                            <span className="rep-counter-link">
                                <span>Big moment — now connect verses 1–3!</span>
                                <span className="rep-fraction">{repetitionCount + 1}/{currentStep.reps}</span>
                            </span>
                        )}
                        {currentStep.type === 'full' && (
                            <span className="rep-counter-link">
                                <span>Final run — now bring it all together!</span>
                                <span className="rep-fraction">{repetitionCount + 1}/{currentStep.reps}</span>
                            </span>
                        )}
                    </div>

                    <div className="phase-slot" role="status">
                        {hideTextHint ? (
                            <div className="guided-audio-notice">
                                {hideTextHint}
                            </div>
                        ) : phase === 'listen' ? (
                            <div className="phase-banner phase-banner--listen">
                                <span className="material-symbols-outlined gr-icon">headphones</span>
                                <span>Listen carefully...</span>
                            </div>
                        ) : phase === 'turn' ? (
                            <div className="turn-phase-wrap">
                                <div className="phase-banner phase-banner--turn">
                                    <span className="material-symbols-outlined gr-icon">record_voice_over</span>
                                    <span>Your turn — say it out loud!</span>
                                </div>
                                {turnDurationMs > 0 && (
                                    <div className="turn-countdown-track" aria-hidden="true">
                                        <div
                                            className="turn-countdown-fill"
                                            style={{ width: `${Math.min(100, Math.max(0, (turnRemainingMs / turnDurationMs) * 100))}%` }}
                                        />
                                    </div>
                                )}
                            </div>
                        ) : null}
                    </div>

                    {phase === 'turn' && showTurnTip && (
                        <div className="turn-tip-card">
                            <ul className="turn-tip-list">
                                <li><strong>Just say it out loud</strong> — no mic needed</li>
                                <li><strong>Record</strong> to hear yourself back</li>
                                <li><strong>Pause</strong> for more time, or <strong>Next →</strong> to skip</li>
                            </ul>
                            <button type="button" className="turn-tip-btn" onClick={dismissTurnTip}>
                                Got it
                            </button>
                        </div>
                    )}

                    {audioNotice && (
                        <div className="guided-audio-notice" role="status">
                            {audioNotice}
                        </div>
                    )}

                    <main className="focus-area">
                        {renderContent()}
                    </main>

                    <div className="controls-area">
                        {micError && <p className="self-mic-error">{micError}</p>}

                        {(phase === 'turn' || isRecordingSelf || selfAudioUrl) ? (
                            <>
                                <div className="audio-controller">
                                    <button
                                        className={`control-btn ${isPlaying ? '' : 'is-paused'}`}
                                        onClick={handleTogglePlay}
                                    >
                                        <span className="material-symbols-outlined gr-icon">
                                            {isPlaying ? 'pause' : 'play_arrow'}
                                        </span>
                                        <span>{isPlaying ? 'Pause' : 'Resume'}</span>
                                    </button>

                                    <button
                                        type="button"
                                        className={`guided-play-btn ${isRecordingSelf ? 'is-recording-main' : ''}`}
                                        onClick={handleToggleRecordSelf}
                                    >
                                        <span className="material-symbols-outlined gr-icon">
                                            {isRecordingSelf ? 'stop' : 'mic'}
                                        </span>
                                        <span>{isRecordingSelf ? 'Stop' : 'Record'}</span>
                                    </button>

                                    <button
                                        type="button"
                                        className={`control-btn replay-icon-btn ${isReplaying ? 'is-replaying' : ''}`}
                                        onClick={handleReplayDuringTurn}
                                        aria-label={isReplaying ? 'Stop replay' : 'Replay teacher audio'}
                                        title={isReplaying ? 'Stop replay' : 'Replay teacher audio'}
                                    >
                                        <span className="material-symbols-outlined gr-icon">
                                            {isReplaying ? 'stop' : 'replay'}
                                        </span>
                                        <span className="replay-btn-label">{isReplaying ? 'Stop' : 'Replay'}</span>
                                    </button>
                                </div>

                                {selfAudioUrl && (
                                    <button
                                        type="button"
                                        className="self-play-btn"
                                        onClick={handlePlaySelf}
                                    >
                                        <span className="material-symbols-outlined gr-icon">
                                            {isPlayingSelf ? 'stop' : 'play_arrow'}
                                        </span>
                                        <span>{isPlayingSelf ? 'Stop' : 'Play my voice'}</span>
                                    </button>
                                )}

                                <div className="turn-footer-links">
                                    <button
                                        type="button"
                                        className="turn-footer-link"
                                        onClick={handlePrevStep}
                                        disabled={currentStepIndex === 0}
                                    >
                                        ← Prev
                                    </button>
                                    <button
                                        type="button"
                                        className="turn-footer-link turn-footer-link--next"
                                        onClick={() => {
                                            if (showTurnTip) dismissTurnTip();
                                            handleManualNextStep();
                                        }}
                                    >
                                        {currentStepIndex === playlist.length - 1 ? 'Finish →' : 'Next →'}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="audio-controller">
                                    <button
                                        className="control-btn prev-btn"
                                        onClick={handlePrevStep}
                                        disabled={currentStepIndex === 0}
                                    >
                                        <span className="material-symbols-outlined gr-icon">skip_previous</span>
                                        <span>Prev</span>
                                    </button>

                                    <button
                                        className={`guided-play-btn ${isPlaying ? 'playing' : ''}`}
                                        onClick={handleTogglePlay}
                                    >
                                        <span className="material-symbols-outlined gr-icon">
                                            {isPlaying ? 'pause' : 'play_arrow'}
                                        </span>
                                        <span>{isPlaying ? 'Pause Loop' : 'Start Loop'}</span>
                                    </button>

                                    <button
                                        className="control-btn next-btn"
                                        onClick={handleManualNextStep}
                                    >
                                        <span>{currentStepIndex === playlist.length - 1 ? 'Finish' : 'Next'}</span>
                                        <span className="material-symbols-outlined gr-icon">
                                            {currentStepIndex === playlist.length - 1 ? 'check' : 'skip_next'}
                                        </span>
                                    </button>
                                </div>

                                <button
                                    className="reset-step-btn"
                                    onClick={() => {
                                        repCountRef.current = 0;
                                        setRepetitionCount(0);
                                        setPeekedIds({});
                                    }}
                                >
                                    Restart Repetitions
                                </button>
                            </>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default GuidedRepetition;
