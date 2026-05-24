import React, { useState } from 'react';
import './Flashcard.css';

const Flashcard = ({ arabic, transliteration, translation }) => {
    const [isFlipped, setIsFlipped] = useState(false);

    return (
        <div
            className={`flashcard ${isFlipped ? 'flipped' : ''}`}
            onClick={() => setIsFlipped(!isFlipped)}
        >
            <div className="flashcard-inner">
                <div className="flashcard-front">
                    <p className="arabic-text">{arabic}</p>
                    <p className="transliteration-hint">{transliteration}</p>
                    <span className="flip-hint">Tap to reveal meaning</span>
                </div>
                <div className="flashcard-back">
                    <h3>Meaning</h3>
                    <p className="translation-text">{translation}</p>
                </div>
            </div>
        </div>
    );
};

export default Flashcard;
