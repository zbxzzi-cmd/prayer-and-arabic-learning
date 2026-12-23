import React, { useState, useRef, useEffect } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import './AudioPlayer.css';

const AudioPlayer = ({ src, initialSpeed = 1.0, phraseId, onEnded }) => {
    const audioRef = useRef(null);
    const hasCompletedPlayRef = useRef(false);
    const onEndedRef = useRef(onEnded);
    onEndedRef.current = onEnded;
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [speed, setSpeed] = useState(String(initialSpeed));
    const [activeSrc, setActiveSrc] = useState(null);
    const [isCustom, setIsCustom] = useState(false);
    const [loading, setLoading] = useState(true);
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());

    // Listen to global voice change
    useEffect(() => {
        const handler = (e) => {
            if (e.detail && e.detail.voice) {
                setStudentVoice(e.detail.voice);
            } else {
                setStudentVoice(VoiceTransformationService.getStudentVoice());
            }
        };
        window.addEventListener('reciter-voice-change', handler);
        return () => window.removeEventListener('reciter-voice-change', handler);
    }, []);

    // 1. Load Audio Source (Prioritize Custom Voice Recording; load as in-memory Blob URL for iOS Safari reliability)
    useEffect(() => {
        let objectUrl = null;
        let isMounted = true;
        const abortCtrl = new AbortController();
        hasCompletedPlayRef.current = false;
        setIsPlaying(false);
        setProgress(0);

        const loadAudio = async () => {
            setLoading(true);
            try {
                if (phraseId) {
                    const voiceKey = studentVoice === VOICE_TYPES.SISTER ? 'female' : 'male';
                    const details = await AudioManager.getRecordingDetails(phraseId, voiceKey);

                    if (!isMounted) return;

                    if (details.exists && details.url) {
                        // Check if on-the-fly client-side voice conversion is needed
                        // (e.g. if student wants sister voice, but only male/original is saved on server)
                        const teacherBase = VoiceTransformationService.getTeacherBaseGender();
                        const needsTransformation = details.isFallback && (
                            (studentVoice === VOICE_TYPES.SISTER && !details.availableVoices?.female && teacherBase === 'male') ||
                            (studentVoice === VOICE_TYPES.BROTHER && !details.availableVoices?.male && teacherBase === 'female')
                        );

                        try {
                            const audioRes = await fetch(details.url, { signal: abortCtrl.signal });
                            if (audioRes.ok) {
                                const rawBlob = await audioRes.blob();
                                if (!isMounted) return;

                                if (needsTransformation) {
                                    try {
                                        const transformed = await VoiceTransformationService.transformVoice(rawBlob, {
                                            targetVoice: studentVoice,
                                            sourceGender: teacherBase
                                        });
                                        if (isMounted) {
                                            objectUrl = transformed.url;
                                            setActiveSrc(objectUrl);
                                            setIsCustom(true);
                                            setLoading(false);
                                            return;
                                        }
                                        URL.revokeObjectURL(transformed.url);
                                        return;
                                    } catch (dspErr) {
                                        console.warn('[AudioPlayer] Client DSP transformation fallback to raw audio:', dspErr);
                                    }
                                }

                                if (isMounted) {
                                    // Play from local Blob URL so iOS Safari never stalls on HTTP 206 byte-range requests
                                    objectUrl = URL.createObjectURL(rawBlob);
                                    setActiveSrc(objectUrl);
                                    setIsCustom(true);
                                    setLoading(false);
                                    return;
                                }
                            }
                        } catch (blobErr) {
                            if (blobErr?.name === 'AbortError' || !isMounted) return;
                            console.warn('[AudioPlayer] Blob fetch fallback to direct URL:', blobErr);
                        }

                        if (isMounted) {
                            setActiveSrc(details.url);
                            setIsCustom(true);
                            setLoading(false);
                            return;
                        }
                    }
                }
            } catch (e) {
                if (e?.name === 'AbortError' || !isMounted) return;
                console.warn("Error checking custom audio:", e);
            }

            // Fallback to default
            if (isMounted) {
                setActiveSrc(src);
                setIsCustom(false);
                setLoading(false);
            }
        };

        loadAudio();

        return () => {
            isMounted = false;
            abortCtrl.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [src, phraseId, studentVoice]);

    // 2. Speed Control
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = parseFloat(speed);
        }
    }, [speed]);

    // 3. Playback Logic
    const completePlaybackOnce = () => {
        if (hasCompletedPlayRef.current) return;
        hasCompletedPlayRef.current = true;
        const audio = audioRef.current;
        if (audio) {
            try {
                audio.pause();
                audio.currentTime = 0;
            } catch {
                // Ignore seek/pause error on unready media
            }
        }
        setIsPlaying(false);
        setProgress(0);
        if (onEndedRef.current) onEndedRef.current();
    };

    // 150ms iOS Safari end-of-track watchdog (catches 2nd/3rd listens when Safari skips 'ended')
    useEffect(() => {
        if (!isPlaying) return;
        const timer = setInterval(() => {
            const audio = audioRef.current;
            if (!audio) return;
            if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.15)) {
                completePlaybackOnce();
            }
        }, 150);
        return () => clearInterval(timer);
    }, [isPlaying]);

    const togglePlay = async () => {
        const audio = audioRef.current;
        if (!audio || !activeSrc) return;

        try {
            if (audio.paused) {
                hasCompletedPlayRef.current = false;
                if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.15)) {
                    audio.currentTime = 0;
                }
                audio.volume = 1.0;
                audio.playbackRate = parseFloat(speed);
                await audio.play();
                setIsPlaying(true);
            } else {
                audio.pause();
                setIsPlaying(false);
            }
        } catch (err) {
            console.error("Playback failed:", err);
            setIsPlaying(false);
            alert("Could not play audio. Please ensure a teacher recording exists.");
        }
    };

    const handleTimeUpdate = () => {
        if (hasCompletedPlayRef.current) return;
        const audio = audioRef.current;
        if (!audio) return;
        const current = audio.currentTime;
        const duration = audio.duration;
        if (duration > 0) {
            setProgress((current / duration) * 100);
            if (current >= duration - 0.15 && audio.paused) {
                completePlaybackOnce();
            }
        }
    };

    const handlePauseInternal = () => {
        const audio = audioRef.current;
        if (!audio) {
            setIsPlaying(false);
            return;
        }
        // iOS Safari sometimes pauses at the very end without dispatching 'ended'
        if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.15)) {
            completePlaybackOnce();
        } else {
            setIsPlaying(false);
        }
    };

    const handleEndedInternal = () => {
        completePlaybackOnce();
    };

    return (
        <div className={`audio-player ${isCustom ? 'custom-active' : ''}`}>
            <audio
                ref={audioRef}
                src={activeSrc || undefined}
                playsInline
                preload="auto"
                onTimeUpdate={handleTimeUpdate}
                onPause={handlePauseInternal}
                onEnded={handleEndedInternal}
                onError={(e) => {
                    const mediaErr = e?.currentTarget?.error;
                    if (mediaErr?.code === 1) return; // Ignore expected abort on rapid section/phrase switch
                    if (!isCustom) {
                        setActiveSrc(null); // Graceful fallback when optional default .mp3 isn't bundled yet
                        return;
                    }
                    console.warn('[AudioPlayer] Audio could not be decoded:', mediaErr?.message || mediaErr?.code || 'unknown');
                }}
            />

            <button className="play-btn" onClick={togglePlay} disabled={loading || !activeSrc} aria-label={isPlaying ? 'Pause' : 'Play'}>
                {isPlaying ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <rect x="6" y="5" width="4" height="14" rx="1" />
                        <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <polygon points="8,5 19,12 8,19" />
                    </svg>
                )}
            </button>

            <div className="progress-bar-container">
                <div className="progress-bar" style={{ width: `${progress}%` }}></div>
            </div>

            <div className="speed-controls">
                <select
                    value={speed}
                    onChange={(e) => setSpeed(e.target.value)}
                    className="speed-select"
                >
                    <option value="0.5">0.5x</option>
                    <option value="0.75">0.75x</option>
                    <option value="1">1x</option>
                    <option value="1.25">1.25x</option>
                </select>
            </div>

            {/* Reciter Voice Switcher (Brother / Sister) */}
            <div className="player-voice-toggle">
                <button
                    type="button"
                    className={`voice-choice-btn ${studentVoice === VOICE_TYPES.BROTHER ? 'active' : ''}`}
                    onClick={() => VoiceTransformationService.setStudentVoice(VOICE_TYPES.BROTHER)}
                    title="Brother's voice (Male)"
                >
                    🧔 Bro
                </button>
                <button
                    type="button"
                    className={`voice-choice-btn ${studentVoice === VOICE_TYPES.SISTER ? 'active' : ''}`}
                    onClick={() => VoiceTransformationService.setStudentVoice(VOICE_TYPES.SISTER)}
                    title="Sister's voice (Female)"
                >
                    🧕 Sis
                </button>
            </div>

            {isCustom && (
                <span
                    title={`Playing Teacher Audio (${studentVoice === VOICE_TYPES.BROTHER ? "Brother's" : "Sister's"} Voice)`}
                    className="custom-indicator"
                >
                    🎤
                </span>
            )}
        </div>
    );
};

export default AudioPlayer;
