import React, { useState } from 'react';
import phrasesData from '../../data/phrases.json';
import ProgressService from '../../services/ProgressService';
import MatchGame from '../Games/MatchGame';
import './GamesHub.css';

const GamesHub = () => {
    const [selectedSectionId, setSelectedSectionId] = useState(null);

    const activeSection = selectedSectionId
        ? phrasesData.sections.find(s => s.id === selectedSectionId) || phrasesData.sections[0]
        : null;

    if (activeSection) {
        return (
            <div className="active-game-container">
                <div className="game-top-bar">
                    <button className="back-link" onClick={() => setSelectedSectionId(null)}>
                        <span className="material-symbols-outlined">arrow_back</span>
                        <span>Back to Quick Play</span>
                    </button>
                    <span className="current-game-tag">
                        Tap-to-Match · {activeSection.title}
                    </span>
                </div>

                <MatchGame
                    section={activeSection}
                    rewardPoints={50}
                    onComplete={() => ProgressService.markActivityComplete(activeSection.id, 'meanings')}
                />
            </div>
        );
    }

    return (
        <div className="games-hub">
            <header className="games-hero">
                <span className="games-eyebrow">Quick Practice</span>
                <h1 className="font-headline">Tap-to-Match</h1>
                <p className="games-subtitle">
                    Pick any prayer section below for a fast cross-section Arabic-to-English matching check.
                </p>
            </header>

            <div className="game-cards-grid">
                {phrasesData.sections.map(section => {
                    const isMeaningsDone = ProgressService.isActivityComplete(section.id, 'meanings');

                    return (
                        <div
                            key={section.id}
                            className="game-mode-card"
                            onClick={() => setSelectedSectionId(section.id)}
                        >
                            <div className="game-mode-icon-box">
                                <span className="game-emoji">🎯</span>
                            </div>

                            <div className="game-mode-content">
                                <div className="game-mode-title-row">
                                    <h3>{section.title}</h3>
                                    {isMeaningsDone && (
                                        <span className="activity-status-chip">
                                            <span className="material-symbols-outlined fill-icon" style={{ fontSize: '0.875rem' }}>check_circle</span>
                                            Done
                                        </span>
                                    )}
                                </div>
                                <p>Match Arabic phrases (with transliteration & audio) to their English meanings.</p>
                                <span className="game-reward-tag">+50 Hasanat</span>
                            </div>

                            <div className="game-card-action">
                                <button className="play-now-btn" type="button">
                                    <span>{isMeaningsDone ? 'Play Again' : 'Play Now'}</span>
                                    <span className="material-symbols-outlined">play_arrow</span>
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default GamesHub;
