import React, { useState, useEffect } from 'react';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import './VisualMatchGame.css';

const STAGES = {
    STUDY: 'study',
    RECALL: 'recall',
    MATCH: 'match'
};

const VisualMatchGame = ({ section, onComplete }) => {
    const [currentStage, setCurrentStage] = useState(STAGES.STUDY);
    const [phrases, setPhrases] = useState([]);

    // Study Stage State
    const [studyIndex, setStudyIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);

    // Recall Stage State
    const [recallIndex, setRecallIndex] = useState(0);
    const [recallRevealed, setRecallRevealed] = useState(false);

    // Match Stage State
    const [leftItems, setLeftItems] = useState([]);  // Images
    const [rightItems, setRightItems] = useState([]); // Verses
    const [selectedLeft, setSelectedLeft] = useState(null);
    const [selectedRight, setSelectedRight] = useState(null);
    const [matchedPairs, setMatchedPairs] = useState([]); // Array of phraseIds
    const [gameComplete, setGameComplete] = useState(false);

    const initGame = () => {
        const visualPhrases = PrayerModeService.getPhrasesForSection(section).filter(p => p.image);
        setPhrases(visualPhrases);

        // Prepare Match Items
        const left = visualPhrases.map(p => ({
            id: p.id + '-visual',
            phraseId: p.id,
            image: p.image,
            visualDescription: p.visual_description,
            type: 'visual'
        })).sort(() => Math.random() - 0.5);

        const right = visualPhrases.map(p => ({
            id: p.id + '-text',
            phraseId: p.id,
            arabic: p.arabic,
            transliteration: p.transliteration,
            translation: p.translation,
            type: 'text'
        })).sort(() => Math.random() - 0.5);

        setLeftItems(left);
        setRightItems(right);
        setCurrentStage(STAGES.STUDY);
        setStudyIndex(0);
        setIsFlipped(false);
        setRecallIndex(0);
        setRecallRevealed(false);
        setSelectedLeft(null);
        setSelectedRight(null);
        setMatchedPairs([]);
        setGameComplete(false);
    };

    useEffect(() => {
        initGame();
    }, [section]);

    // Fallback if section has no phrases with visual images
    if (!phrases || phrases.length === 0) {
        return (
            <div className="visual-match-game">
                <div className="stage-container empty-visual-fallback">
                    <div className="empty-visual-icon">🎨</div>
                    <h3>Visual Anchors In Preparation</h3>
                    <p>Visual illustrations for <strong>{section?.title || 'this section'}</strong> are being finalized. Try the Translation Match or Pronunciation Lab in the meantime!</p>
                </div>
            </div>
        );
    }

    // --- Stage 1: Study Logic ---
    const handleStudyNext = () => {
        setIsFlipped(false);
        if (studyIndex < phrases.length - 1) {
            setStudyIndex(studyIndex + 1);
        } else {
            setCurrentStage(STAGES.RECALL); // Move to Recall
        }
    };

    // --- Stage 2: Recall Logic ---
    const handleRecallNext = () => {
        setRecallRevealed(false);
        if (recallIndex < phrases.length - 1) {
            setRecallIndex(recallIndex + 1);
        } else {
            setCurrentStage(STAGES.MATCH); // Move to Match
        }
    };

    // --- Stage 3: Match Logic ---
    const handleLeftClick = (item) => {
        if (matchedPairs.includes(item.phraseId)) return;
        setSelectedLeft(item);
        checkMatch(item, selectedRight);
    };

    const handleRightClick = (item) => {
        if (matchedPairs.includes(item.phraseId)) return;
        setSelectedRight(item);
        checkMatch(selectedLeft, item);
    };

    const checkMatch = (left, right) => {
        if (left && right) {
            if (left.phraseId === right.phraseId) {
                // Match
                const newMatched = [...matchedPairs, left.phraseId];
                setMatchedPairs(newMatched);
                setSelectedLeft(null);
                setSelectedRight(null);

                if (newMatched.length === phrases.length) {
                    setGameComplete(true);
                    ProgressionManager.addHasanat(100, 'visual_match');
                    ProgressService.markActivityComplete(section.id, 'visual');
                    if (onComplete) onComplete('visual');
                }
            } else {
                // Mismatch - Wait and reset
                setTimeout(() => {
                    setSelectedLeft(null);
                    setSelectedRight(null);
                }, 1000);
            }
        }
    };

    // --- Renders ---

    const renderStudyStage = () => {
        const phrase = phrases[studyIndex];
        if (!phrase) return <div>Loading...</div>;

        return (
            <div className="stage-container">
                <header>
                    <h3>Step 1: Visual Study</h3>
                    <p>Tap the card to see the verse details.</p>
                </header>

                <div className={`visual-flashcard ${isFlipped ? 'flipped' : ''}`} onClick={() => setIsFlipped(!isFlipped)}>
                    <div className="visual-flashcard-inner">
                        <div className="visual-flashcard-front">
                            <img src={phrase.image} alt={phrase.visual_description || "Visual Anchor"} />
                            <span className="tap-hint">Tap to Flip</span>
                        </div>
                        <div className="visual-flashcard-back">
                            <p className="arabic">{phrase.arabic}</p>
                            <p className="transliteration">{phrase.transliteration}</p>
                            <hr />
                            <p className="translation">{phrase.translation}</p>
                        </div>
                    </div>
                </div>

                <div className="stage-controls">
                    <span>{studyIndex + 1} / {phrases.length}</span>
                    <button className="next-btn" onClick={handleStudyNext}>
                        {studyIndex === phrases.length - 1 ? "Start Recall Challenge" : "Next"}
                    </button>
                </div>
            </div>
        );
    };

    const renderRecallStage = () => {
        const phrase = phrases[recallIndex];
        if (!phrase) return <div>Loading...</div>;

        return (
            <div className="stage-container">
                <header>
                    <h3>Step 2: Explain it!</h3>
                    <p>Explain the meaning of this image to your partner.</p>
                </header>

                <div className="recall-card">
                    <img src={phrase.image} alt={phrase.visual_description || "Recall Prompt"} className="recall-image" />

                    {recallRevealed ? (
                        <div className="recall-reveal">
                            <p className="arabic">{phrase.arabic}</p>
                            <p className="translation">{phrase.translation}</p>
                        </div>
                    ) : (
                        <div className="recall-hidden">
                            <span>❓ What verse matches this?</span>
                        </div>
                    )}
                </div>

                <div className="stage-controls">
                    {!recallRevealed ? (
                        <button className="reveal-btn" onClick={() => setRecallRevealed(true)}>Reveal Answer</button>
                    ) : (
                        <button className="next-btn" onClick={handleRecallNext}>
                            {recallIndex === phrases.length - 1 ? "Start Matching Game" : "Next Challenge"}
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const renderMatchStage = () => {
        return (
            <div className="stage-container match-stage">
                <header>
                    <h3>Step 3: Visual Match</h3>
                    <p>Match the Picture (Left) to the Verse (Right)</p>
                </header>

                {gameComplete ? (
                    <div className="victory-card">
                        <h3>Run Complete! 🎉</h3>
                        <p>You've mastered the visual meanings!</p>
                        <div className="hasanat-reward">+100 Hasanat 💚</div>
                        <button className="reset-btn" onClick={initGame}>Play Again</button>
                    </div>
                ) : (
                    <div className="two-column-grid">
                        <div className="column left-col">
                            {leftItems.map(item => (
                                <div
                                    key={item.id}
                                    className={`match-item visual-item ${matchedPairs.includes(item.phraseId) ? 'matched' : ''} ${selectedLeft?.id === item.id ? 'selected' : ''}`}
                                    onClick={() => handleLeftClick(item)}
                                >
                                    <img src={item.image} alt="match" />
                                </div>
                            ))}
                        </div>

                        <div className="column right-col">
                            {rightItems.map(item => (
                                <div
                                    key={item.id}
                                    className={`match-item text-item ${matchedPairs.includes(item.phraseId) ? 'matched' : ''} ${selectedRight?.id === item.id ? 'selected' : ''}`}
                                    onClick={() => handleRightClick(item)}
                                >
                                    <span className="arabic">{item.arabic}</span>
                                    <span className="english">{item.translation}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="visual-match-game">
            {currentStage === STAGES.STUDY && renderStudyStage()}
            {currentStage === STAGES.RECALL && renderRecallStage()}
            {currentStage === STAGES.MATCH && renderMatchStage()}
        </div>
    );
};

export default VisualMatchGame;
