import React, { useState, useEffect } from 'react';
import Flashcard from '../Flashcard/Flashcard';
import MatchGame from '../Games/MatchGame';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import './FlashcardView.css';

const FlashcardView = ({ section, onComplete }) => {
    const allPhrases = PrayerModeService.getPhrasesForSection(section);

    const [stage, setStage] = useState('cards'); // 'cards' | 'transition' | 'match'
    const [deck, setDeck] = useState(allPhrases);
    const [round, setRound] = useState(1);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [cardRatings, setCardRatings] = useState({}); // { [phraseId]: 'known' | 'learning' }

    const currentPhrase = deck[currentIndex];

    useEffect(() => {
        const initialPhrases = PrayerModeService.getPhrasesForSection(section);
        setStage('cards');
        setDeck(initialPhrases);
        setRound(1);
        setCurrentIndex(0);
        setCardRatings({});
    }, [section]);

    const advanceAfterDeck = (updatedRatings) => {
        // 1. Finish any unrated/skipped cards first (don't repeat already-rated cards yet)
        const unratedCards = allPhrases.filter(p => !updatedRatings[p.id]);
        if (unratedCards.length > 0) {
            setDeck(unratedCards);
            setCurrentIndex(0);
            return;
        }
        // 2. Once all cards are rated, review only the ones marked "Still Learning"
        const remainingLearning = allPhrases.filter(p => updatedRatings[p.id] === 'learning');
        if (remainingLearning.length > 0) {
            setDeck(remainingLearning);
            setRound(prev => prev + 1);
            setCurrentIndex(0);
            return;
        }
        // 3. Every card is marked "I Know This!" -> advance to Stage 2
        setStage('transition');
    };

    const handleMark = (status) => {
        if (!currentPhrase) return;
        const updatedRatings = {
            ...cardRatings,
            [currentPhrase.id]: status
        };
        setCardRatings(updatedRatings);

        if (currentIndex < deck.length - 1) {
            setCurrentIndex(currentIndex + 1);
        } else {
            advanceAfterDeck(updatedRatings);
        }
    };

    const handlePrev = () => {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
        }
    };

    const handleBackToCards = () => {
        setStage('cards');
        setDeck(allPhrases);
        setRound(1);
        setCurrentIndex(0);
    };

    const handleMatchComplete = () => {
        ProgressService.markActivityComplete(section.id, 'meanings');
        if (onComplete) onComplete('meanings');
    };

    if (!allPhrases || allPhrases.length === 0 || !currentPhrase) {
        return (
            <div className="flashcard-view">
                <div className="fc-summary-card">
                    <p>No phrases available for this section.</p>
                </div>
            </div>
        );
    }

    if (stage === 'transition') {
        return (
            <div className="flashcard-view">
                <div className="fc-summary-card">
                    <div className="trophy-icon">✨</div>
                    <h3>Awesome work — Stage 1 done!</h3>
                    <p className="fc-summary-stat">
                        Masha&apos;Allah, you just learned all <strong>{allPhrases.length}</strong> meanings in {section.title}!
                    </p>
                    <p style={{ color: 'var(--color-on-surface-variant)', margin: 0 }}>
                        Ready for a fun <strong>Tap-to-Match</strong> round to make them stick?
                    </p>
                    <div className="fc-summary-actions" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button className="fc-nav-btn" onClick={handleBackToCards}>
                            Review Cards Again
                        </button>
                        <button className="fc-nav-btn primary" onClick={() => setStage('match')}>
                            Let&apos;s Match! →
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (stage === 'match') {
        return (
            <div className="flashcard-view">
                <div className="fc-controls" style={{ justifyContent: 'flex-start', marginBottom: '12px' }}>
                    <button
                        className="fc-nav-btn"
                        onClick={handleBackToCards}
                    >
                        ← Back to Cards
                    </button>
                </div>
                <MatchGame
                    section={section}
                    embedded
                    rewardPoints={50}
                    onComplete={handleMatchComplete}
                />
            </div>
        );
    }

    return (
        <div className="flashcard-view flashcard-view--stage1">
            <header className="fc-header fc-header--compact">
                <span className="fc-stage-pill">
                    {round === 1
                        ? `Stage 1 of 2 · Card ${currentIndex + 1} of ${deck.length}`
                        : `Quick Refresh · Card ${currentIndex + 1} of ${deck.length}`}
                </span>
            </header>

            <div className="flashcard-container-wrapper">
                <Flashcard
                    phraseId={currentPhrase.id}
                    arabic={currentPhrase.arabic}
                    transliteration={currentPhrase.transliteration}
                    translation={currentPhrase.translation}
                    audio={currentPhrase.audio}
                    image={currentPhrase.image}
                    visualDescription={currentPhrase.visual_description}
                />
            </div>

            <div className="fc-bottom-area">
                <div className="fc-rating-buttons">
                    <button
                        type="button"
                        className={`fc-rating-btn learning ${cardRatings[currentPhrase.id] === 'learning' ? 'selected' : ''}`}
                        onClick={() => handleMark('learning')}
                    >
                        <span className="material-symbols-outlined">refresh</span>
                        <span>Still Learning</span>
                    </button>
                    <button
                        type="button"
                        className={`fc-rating-btn known ${cardRatings[currentPhrase.id] === 'known' ? 'selected' : ''}`}
                        onClick={() => handleMark('known')}
                    >
                        <span className="material-symbols-outlined">check_circle</span>
                        <span>I Know This!</span>
                    </button>
                </div>

                <div className="fc-subtle-nav">
                    <button
                        type="button"
                        className="fc-prev-link"
                        onClick={handlePrev}
                        disabled={currentIndex === 0}
                    >
                        ← Previous
                    </button>
                    {round > 1 && (
                        <button
                            type="button"
                            className="fc-skip-link"
                            onClick={() => setStage('match')}
                        >
                            Skip to Match →
                        </button>
                    )}
                </div>

                <div className="progress-dots">
                    {deck.map((phrase, idx) => {
                        const rating = cardRatings[phrase.id];
                        let dotClass = 'dot';
                        if (idx === currentIndex) dotClass += ' active';
                        if (rating === 'known') dotClass += ' dot--known';
                        if (rating === 'learning') dotClass += ' dot--learning';

                        return (
                            <span
                                key={phrase.id}
                                className={dotClass}
                                onClick={() => setCurrentIndex(idx)}
                                title={`Card ${idx + 1}`}
                                style={{ cursor: 'pointer' }}
                            />
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default FlashcardView;
