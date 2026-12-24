import React, { useState, useRef, useEffect } from 'react';
import { AudioManager } from '../../services/AudioManager';
import { AudioAnalysisService } from '../../services/AudioAnalysisService';
import { startWavRecordingSession } from '../../utils/wavRecorder';
import InlineAudioBar from '../AudioPlayer/InlineAudioBar';
import './Recorder.css';

const MAX_RECORDING_MS = 20000; // Generous 20s ceiling; always cleared on Stop/Redo
const STOP_POST_ROLL_MS = 250;  // Protects trailing soft letters (e.g. ـيم)

const Recorder = ({ phrase, onAnalysisComplete, onRecordingCaptured }) => {
    // Strict state machine: 'idle' | 'recording' | 'review' | 'analyzing' | 'results'
    const [stage, setStage] = useState('idle');
    const [isStopping, setIsStopping] = useState(false);
    const [mediaBlobUrl, setMediaBlobUrl] = useState(null);
    const [isPlayingPreview, setIsPlayingPreview] = useState(false);

    const recorderSessionRef = useRef(null);
    const pendingBlobRef = useRef(null);
    const recognitionRef = useRef(null);
    const liveTranscriptRef = useRef('');
    const previewAudioRef = useRef(null);

    const stopTimerRef = useRef(null);
    const maxDurationTimerRef = useRef(null);
    const requestIdRef = useRef(0);

    const clearTimers = () => {
        if (stopTimerRef.current) {
            clearTimeout(stopTimerRef.current);
            stopTimerRef.current = null;
        }
        if (maxDurationTimerRef.current) {
            clearTimeout(maxDurationTimerRef.current);
            maxDurationTimerRef.current = null;
        }
    };

    const stopSpeechRec = () => {
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // Ignore
            }
            recognitionRef.current = null;
        }
    };

    const cleanupAudioPreview = () => {
        if (previewAudioRef.current) {
            try {
                previewAudioRef.current.pause();
                previewAudioRef.current.currentTime = 0;
            } catch {
                // Ignore
            }
        }
        setIsPlayingPreview(false);
    };

    // Reset cleanly whenever phrase changes or component unmounts
    useEffect(() => {
        requestIdRef.current += 1;
        clearTimers();
        stopSpeechRec();
        cleanupAudioPreview();
        if (recorderSessionRef.current) {
            recorderSessionRef.current.abort();
            recorderSessionRef.current = null;
        }
        pendingBlobRef.current = null;
        if (onRecordingCaptured) onRecordingCaptured(null);
        setMediaBlobUrl(prev => {
            if (prev) URL.revokeObjectURL(prev);
            return null;
        });
        setIsStopping(false);
        setStage('idle');

        return () => {
            clearTimers();
            stopSpeechRec();
            cleanupAudioPreview();
            if (recorderSessionRef.current) {
                recorderSessionRef.current.abort();
                recorderSessionRef.current = null;
            }
        };
    }, [phrase?.id]);

    const startRecording = async () => {
        clearTimers();
        stopSpeechRec();
        cleanupAudioPreview();
        if (recorderSessionRef.current) {
            recorderSessionRef.current.abort();
            recorderSessionRef.current = null;
        }
        requestIdRef.current += 1;
        const mySessionId = requestIdRef.current;

        pendingBlobRef.current = null;
        if (mediaBlobUrl) {
            URL.revokeObjectURL(mediaBlobUrl);
            setMediaBlobUrl(null);
        }

        try {
            const session = await startWavRecordingSession();

            // If user navigated away before permission resolved, abort cleanly
            if (requestIdRef.current !== mySessionId) {
                session.abort();
                return;
            }

            recorderSessionRef.current = session;
            liveTranscriptRef.current = '';
            setIsStopping(false);

            // Optional Web Speech API parallel listener (only used as fallback if Wav2Vec2 fails)
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (SpeechRec) {
                try {
                    const rec = new SpeechRec();
                    rec.lang = 'ar-SA';
                    rec.continuous = true;
                    rec.interimResults = false;
                    rec.onresult = (evt) => {
                        let full = '';
                        for (let i = 0; i < evt.results.length; i++) {
                            full += (evt.results[i][0]?.transcript || '') + ' ';
                        }
                        liveTranscriptRef.current = full.trim();
                    };
                    rec.onerror = () => {};
                    rec.start();
                    recognitionRef.current = rec;
                } catch {
                    recognitionRef.current = null;
                }
            }

            setStage('recording');

            // Generous 20s safety cap (cleared immediately when user presses Stop)
            maxDurationTimerRef.current = setTimeout(() => {
                if (recorderSessionRef.current === session && requestIdRef.current === mySessionId) {
                    stopRecording();
                }
            }, MAX_RECORDING_MS);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            window.dispatchEvent(new CustomEvent('toast-notification', {
                detail: { message: 'Could not access microphone. Please check browser permissions.', type: 'error' }
            }));
            setStage('idle');
        }
    };

    const stopRecording = () => {
        const session = recorderSessionRef.current;
        if (!session || isStopping) return;

        clearTimers();
        setIsStopping(true);
        const mySessionId = requestIdRef.current;

        // 250ms post-roll captures soft trailing consonants/vowels (e.g. ـيم)
        stopTimerRef.current = setTimeout(async () => {
            stopTimerRef.current = null;
            stopSpeechRec();
            recorderSessionRef.current = null;

            try {
                const audioBlob = await session.stop();
                // Allow iOS Safari ~150ms to release PlayAndRecord earpiece route back to loudspeaker
                await new Promise((r) => setTimeout(r, 150));
                // Stale guard: ignore if user already hit Redo or switched phrase
                if (requestIdRef.current !== mySessionId) return;

                const audioUrl = URL.createObjectURL(audioBlob);
                pendingBlobRef.current = audioBlob;
                setMediaBlobUrl(audioUrl);
                setIsStopping(false);
                if (onRecordingCaptured) onRecordingCaptured(audioBlob);
                // Always enter Review state — NEVER auto-submit!
                setStage('review');
            } catch (stopErr) {
                console.error('Stop recording error:', stopErr);
                if (requestIdRef.current === mySessionId) {
                    setIsStopping(false);
                    setStage('idle');
                }
            }
        }, STOP_POST_ROLL_MS);
    };

    const handleTogglePreview = async () => {
        const audio = previewAudioRef.current;
        if (!mediaBlobUrl || !audio) return;

        if (isPlayingPreview) {
            audio.pause();
            audio.currentTime = 0;
            setIsPlayingPreview(false);
            return;
        }

        try {
            audio.volume = 1.0;
            audio.currentTime = 0;
            setIsPlayingPreview(true);
            await audio.play();
        } catch {
            setIsPlayingPreview(false);
        }
    };

    const handleRedo = () => {
        if (stage === 'analyzing') return;
        clearTimers();
        stopSpeechRec();
        cleanupAudioPreview();
        requestIdRef.current += 1;
        pendingBlobRef.current = null;
        if (mediaBlobUrl) {
            URL.revokeObjectURL(mediaBlobUrl);
            setMediaBlobUrl(null);
        }
        setIsStopping(false);
        setStage('idle');
    };

    const handleSubmitForAnalysis = async () => {
        const userBlob = pendingBlobRef.current;
        if (!userBlob || stage !== 'review') return;

        cleanupAudioPreview();
        requestIdRef.current += 1;
        const myReqId = requestIdRef.current;
        setStage('analyzing');

        // Fetch RAW / original un-shifted teacher recording (voice = null) for fair MFCC comparison
        let comparisonSource = null;
        try {
            const rawTeacherBlob = await AudioManager.getRecording(phrase.id, null);
            comparisonSource = rawTeacherBlob || phrase.audio;
        } catch {
            comparisonSource = phrase.audio;
        }

        const liveHint = liveTranscriptRef.current || null;
        const analysisResult = await AudioAnalysisService.analyzeAudio(
            comparisonSource,
            userBlob,
            phrase,
            liveHint
        );

        // Stale request guard: discard if user started a new recording or changed phrase
        if (requestIdRef.current !== myReqId) return;

        setStage('results');
        if (onAnalysisComplete) {
            onAnalysisComplete(analysisResult);
        }
    };

    return (
        <div className="recorder-container" data-stage={stage}>
            {stage === 'idle' && (
                <button type="button" className="record-btn-large" onClick={startRecording}>
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="9" y="2" width="6" height="12" rx="3" />
                        <path d="M5 10a7 7 0 0 0 14 0" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                    </svg>
                    <span>Tap to Recite</span>
                </button>
            )}

            {stage === 'recording' && (
                <div className="recording-ui">
                    <div className="pulse-ring"></div>
                    <p>{isStopping ? 'Finishing...' : 'Listening...'}</p>
                    <button
                        type="button"
                        className="stop-btn"
                        onClick={stopRecording}
                        disabled={isStopping}
                    >
                        {isStopping ? 'Saving...' : 'Stop'}
                    </button>
                </div>
            )}

            {stage === 'review' && (
                <div className="review-ui">
                    <p className="review-prompt">Review your recording before checking:</p>
                    <div className="review-actions-row">
                        <button
                            type="button"
                            className={`review-btn listen-btn ${isPlayingPreview ? 'playing' : ''}`}
                            onClick={handleTogglePreview}
                        >
                            {isPlayingPreview ? '⏸ Stop' : '▶ Listen'}
                        </button>
                        <button
                            type="button"
                            className="review-btn redo-btn"
                            onClick={handleRedo}
                        >
                            ↻ Redo
                        </button>
                        <button
                            type="button"
                            className="review-btn submit-btn"
                            onClick={handleSubmitForAnalysis}
                        >
                            Check Pronunciation ✓
                        </button>
                    </div>
                </div>
            )}

            {stage === 'analyzing' && (
                <div className="ai-feedback loading">
                    <span className="rec-ring-spinner" aria-hidden="true"></span>
                    <span>Analyzing Phonetics &amp; Arabic Letters...</span>
                </div>
            )}

            <audio
                ref={previewAudioRef}
                src={mediaBlobUrl || undefined}
                playsInline
                preload="auto"
                onEnded={() => setIsPlayingPreview(false)}
                onError={() => setIsPlayingPreview(false)}
                style={{ display: 'none' }}
            />
            {stage === 'results' && mediaBlobUrl && (
                <div className="result-ui">
                    <InlineAudioBar
                        src={mediaBlobUrl}
                        label="Your Recording"
                        showSpeed={false}
                    />
                    <div className="re-record-action">
                        <button type="button" className="re-record-pill-btn" onClick={handleRedo}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                                <polyline points="3 3 3 8 8 8" />
                            </svg>
                            <span>Record New Attempt</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Recorder;
