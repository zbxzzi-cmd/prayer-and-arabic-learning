import React, { useState } from 'react';
import Flashcard from '../Flashcard/Flashcard';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import './FlashcardView.css';

const FlashcardView = ({ section, onComplete }) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [cardRatings, setCardRatings] = useState({}); // { [phraseId]: 'known' | 'learning' }
    const [isFinished, setIsFinished] = useState(false);
    const [hasAwarded, setHasAwarded] = useState(false);

    const phrases = PrayerModeService.getPhrasesForSection(section);
    const currentPhrase = phrases[currentIndex];

    const handleMark = (status) => {
        if (!currentPhrase) return;

        const updated = {
            ...cardRatings,
            [currentPhrase.id]: status
        };
        setCardRatings(updated);

        if (currentIndex < phrases.length - 1) {
            setCurrentIndex(currentIndex + 1);
        } else {
            finishSession();
        }
    };

    const finishSession = () => {
        setIsFinished(true);
        if (!hasAwarded) {
            setHasAwarded(true);
            ProgressionManager.addHasanat(30, 'flashcards');
            ProgressService.markActivityComplete(section.id, 'flashcard');
            if (onComplete) onComplete('flashcard');
        }
    };

    const handleNext = () => {
        if (currentIndex < phrases.length - 1) {
            setCurrentIndex(currentIndex + 1);
        } else {
            finishSession();
        }
    };

    const handlePrev = () => {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
        }
    };

    const handleRestart = () => {
        setCurrentIndex(0);
        setCardRatings({});
        setIsFinished(false);
    };

    if (!phrases || phrases.length === 0) {
        return (
            <div className="flashcard-view">
                <div className="fc-summary-card">
                    <p>No flashcards available for this section.</p>
                </div>
            </div>
        );
    }

    const knownCount = Object.values(cardRatings).filter(r => r === 'known').length;

    return (
        <div className="flashcard-view">
            <header className="fc-header">
                <h2>{section.title}</h2>
                <p>Card {currentIndex + 1} of {phrases.length}</p>
            </header>

            {isFinished ? (
                <div className="fc-summary-card">
                    <div className="trophy-icon">🌟</div>
                    <h3>Flashcards Complete!</h3>
                    <p className="fc-summary-stat">
                        You've marked <strong>{knownCount}</strong> of <strong>{phrases.length}</strong> cards as known.
                    </p>
                    <div className="hasanat-reward">
                        +30 Hasanat 💚
                    </div>
                    <div className="fc-summary-actions">
                        <button className="fc-nav-btn primary" onClick={handleRestart}>
                            Review Again
                        </button>
                    </div>
                </div>
            ) : (
                <>
                    <div className="flashcard-container-wrapper">
                        <Flashcard
                            arabic={currentPhrase.arabic}
                            transliteration={currentPhrase.transliteration}
                            translation={currentPhrase.translation}
                        />
                    </div>

                    {/* Self-Assessment rating buttons */}
                    <div className="fc-rating-buttons">
                        <button
                            className={`fc-rating-btn learning ${cardRatings[currentPhrase.id] === 'learning' ? 'selected' : ''}`}
                            onClick={() => handleMark('learning')}
                        >
                            <span>Still Learning</span>
                            <span className="material-symbols-outlined">refresh</span>
                        </button>
                        <button
                            className={`fc-rating-btn known ${cardRatings[currentPhrase.id] === 'known' ? 'selected' : ''}`}
                            onClick={() => handleMark('known')}
                        >
                            <span>I Know This!</span>
                            <span className="material-symbols-outlined">check_circle</span>
                        </button>
                    </div>

                    <div className="fc-controls">
                        <button
                            className="fc-nav-btn"
                            onClick={handlePrev}
                            disabled={currentIndex === 0}
                        >
                            Previous
                        </button>
                        <button
                            className="fc-nav-btn primary"
                            onClick={handleNext}
                        >
                            {currentIndex === phrases.length - 1 ? 'Finish' : 'Next'}
                        </button>
                    </div>

                    <div className="progress-dots">
                        {phrases.map((phrase, idx) => {
                            const rating = cardRatings[phrase.id];
                            let dotClass = 'dot';
                            if (idx === currentIndex) dotClass += ' active';
                            if (rating === 'known') dotClass += ' dot--known';
                            if (rating === 'learning') dotClass += ' dot--learning';

                            return (
                                <span
                                    key={idx}
                                    className={dotClass}
                                    onClick={() => setCurrentIndex(idx)}
                                    title={`Card ${idx + 1}`}
                                    style={{ cursor: 'pointer' }}
                                />
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
};

export default FlashcardView;
