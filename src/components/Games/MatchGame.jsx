import React, { useState, useEffect, useRef } from 'react';
import { ProgressionManager } from '../../services/ProgressionManager';
import PrayerModeService from '../../services/PrayerModeService';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import MissingImageDropBox from '../MissingImageDropBox/MissingImageDropBox';
import SuperadminImageDeleteButton from '../MissingImageDropBox/SuperadminImageDeleteButton';
import { getVisualFilenameFromPath, useVisualInventory } from '../../utils/imageUpload';
import './MatchGame.css';

const MISMATCH_MESSAGES = [
    'Ooh, so close! Try another pair',
    'Almost there! Give it another go',
    "Not quite, but good try — you've got this!",
];

const MatchGame = ({ section, onComplete, embedded = false, rewardPoints = 50 }) => {
    const audioRef = useRef(null);
    const [audioUrls, setAudioUrls] = useState({});
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());

    const [items, setItems] = useState([]);
    const [totalPairs, setTotalPairs] = useState(0);
    const [selectedId, setSelectedId] = useState(null);
    const [matchedIds, setMatchedIds] = useState([]);
    const [mismatchedIds, setMismatchedIds] = useState([]);
    const [isChecking, setIsChecking] = useState(false);
    const [failedImages, setFailedImages] = useState({});
    const [uploadedImages, setUploadedImages] = useState({});
    const { isKnownMissing, resolveUrl } = useVisualInventory();
    const [attempts, setAttempts] = useState(0);

    useEffect(() => {
        const handler = (e) => {
            if (e.detail?.target === 'visuals' && e.detail?.filename) {
                if (e.detail?.url) {
                    setUploadedImages(prev => ({ ...prev, [e.detail.filename]: e.detail.url }));
                    setFailedImages({});
                } else {
                    setUploadedImages(prev => {
                        const next = { ...prev };
                        delete next[e.detail.filename];
                        return next;
                    });
                    setFailedImages(prev => {
                        const next = { ...prev };
                        items.forEach(it => {
                            if (getVisualFilenameFromPath(it.image) === e.detail.filename) {
                                next[it.id] = true;
                            }
                        });
                        return next;
                    });
                }
            }
        };
        window.addEventListener('visual-image-updated', handler);
        return () => window.removeEventListener('visual-image-updated', handler);
    }, [items]);
    const [gameComplete, setGameComplete] = useState(false);
    const [hasanatEarned, setHasanatEarned] = useState(0);

    useEffect(() => {
        const handler = (e) => {
            setStudentVoice(e.detail?.voice || VoiceTransformationService.getStudentVoice());
        };
        window.addEventListener('reciter-voice-change', handler);
        return () => window.removeEventListener('reciter-voice-change', handler);
    }, []);

    const initializeGame = () => {
        const activePhrases = PrayerModeService.getPhrasesForSection(section);
        const gameItems = [];

        activePhrases.forEach(phrase => {
            gameItems.push({
                id: phrase.id + '-ar',
                phraseId: phrase.id,
                content: phrase.arabic,
                transliteration: phrase.transliteration,
                audio: phrase.audio,
                type: 'arabic'
            });
            gameItems.push({
                id: phrase.id + '-en',
                phraseId: phrase.id,
                content: phrase.translation,
                image: phrase.image,
                visualDescription: phrase.visual_description,
                type: 'english'
            });
        });

        setTotalPairs(activePhrases.length);
        setItems(gameItems.sort(() => Math.random() - 0.5));
        setSelectedId(null);
        setMatchedIds([]);
        setMismatchedIds([]);
        setIsChecking(false);
        setFailedImages({});
        setAttempts(0);
        setGameComplete(false);
        setHasanatEarned(0);
    };

    useEffect(() => {
        initializeGame();
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
        };
    }, [section]);

    // Preload exact teacher audio Blob URLs for instant synchronous playback (iOS Safari safe)
    useEffect(() => {
        let isMounted = true;
        const createdUrls = [];
        const activePhrases = PrayerModeService.getPhrasesForSection(section);
        const voiceKey = studentVoice === VOICE_TYPES.SISTER ? 'female' : 'male';

        const preloadAll = async () => {
            const urlMap = {};
            await Promise.all(activePhrases.map(async (phrase) => {
                try {
                    const details = await AudioManager.getRecordingDetails(phrase.id, voiceKey);
                    if (details?.exists && details?.url) {
                        const res = await fetch(details.url);
                        if (res.ok) {
                            const blob = await res.blob();
                            const objUrl = URL.createObjectURL(blob);
                            createdUrls.push(objUrl);
                            urlMap[phrase.id] = objUrl;
                            return;
                        }
                    }
                } catch {
                    // Fallback below
                }
                if (phrase.audio) urlMap[phrase.id] = phrase.audio;
            }));
            if (isMounted) setAudioUrls(urlMap);
        };

        preloadAll();

        return () => {
            isMounted = false;
            createdUrls.forEach(u => URL.revokeObjectURL(u));
        };
    }, [section, studentVoice]);

    const handlePlayAudio = (e, phraseId, fallbackSrc) => {
        e.stopPropagation();
        const src = audioUrls[phraseId] || fallbackSrc;
        if (!src) return;

        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
        const el = new Audio(src);
        audioRef.current = el;
        el.play().catch(() => {
            // Audio missing or unavailable offline — stay silent without crashing
        });
    };

    const handleCardClick = (item) => {
        if (matchedIds.includes(item.phraseId) || gameComplete || isChecking) return;

        if (selectedId && selectedId.id === item.id) {
            setSelectedId(null);
            return;
        }

        if (!selectedId) {
            setSelectedId(item);
            return;
        }

        if (selectedId.phraseId === item.phraseId && selectedId.id !== item.id) {
            const newMatched = [...matchedIds, item.phraseId];
            setMatchedIds(newMatched);
            setSelectedId(null);

            if (totalPairs > 0 && newMatched.length === totalPairs) {
                setGameComplete(true);
                setHasanatEarned(rewardPoints);
                ProgressionManager.addHasanat(rewardPoints, embedded ? 'meanings' : 'match_game');
                if (onComplete) onComplete();
            }
        } else {
            setAttempts(prev => prev + 1);
            setMismatchedIds([selectedId.id, item.id]);
            setIsChecking(true);
            setTimeout(() => {
                setSelectedId(null);
                setMismatchedIds([]);
                setIsChecking(false);
            }, 850);
        }
    };

    const getCardStatus = (item) => {
        if (matchedIds.includes(item.phraseId)) return 'matched';
        if (mismatchedIds.includes(item.id)) return 'mismatch';
        if (selectedId && selectedId.id === item.id) return 'selected';
        return '';
    };

    return (
        <div className="match-game">
            <header className="game-header">
                <h2>{embedded ? 'Stage 2: Tap to Match' : 'Match Translation'}</h2>
                <p>Connect each Arabic phrase to its English meaning</p>
            </header>

            {!gameComplete && (
                <div className={`match-feedback-slot ${mismatchedIds.length > 0 ? 'is-visible' : 'is-hidden'}`} aria-live="polite">
                    {MISMATCH_MESSAGES[attempts % MISMATCH_MESSAGES.length]}
                </div>
            )}

            {gameComplete ? (
                <div className="victory-card">
                    <div className="trophy-icon">🏆</div>
                    <h3>Masha&apos;Allah, you nailed it!</h3>
                    <p>You matched all {totalPairs} pairs — your prayer vocabulary is growing! ({attempts + totalPairs} moves)</p>
                    <div className="hasanat-reward">
                        +{hasanatEarned} Hasanat 💚
                    </div>
                    <button className="reset-btn" onClick={initializeGame}>Play Again</button>
                </div>
            ) : (
                <div className="game-grid">
                    {items.map((item) => (
                        <div
                            key={item.id}
                            className={`game-card ${item.type} ${getCardStatus(item)}`}
                            onClick={() => handleCardClick(item)}
                        >
                            {item.type === 'arabic' ? (
                                <div className="match-arabic-content">
                                    <span className="match-arabic-text">{item.content}</span>
                                    {item.transliteration && (
                                        <span className="match-translit">{item.transliteration}</span>
                                    )}
                                    <button
                                        type="button"
                                        className="match-audio-btn"
                                        aria-label="Play audio"
                                        onClick={(e) => handlePlayAudio(e, item.phraseId, item.audio)}
                                    >
                                        <span className="material-symbols-outlined">volume_up</span>
                                    </button>
                                </div>
                            ) : item.image && !failedImages[item.id] && !isKnownMissing(item.image) ? (
                                <div className="card-visual">
                                    <img
                                        src={uploadedImages[getVisualFilenameFromPath(item.image)] || resolveUrl(item.image)}
                                        alt={item.visualDescription || 'visual clue'}
                                        onError={() => setFailedImages(prev => ({ ...prev, [item.id]: true }))}
                                    />
                                    <SuperadminImageDeleteButton
                                        targetPath={item.image}
                                        compact
                                        onDeleted={() => {
                                            setFailedImages(prev => ({ ...prev, [item.id]: true }));
                                        }}
                                    />
                                    <span className="visual-label">{item.content}</span>
                                </div>
                            ) : (
                                <div className="card-meaning-wrap">
                                    <span>{item.content}</span>
                                    {item.image && (
                                        <MissingImageDropBox
                                            targetPath={item.image}
                                            description={item.visualDescription}
                                            compact
                                            onUploaded={(url) => {
                                                const key = getVisualFilenameFromPath(item.image);
                                                if (key) setUploadedImages(prev => ({ ...prev, [key]: url }));
                                                setFailedImages(prev => {
                                                    const next = { ...prev };
                                                    delete next[item.id];
                                                    return next;
                                                });
                                            }}
                                        />
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MatchGame;
