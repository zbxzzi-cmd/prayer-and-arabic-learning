import React, { useState, useEffect, useRef } from 'react';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import './GuidedRepetition.css';

const GuidedRepetition = ({ section, onComplete }) => {
    // 1-2-1+2 Logic Explanation:
    // This component takes a list of phrases (e.g. Fatiha 1, 2, 3...)
    // And generates a "Playlist" of steps:
    // 1. Phrase 1 (x10)
    // 2. Phrase 2 (x10)
    // 3. Connect: Phrase 1 + Phrase 2 (x10)
    // 4. Phrase 3 (x10)
    // 5. Connect: Phrase 2 + Phrase 3 (x10)
    // ... and so on.

    const [playlist, setPlaylist] = useState([]);
    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [repetitionCount, setRepetitionCount] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isFinished, setIsFinished] = useState(false);
    const [hasAwarded, setHasAwarded] = useState(false);
    const [imgFailed, setImgFailed] = useState(false);

    const audioRef = useRef(new Audio());
    const [audioQueue, setAudioQueue] = useState([]);

    // Initialize Playlist
    useEffect(() => {
        const phrases = PrayerModeService.getPhrasesForSection(section);
        if (!phrases || phrases.length === 0) return;

        const steps = [];
        const TARGET_REPS = 10; // Target repetitions for deep cognitive encoding

        for (let i = 0; i < phrases.length; i++) {
            // A. Individual Verse
            steps.push({
                type: 'single',
                phrase: phrases[i],
                reps: TARGET_REPS,
                description: `Memorize Verse ${i + 1}`
            });

            // B. Connection (Link with previous if exists)
            if (i > 0) {
                steps.push({
                    type: 'link',
                    phrases: [phrases[i - 1], phrases[i]],
                    reps: TARGET_REPS,
                    description: `Link Verse ${i} + ${i + 1}`
                });
            }
        }
        setPlaylist(steps);
        setCurrentStepIndex(0);
        setRepetitionCount(0);
        setIsFinished(false);
    }, [section]);

    // Reset image error state when step or section changes
    useEffect(() => {
        setImgFailed(false);
    }, [currentStepIndex, section]);

    // Handle Step Change or Play Toggle
    useEffect(() => {
        if (!isPlaying || !playlist[currentStepIndex]) {
            audioRef.current.pause();
            setAudioQueue([]);
            return;
        }

        const step = playlist[currentStepIndex];

        if (step.type === 'single') {
            playAudio(step.phrase.audio);
        } else if (step.type === 'link') {
            // Queue: Audio 1, then Audio 2
            setAudioQueue([step.phrases[0].audio, step.phrases[1].audio]);
        }
    }, [currentStepIndex, isPlaying, repetitionCount, playlist]);

    // Handle Audio Queue
    useEffect(() => {
        if (audioQueue.length > 0 && isPlaying) {
            const src = audioQueue[0];
            playAudio(src);
        }
    }, [audioQueue, isPlaying]);

    const playAudio = (src) => {
        if (!src) {
            // If audio path missing, advance repetition with simulated pause
            const timer = setTimeout(() => {
                handleRepetitionComplete();
            }, 2000);
            return () => clearTimeout(timer);
        }

        audioRef.current.src = src;
        audioRef.current.play().catch(e => {
            console.warn("[GuidedRepetition] Audio playback notice (file may need recording):", e.message);
            // Don't trap the user indefinitely if audio isn't available
            const timer = setTimeout(() => {
                handleRepetitionComplete();
            }, 2500);
            return () => clearTimeout(timer);
        });

        audioRef.current.onended = () => {
            if (playlist[currentStepIndex]?.type === 'link' && audioQueue.length > 1) {
                // Play next in queue
                setAudioQueue(prev => prev.slice(1));
            } else {
                // Finished Repetition
                handleRepetitionComplete();
            }
        };
    };

    const handleRepetitionComplete = () => {
        const step = playlist[currentStepIndex];
        if (!step) return;

        if (repetitionCount < step.reps - 1) {
            setRepetitionCount(prev => prev + 1);
        } else {
            // Step Complete
            setRepetitionCount(0);
            if (currentStepIndex < playlist.length - 1) {
                setCurrentStepIndex(prev => prev + 1);
            } else {
                // Complete entire guided memorization
                setIsPlaying(false);
                setIsFinished(true);
                if (!hasAwarded) {
                    setHasAwarded(true);
                    ProgressionManager.addHasanat(40, 'guided_repetition');
                    ProgressService.markActivityComplete(section.id, 'repetition');
                    if (onComplete) onComplete('repetition');
                }
            }
        }
    };

    const handleManualNextStep = () => {
        setRepetitionCount(0);
        if (currentStepIndex < playlist.length - 1) {
            setCurrentStepIndex(prev => prev + 1);
        } else {
            setIsPlaying(false);
            setIsFinished(true);
            if (!hasAwarded) {
                setHasAwarded(true);
                ProgressionManager.addHasanat(40, 'guided_repetition');
                ProgressService.markActivityComplete(section.id, 'repetition');
                if (onComplete) onComplete('repetition');
            }
        }
    };

    const handleRestartSession = () => {
        setCurrentStepIndex(0);
        setRepetitionCount(0);
        setIsPlaying(false);
        setIsFinished(false);
    };

    if (!section?.phrases || section.phrases.length === 0) {
        return (
            <div className="guided-repetition-container">
                <h3>Guided Memorization Mode</h3>
                <p>No phrases available for this section yet.</p>
            </div>
        );
    }

    const currentStep = playlist[currentStepIndex];

    if (!currentStep) return <div className="loading">Preparing Repetition Playlist...</div>;

    // Helper to render content based on step type
    const renderContent = () => {
        if (currentStep.type === 'single') {
            const { phrase } = currentStep;
            return (
                <div className="step-content single">
                    {phrase.image && !imgFailed ? (
                        <div className="visual-anchor">
                            <img
                                src={phrase.image}
                                alt={phrase.visual_description || "Visual Anchor"}
                                onError={() => setImgFailed(true)}
                            />
                            <span className="visual-hint">Visual Anchor</span>
                        </div>
                    ) : phrase.visual_description ? (
                        <div className="visual-anchor-fallback">
                            <span className="visual-anchor-badge">Visual Anchor</span>
                            <p>{phrase.visual_description}</p>
                        </div>
                    ) : null}
                    <h2 className="arabic-text large">{phrase.arabic}</h2>
                    <p className="translation">{phrase.translation}</p>
                </div>
            );
        } else if (currentStep.type === 'link') {
            const [p1, p2] = currentStep.phrases;
            const p1Num = p1.id.includes('_') ? p1.id.split('_')[1] : '1';
            const p2Num = p2.id.includes('_') ? p2.id.split('_')[1] : '2';

            return (
                <div className="step-content link">
                    <div className="link-group">
                        <div className="link-item opacity-50">{p1.arabic}</div>
                        <div className="link-icon">🔗</div>
                        <div className="link-item highlight">{p2.arabic}</div>
                    </div>
                    <p className="instruction">Connect the end of Verse {p1Num} to the start of Verse {p2Num}</p>
                </div>
            );
        }
    };

    return (
        <div className="guided-repetition-container">
            <header className="guided-header">
                <div>
                    <h3>Guided Memorization (1-2-1+2)</h3>
                    <p className="guided-desc">{currentStep.description}</p>
                </div>
                <span className="step-tracker">Step {currentStepIndex + 1} of {playlist.length}</span>
            </header>

            {isFinished ? (
                <div className="guided-victory-card">
                    <div style={{ fontSize: '4rem', marginBottom: '12px' }}>🧠✨</div>
                    <h3>Masha'Allah! Memorization Complete</h3>
                    <p>You have practiced all phrases and verse connections in {section.title}.</p>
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
                            style={{ width: `${((repetitionCount + 1) / currentStep.reps) * 100}%` }}
                        ></div>
                    </div>
                    <div className="rep-counter">
                        Repetition {repetitionCount + 1} of {currentStep.reps}
                    </div>

                    <main className="focus-area">
                        {renderContent()}
                    </main>

                    <div className="controls-area">
                        <div className="audio-controller">
                            <button
                                className="control-btn prev-btn"
                                onClick={() => {
                                    setRepetitionCount(0);
                                    setCurrentStepIndex(Math.max(0, currentStepIndex - 1));
                                }}
                                disabled={currentStepIndex === 0}
                            >
                                ⏮ Prev Step
                            </button>

                            <button
                                className={`guided-play-btn ${isPlaying ? 'playing' : ''}`}
                                onClick={() => setIsPlaying(!isPlaying)}
                            >
                                {isPlaying ? "⏸ Pause Loop" : "▶ Start Loop"}
                            </button>

                            <button
                                className="control-btn next-btn"
                                onClick={handleManualNextStep}
                            >
                                {currentStepIndex === playlist.length - 1 ? "Finish 🏁" : "Next Step ⏭"}
                            </button>
                        </div>

                        {/* Reset Repetitions for Current Step */}
                        <button className="reset-step-btn" onClick={() => setRepetitionCount(0)}>
                            Restart Repetitions ({currentStep.reps}x)
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

export default GuidedRepetition;
