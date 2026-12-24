import React, { useState, useRef, useEffect } from 'react';
import './InlineAudioBar.css';

const DEFAULT_SPEEDS = ['0.5', '0.75', '1', '1.25'];

/**
 * Shared, iOS-Safari-safe, ultra-clean inline audio bar used across:
 * - Main Listen player (with speed menu)
 * - Student Recording playback (showSpeed={false})
 * - Teacher's Explanation (with 1.5x speed option)
 */
const InlineAudioBar = ({
    src,
    disabled = false,
    onComplete,
    speeds = DEFAULT_SPEEDS,
    initialSpeed = '1',
    showSpeed = true,
    label,
    onDecodeError,
}) => {
    const audioRef = useRef(null);
    const speedWrapRef = useRef(null);
    const hasCompletedPlayRef = useRef(false);
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [speed, setSpeed] = useState(String(initialSpeed));
    const [isSpeedOpen, setIsSpeedOpen] = useState(false);

    // Reset state cleanly whenever audio source changes
    useEffect(() => {
        hasCompletedPlayRef.current = false;
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        setIsSpeedOpen(false);
    }, [src]);

    // Sync playbackRate
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = parseFloat(speed);
        }
    }, [speed]);

    // Close speed popover on outside click / touch
    useEffect(() => {
        if (!isSpeedOpen) return;
        const handleOutside = (e) => {
            if (speedWrapRef.current && !speedWrapRef.current.contains(e.target)) {
                setIsSpeedOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('touchstart', handleOutside, { passive: true });
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('touchstart', handleOutside);
        };
    }, [isSpeedOpen]);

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
        setCurrentTime(0);
        if (onCompleteRef.current) onCompleteRef.current();
    };

    // 150ms iOS Safari end-of-track watchdog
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
        if (!audio || !src || disabled) return;

        try {
            if (audio.paused) {
                hasCompletedPlayRef.current = false;
                if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.15)) {
                    audio.currentTime = 0;
                    setCurrentTime(0);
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
            console.warn('[InlineAudioBar] Playback failed:', err);
            setIsPlaying(false);
        }
    };

    const handleLoadedMetadata = () => {
        const audio = audioRef.current;
        if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
            setDuration(audio.duration);
        }
    };

    const handleTimeUpdate = () => {
        if (hasCompletedPlayRef.current) return;
        const audio = audioRef.current;
        if (!audio) return;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
            setDuration(audio.duration);
        }
        setCurrentTime(audio.currentTime || 0);
        if (audio.duration > 0 && audio.currentTime >= audio.duration - 0.15 && audio.paused) {
            completePlaybackOnce();
        }
    };

    const handlePauseInternal = () => {
        const audio = audioRef.current;
        if (!audio) {
            setIsPlaying(false);
            return;
        }
        if (audio.ended || (audio.duration > 0 && audio.currentTime >= audio.duration - 0.15)) {
            completePlaybackOnce();
        } else {
            setIsPlaying(false);
        }
    };

    const handleSeek = (e) => {
        const audio = audioRef.current;
        const nextVal = parseFloat(e.target.value);
        if (!audio || !Number.isFinite(nextVal)) return;
        hasCompletedPlayRef.current = false;
        audio.currentTime = nextVal;
        setCurrentTime(nextVal);
    };

    const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

    return (
        <div className="iab-wrapper">
            {label && (
                <div className="iab-header-label">{label}</div>
            )}
            <div className={`iab-bar ${!showSpeed ? 'iab-bar--no-speed' : ''}`}>
                <audio
                    ref={audioRef}
                    src={src || undefined}
                    playsInline
                    preload="auto"
                    onLoadedMetadata={handleLoadedMetadata}
                    onDurationChange={handleLoadedMetadata}
                    onTimeUpdate={handleTimeUpdate}
                    onPause={handlePauseInternal}
                    onEnded={completePlaybackOnce}
                    onError={(e) => {
                        setIsPlaying(false);
                        if (onDecodeError) onDecodeError(e);
                    }}
                />

                <button
                    type="button"
                    className="iab-play-btn"
                    onClick={togglePlay}
                    disabled={disabled || !src}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                    {isPlaying ? (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <rect x="6" y="5" width="4" height="14" rx="1" />
                            <rect x="14" y="5" width="4" height="14" rx="1" />
                        </svg>
                    ) : (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <polygon points="8,5 19,12 8,19" />
                        </svg>
                    )}
                </button>

                <div className="iab-track-col">
                    <input
                        type="range"
                        className="iab-seek-slider"
                        min={0}
                        max={duration > 0 ? duration : 0.01}
                        step={0.05}
                        value={Math.min(currentTime, duration > 0 ? duration : 0.01)}
                        onChange={handleSeek}
                        disabled={!src || duration <= 0}
                        aria-label="Audio progress"
                        style={{ '--iab-pct': `${progressPct}%` }}
                    />
                </div>

                {showSpeed && (
                    <div className="iab-speed-wrap" ref={speedWrapRef}>
                        <button
                            type="button"
                            className={`iab-speed-btn ${speed !== '1' ? 'adjusted' : ''}`}
                            onClick={() => setIsSpeedOpen((o) => !o)}
                            aria-haspopup="listbox"
                            aria-expanded={isSpeedOpen}
                            aria-label={`Playback speed ${speed}x`}
                        >
                            <span>{speed}x</span>
                            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>

                        {isSpeedOpen && (
                            <div className="iab-speed-menu" role="listbox" aria-label="Playback speed options">
                                {speeds.map((opt) => {
                                    const isActive = speed === opt;
                                    return (
                                        <button
                                            key={opt}
                                            type="button"
                                            role="option"
                                            aria-selected={isActive}
                                            className={`iab-speed-option ${isActive ? 'active' : ''}`}
                                            onClick={() => {
                                                setSpeed(opt);
                                                setIsSpeedOpen(false);
                                            }}
                                        >
                                            <span>{opt}x</span>
                                            {isActive && (
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <polyline points="20 6 9 17 4 12" />
                                                </svg>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default InlineAudioBar;
