import React, { useState, useEffect, useRef } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import MissingImageDropBox from '../MissingImageDropBox/MissingImageDropBox';
import SuperadminImageDeleteButton from '../MissingImageDropBox/SuperadminImageDeleteButton';
import { getVisualFilenameFromPath, useVisualInventory } from '../../utils/imageUpload';
import './Flashcard.css';

const Flashcard = ({ phraseId, arabic, transliteration, translation, audio, image, visualDescription, hasChunks = false, onOpenBreakdown }) => {
    const [isFlipped, setIsFlipped] = useState(false);
    const [imgFailed, setImgFailed] = useState(false);
    const [uploadedImgUrl, setUploadedImgUrl] = useState(null);
    const { isKnownMissing, resolveUrl } = useVisualInventory();
    const [audioSrc, setAudioSrc] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());
    const audioRef = useRef(null);

    useEffect(() => {
        const handler = (e) => {
            setStudentVoice(e.detail?.voice || VoiceTransformationService.getStudentVoice());
        };
        window.addEventListener('reciter-voice-change', handler);
        return () => window.removeEventListener('reciter-voice-change', handler);
    }, []);

    // Preload exact teacher audio (Brother/Sister voice + Blob URL) just like AudioPlayer.jsx
    useEffect(() => {
        setIsFlipped(false);
        setImgFailed(false);
        setUploadedImgUrl(null);
        setIsPlaying(false);

        if (audioRef.current) {
            audioRef.current.onended = null;
            audioRef.current.onerror = null;
            audioRef.current.pause();
            try { audioRef.current.currentTime = 0; } catch { /* ignore */ }
        }

        let isMounted = true;
        let objectUrl = null;

        const preload = async () => {
            try {
                if (phraseId) {
                    const voiceKey = studentVoice === VOICE_TYPES.SISTER ? 'female' : 'male';
                    const details = await AudioManager.getRecordingDetails(phraseId, voiceKey);
                    if (!isMounted) return;

                    if (details?.exists && details?.url) {
                        const res = await fetch(details.url);
                        if (res.ok && isMounted) {
                            const blob = await res.blob();
                            objectUrl = URL.createObjectURL(blob);
                            setAudioSrc(objectUrl);
                            return;
                        }
                    }
                }
                if (isMounted) setAudioSrc(audio || null);
            } catch {
                if (isMounted) setAudioSrc(audio || null);
            }
        };

        preload();

        return () => {
            isMounted = false;
            if (audioRef.current) {
                audioRef.current.onended = null;
                audioRef.current.onerror = null;
                audioRef.current.pause();
            }
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [phraseId, audio, studentVoice]);

    useEffect(() => {
        const expectedName = getVisualFilenameFromPath(image);
        if (!expectedName) return undefined;
        const handler = (e) => {
            if (e.detail?.target === 'visuals' && e.detail?.filename === expectedName) {
                if (e.detail?.url) {
                    setUploadedImgUrl(e.detail.url);
                    setImgFailed(false);
                } else {
                    setUploadedImgUrl(null);
                    setImgFailed(true);
                }
            }
        };
        window.addEventListener('visual-image-updated', handler);
        return () => window.removeEventListener('visual-image-updated', handler);
    }, [image]);

    const handlePlayAudio = (e) => {
        e.stopPropagation();
        const el = audioRef.current;
        if (!el || !audioSrc) return;

        if (isPlaying) {
            el.pause();
            try { el.currentTime = 0; } catch { /* ignore */ }
            setIsPlaying(false);
            return;
        }

        el.src = audioSrc;
        try { el.currentTime = 0; } catch { /* ignore */ }
        el.onended = () => setIsPlaying(false);
        el.onerror = () => setIsPlaying(false);
        setIsPlaying(true);
        el.play().catch(() => setIsPlaying(false));
    };

    return (
        <div
            className={`flashcard ${isFlipped ? 'flipped' : ''}`}
            onClick={() => setIsFlipped(!isFlipped)}
        >
            {/* Inline <audio playsInline> for iOS Safari reliability */}
            <audio ref={audioRef} playsInline preload="auto" style={{ display: 'none' }} />

            <div className="flashcard-inner">
                <div className="flashcard-front">
                    {image && !imgFailed && !isKnownMissing(image) ? (
                        <div className="fc-visual-frame">
                            <img
                                src={uploadedImgUrl || resolveUrl(image)}
                                alt={visualDescription || 'Visual anchor'}
                                className="fc-visual-img"
                                onError={() => setImgFailed(true)}
                            />
                            <SuperadminImageDeleteButton
                                targetPath={image}
                                onDeleted={() => {
                                    setUploadedImgUrl(null);
                                    setImgFailed(true);
                                }}
                            />
                        </div>
                    ) : image ? (
                        <div className="fc-visual-frame fc-visual-frame--empty">
                            <MissingImageDropBox
                                targetPath={image}
                                description={visualDescription}
                                onUploaded={(url) => {
                                    setUploadedImgUrl(url);
                                    setImgFailed(false);
                                }}
                            />
                        </div>
                    ) : null}

                    <div className="fc-text-block">
                        <p className="fc-arabic" dir="rtl">{arabic}</p>
                        {transliteration && (
                            <p className="fc-translit">{transliteration}</p>
                        )}
                    </div>

                    <div className="fc-front-actions">
                        <button
                            type="button"
                            className={`fc-listen-btn ${isPlaying ? 'is-playing' : ''}`}
                            onClick={handlePlayAudio}
                            aria-label={isPlaying ? 'Stop audio' : 'Listen to phrase'}
                            disabled={!audioSrc}
                        >
                            <span className="material-symbols-outlined fc-listen-icon">
                                {isPlaying ? 'graphic_eq' : 'volume_up'}
                            </span>
                            <span>{isPlaying ? 'Playing...' : 'Listen'}</span>
                        </button>

                        {hasChunks && onOpenBreakdown && (
                            <button
                                type="button"
                                className="fc-breakdown-btn"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenBreakdown();
                                }}
                            >
                                <span className="material-symbols-outlined fc-breakdown-icon">auto_stories</span>
                                <span>Break down words</span>
                            </button>
                        )}
                    </div>

                    <span className="flip-hint">Tap card to reveal meaning</span>
                </div>

                <div className="flashcard-back">
                    <span className="fc-back-eyebrow">Meaning</span>
                    <span className="fc-divider" aria-hidden="true" />
                    <p className="fc-translation">{translation}</p>
                    <span className="flip-hint">Tap card to flip back</span>
                </div>
            </div>
        </div>
    );
};

export default Flashcard;
