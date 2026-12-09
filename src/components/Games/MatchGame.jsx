import React, { useState, useEffect } from 'react';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import './MatchGame.css';

const MatchGame = ({ section, onComplete }) => {
    const [items, setItems] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [matchedIds, setMatchedIds] = useState([]);
    const [attempts, setAttempts] = useState(0);
    const [gameComplete, setGameComplete] = useState(false);
    const [hasanatEarned, setHasanatEarned] = useState(0);

    const initializeGame = () => {
        const gameItems = [];
        PrayerModeService.getPhrasesForSection(section).forEach(phrase => {
            gameItems.push({
                id: phrase.id + '-ar',
                phraseId: phrase.id,
                content: phrase.arabic,
                type: 'arabic'
            });
            gameItems.push({
                id: phrase.id + '-en',
                phraseId: phrase.id,
                content: phrase.translation,
                image: phrase.image, // Support for visual matching
                visualDescription: phrase.visual_description, // For alt text
                type: 'english'
            });
        });

        // Shuffle
        setItems(gameItems.sort(() => Math.random() - 0.5));
        setSelectedId(null);
        setMatchedIds([]);
        setAttempts(0);
        setGameComplete(false);
        setHasanatEarned(0);
    };

    useEffect(() => {
        initializeGame();
    }, [section]);

    const handleCardClick = (item) => {
        if (matchedIds.includes(item.phraseId) || gameComplete) return;

        if (!selectedId) {
            setSelectedId(item);
        } else {
            // Check match
            if (selectedId.phraseId === item.phraseId && selectedId.id !== item.id) {
                // Match found
                const newMatched = [...matchedIds, item.phraseId];
                setMatchedIds(newMatched);
                setSelectedId(null);

                if (newMatched.length === (section?.phrases || []).length) {
                    setGameComplete(true);
                    const earned = 50; // Points for finishing
                    setHasanatEarned(earned);
                    ProgressionManager.addHasanat(earned, 'match_game');
                    ProgressService.markActivityComplete(section.id, 'match');
                    if (onComplete) onComplete('match');
                }
            } else {
                // Mismatch
                setAttempts(attempts + 1);
                setSelectedId(null);
            }
        }
    };

    const getCardStatus = (item) => {
        if (matchedIds.includes(item.phraseId)) return 'matched';
        if (selectedId && selectedId.id === item.id) return 'selected';
        return '';
    };

    return (
        <div className="match-game">
            <header className="game-header">
                <h2>Match Translation</h2>
                <p>Connect the Arabic to its meaning</p>
            </header>

            {gameComplete ? (
                <div className="victory-card">
                    <div className="trophy-icon">🏆</div>
                    <h3>Masha'Allah!</h3>
                    <p>You matched all phrases in {attempts + (section?.phrases?.length || 0)} moves.</p>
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
                            {/* Show image if available and it's the english/meaning card */}
                            {item.image ? (
                                <div className="card-visual">
                                    <img src={item.image} alt={item.visualDescription || "visual clue"} />
                                    <span className="visual-label">{item.content}</span>
                                </div>
                            ) : (
                                item.content
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MatchGame;
