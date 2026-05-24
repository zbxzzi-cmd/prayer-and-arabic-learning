import React, { useState, useRef, useEffect } from 'react';
import { AudioManager } from '../../services/AudioManager';
import './AudioPlayer.css';

const AudioPlayer = ({ src, initialSpeed = 1.0, phraseId, onEnded }) => {
    const audioRef = useRef(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [speed, setSpeed] = useState(initialSpeed);
    const [activeSrc, setActiveSrc] = useState(null);
    const [isCustom, setIsCustom] = useState(false);
    const [loading, setLoading] = useState(true);

    // 1. Load Audio Source (Prioritize Custom Blob)
    useEffect(() => {
        let objectUrl = null;
        let isMounted = true;

        const loadAudio = async () => {
            setLoading(true);
            try {
                if (phraseId && await AudioManager.hasRecording(phraseId)) {
                    // Try to get custom recording
                    const blob = await AudioManager.getRecording(phraseId);
                    if (blob && isMounted) {
                        objectUrl = URL.createObjectURL(blob);
                        setActiveSrc(objectUrl);
                        setIsCustom(true);
                        setLoading(false);
                        return;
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
    }, [src, phraseId]);

    // 2. Speed Control
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = speed;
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
                src={activeSrc}
                onTimeUpdate={handleTimeUpdate}
                onEnded={handleEndedInternal}
                onError={(e) => console.error("Audio tag error:", e)}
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
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="speed-select"
                >
                    <option value="0.5">0.5x</option>
                    <option value="0.75">0.75x</option>
                    <option value="1.0">1x</option>
                    <option value="1.25">1.25x</option>
                </select>
            </div>

            {isCustom && <span title="Playing Teacher Audio" className="custom-indicator">🎤</span>}
        </div>
    );
};

export default AudioPlayer;
