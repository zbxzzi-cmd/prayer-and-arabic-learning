import React, { useState } from 'react';
import Flashcard from '../Flashcard/Flashcard';
import './FlashcardView.css';

const FlashcardView = ({ section }) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const phrases = section.phrases;
    const currentPhrase = phrases[currentIndex];

    const handleNext = () => {
        if (currentIndex < phrases.length - 1) {
            setCurrentIndex(currentIndex + 1);
        }
    };

    const handlePrev = () => {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
        }
    };

    return (
        <div className="flashcard-view">
            <header className="fc-header">
                <h2>{section.title}</h2>
                <p>Card {currentIndex + 1} of {phrases.length}</p>
            </header>

            <div className="flashcard-container-wrapper">
                <Flashcard
                    arabic={currentPhrase.arabic}
                    transliteration={currentPhrase.transliteration}
                    translation={currentPhrase.translation}
                />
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
                    disabled={currentIndex === phrases.length - 1}
                >
                    Next
                </button>
            </div>

            <div className="progress-dots">
                {phrases.map((_, idx) => (
                    <span
                        key={idx}
                        className={`dot ${idx === currentIndex ? 'active' : ''}`}
                    ></span>
                ))}
            </div>
        </div>
    );
};

export default FlashcardView;
