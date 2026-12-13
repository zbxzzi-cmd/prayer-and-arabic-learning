import React, { useState, useRef, useEffect } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import './AudioPlayer.css';

const AudioPlayer = ({ src, initialSpeed = 1.0, phraseId, onEnded }) => {
    const audioRef = useRef(null);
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

    // 1. Load Audio Source (Prioritize Custom Voice Recording)
    useEffect(() => {
        let objectUrl = null;
        let isMounted = true;
        setIsPlaying(false);
        setProgress(0);

        const loadAudio = async () => {
            setLoading(true);
            try {
                if (phraseId) {
                    const voiceKey = studentVoice === VOICE_TYPES.SISTER ? 'female' : 'male';
                    const details = await AudioManager.getRecordingDetails(phraseId, voiceKey);

                    if (details.exists && details.url) {
                        // Check if on-the-fly client-side voice conversion is needed
                        // (e.g. if student wants sister voice, but only male/original is saved on server)
                        const teacherBase = VoiceTransformationService.getTeacherBaseGender();
                        const needsTransformation = details.isFallback && (
                            (studentVoice === VOICE_TYPES.SISTER && !details.availableVoices?.female && teacherBase === 'male') ||
                            (studentVoice === VOICE_TYPES.BROTHER && !details.availableVoices?.male && teacherBase === 'female')
                        );

                        if (needsTransformation) {
                            try {
                                const rawBlob = await fetch(details.url).then(r => r.blob());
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
                            } catch (dspErr) {
                                console.warn('[AudioPlayer] Client DSP transformation fallback to raw audio:', dspErr);
                            }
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
    const togglePlay = async () => {
        if (!audioRef.current || !activeSrc) return;

        try {
            if (audioRef.current.paused) {
                await audioRef.current.play();
                setIsPlaying(true);
            } else {
                audioRef.current.pause();
                setIsPlaying(false);
            }
        } catch (err) {
            console.error("Playback failed:", err);
            setIsPlaying(false);
            alert("Could not play audio. Please ensure a teacher recording exists.");
        }
    };

    const handleTimeUpdate = () => {
        const current = audioRef.current.currentTime;
        const duration = audioRef.current.duration;
        if (duration > 0) {
            setProgress((current / duration) * 100);
        }
    };

    const handleEndedInternal = () => {
        setIsPlaying(false);
        setProgress(0);
        if (onEnded) onEnded();
    };

    return (
        <div className={`audio-player ${isCustom ? 'custom-active' : ''}`}>
            <audio
                ref={audioRef}
                src={activeSrc || undefined}
                onTimeUpdate={handleTimeUpdate}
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

            <button className="play-btn" onClick={togglePlay} disabled={loading || !activeSrc}>
                {isPlaying ? '⏸' : '▶'}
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
