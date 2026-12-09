import React, { useState } from 'react';
import phrasesData from '../../data/phrases.json';
import ProgressService from '../../services/ProgressService';
import MatchGame from '../Games/MatchGame';
import VisualMatchGame from '../Games/VisualMatchGame';
import './GamesHub.css';

const GAME_MODES = [
    {
        id: 'match_game',
        title: 'Match Translation',
        description: 'Connect Quranic Arabic verses and phrases to their English meanings.',
        icon: '🎯',
        reward: '+50 Hasanat'
    },
    {
        id: 'visual_match',
        title: 'Visual Anchor Match',
        description: 'Connect illustrated symbolic anchors to their corresponding Quranic verses.',
        icon: '🎨',
        reward: '+100 Hasanat'
    }
];

const GamesHub = () => {
    const [selectedGame, setSelectedGame] = useState(null);
    const [selectedSectionId, setSelectedSectionId] = useState(phrasesData.sections[0]?.id || 'takbir');

    const activeSection = phrasesData.sections.find(s => s.id === selectedSectionId) || phrasesData.sections[0];

    // If game is active, render game with back button
    if (selectedGame) {
        return (
            <div className="active-game-container">
                <div className="game-top-bar">
                    <button className="back-link" onClick={() => setSelectedGame(null)}>
                        <span className="material-symbols-outlined">arrow_back</span>
                        <span>Back to Games Hub</span>
                    </button>
                    <span className="current-game-tag">
                        Playing: {GAME_MODES.find(g => g.id === selectedGame)?.title} ({activeSection.title})
                    </span>
                </div>

                {selectedGame === 'match_game' && (
                    <MatchGame
                        section={activeSection}
                        onComplete={() => ProgressService.markActivityComplete(activeSection.id, 'match')}
                    />
                )}
                {selectedGame === 'visual_match' && (
                    <VisualMatchGame
                        section={activeSection}
                        onComplete={() => ProgressService.markActivityComplete(activeSection.id, 'visual')}
                    />
                )}
            </div>
        );
    }

    return (
        <div className="games-hub">
            <header className="games-hero">
                <span className="games-eyebrow">Interactive Play & Retention</span>
                <h1 className="font-headline">Games Hub</h1>
                <p className="games-subtitle">
                    Reinforce your Arabic vocabulary, verse connections, and visual anchors through gamified challenges.
                </p>

                {/* Section Filter Pills */}
                <div className="section-pills-row">
                    <span className="select-label">Choose Section:</span>
                    <div className="section-pills">
                        {phrasesData.sections.map(section => {
                            const isSelected = selectedSectionId === section.id;
                            const isDone = ProgressService.isSectionComplete(section.id);

                            return (
                                <button
                                    key={section.id}
                                    className={`section-pill ${isSelected ? 'active' : ''}`}
                                    onClick={() => setSelectedSectionId(section.id)}
                                >
                                    <span>{section.title}</span>
                                    {isDone && <span className="material-symbols-outlined fill-icon pill-check">check_circle</span>}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </header>

            {/* Game Mode Cards */}
            <div className="game-cards-grid">
                {GAME_MODES.map(mode => {
                    const isActivityDone = ProgressService.isActivityComplete(selectedSectionId, mode.id);

                    return (
                        <div key={mode.id} className="game-mode-card" onClick={() => setSelectedGame(mode.id)}>
                            <div className="game-mode-icon-box">
                                <span className="game-emoji">{mode.icon}</span>
                            </div>

                            <div className="game-mode-content">
                                <div className="game-mode-title-row">
                                    <h3>{mode.title}</h3>
                                    {isActivityDone && (
                                        <span className="activity-status-chip">
                                            <span className="material-symbols-outlined fill-icon" style={{ fontSize: '0.875rem' }}>check_circle</span>
                                            Done
                                        </span>
                                    )}
                                </div>
                                <p>{mode.description}</p>
                                <span className="game-reward-tag">{mode.reward}</span>
                            </div>

                            <div className="game-card-action">
                                <button className="play-now-btn">
                                    <span>{isActivityDone ? 'Play Again' : 'Play Now'}</span>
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
