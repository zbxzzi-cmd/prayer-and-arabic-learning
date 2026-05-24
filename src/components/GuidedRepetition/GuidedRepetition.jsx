import React, { useState, useEffect, useRef } from 'react';
import AudioPlayer from '../AudioPlayer/AudioPlayer';
import './GuidedRepetition.css';

const GuidedRepetition = ({ section }) => {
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

    const audioRef = useRef(new Audio());
    const [audioQueue, setAudioQueue] = useState([]);

    // Initialize Playlist
    useEffect(() => {
        if (!section || !section.phrases) return;

        const steps = [];
        const phrases = section.phrases;
        const TARGET_REPS = 10; // As per research for dyslexia retention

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
    }, [section]);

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
        audioRef.current.src = src;
        audioRef.current.play().catch(e => console.error("Audio play failed", e));

        audioRef.current.onended = () => {
            if (playlist[currentStepIndex].type === 'link' && audioQueue.length > 1) {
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
        if (repetitionCount < step.reps - 1) {
            setRepetitionCount(prev => prev + 1);
            // It will re-trigger useEffect to play again
        } else {
            // Step Complete
            setRepetitionCount(0);
            if (currentStepIndex < playlist.length - 1) {
                setCurrentStepIndex(prev => prev + 1);
            } else {
                setIsPlaying(false);
                alert("Masha'Allah! You have completed the guided memorization for this section.");
            }
        }
    };

    const currentStep = playlist[currentStepIndex];

    if (!currentStep) return <div className="loading">Loading Plan...</div>;

    // Helper to render content based on step type
    const renderContent = () => {
        if (currentStep.type === 'single') {
            const { phrase } = currentStep;
            return (
                <div className="step-content single">
                    {phrase.image && (
                        <div className="visual-anchor">
                            <img src={phrase.image} alt="Visual Anchor" />
                            <span className="visual-hint">Visual Anchor</span>
                        </div>
                    )}
                    <h2 className="arabic-text large">{phrase.arabic}</h2>
                    <p className="translation">{phrase.translation}</p>
                </div>
            );
        } else if (currentStep.type === 'link') {
            const [p1, p2] = currentStep.phrases;
            return (
                <div className="step-content link">
                    <div className="link-group">
                        <div className="link-item opacity-50">{p1.arabic}</div>
                        <div className="link-icon">🔗</div>
                        <div className="link-item highlight">{p2.arabic}</div>
                    </div>
                    <p className="instruction">Connect the end of Verse {p1.id.split('_')[1]} to the start of Verse {p2.id.split('_')[1]}</p>
                </div>
            );
        }
    };

    return (
        <div className="guided-repetition-container">
            <header className="guided-header">
                <h3>Guided Memorization Mode</h3>
                <span className="step-tracker">Step {currentStepIndex + 1} of {playlist.length}</span>
            </header>

            <div className="progress-bar-container">
                <div
                    className="progress-fill"
                    style={{ width: `${((repetitionCount) / currentStep.reps) * 100}%` }}
                ></div>
            </div>
            <div className="rep-counter">
                Repetition {repetitionCount + 1} / {currentStep.reps}
            </div>

            <main className="focus-area">
                {renderContent()}
            </main>

            <div className="controls-area">
                <div className="audio-controller">
                    <button
                        className="control-btn prev-btn"
                        onClick={() => setCurrentStepIndex(Math.max(0, currentStepIndex - 1))}
                        disabled={currentStepIndex === 0}
                    >
                        ⏮ Prev
                    </button>

                    <button
                        className={`play-btn ${isPlaying ? 'playing' : ''}`}
                        onClick={() => setIsPlaying(!isPlaying)}
                    >
                        {isPlaying ? "⏸ Pause" : "▶ Start Loop"}
                    </button>

                    <button
                        className="control-btn next-btn"
                        onClick={() => setCurrentStepIndex(Math.min(playlist.length - 1, currentStepIndex + 1))}
                        disabled={currentStepIndex === playlist.length - 1}
                    >
                        Next ⏭
                    </button>
                </div>

                {/* Explicit Restart Button */}
                <button className="reset-step-btn" onClick={() => setRepetitionCount(0)}>
                    Restart Step
                </button>
            </div>
        </div>
    );
};

export default GuidedRepetition;
