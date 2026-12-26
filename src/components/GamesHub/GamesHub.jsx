import React, { useState, useEffect } from 'react';
import phrasesData from '../../data/phrases.json';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import MatchGame from '../Games/MatchGame';
import FindThePieceGame from '../Games/FindThePieceGame';
import {
    sectionHasMasteryChunks,
    buildMasteryRounds,
    getLevel2RoundIdPrefix,
} from '../../utils/chunkQuizUtils';
import './GamesHub.css';

const GamesHub = () => {
    const [activeMode, setActiveMode] = useState('match'); // 'match' | 'find'
    const [selectedSectionId, setSelectedSectionId] = useState(null);
    const [, setTick] = useState(0);

    useEffect(() => {
        const handler = () => setTick(t => t + 1);
        window.addEventListener('progress-update', handler);
        window.addEventListener('prayer-mode-change', handler);
        return () => {
            window.removeEventListener('progress-update', handler);
            window.removeEventListener('prayer-mode-change', handler);
        };
    }, []);

    const activePrayerMode = PrayerModeService.getMode();

    const activeSection = selectedSectionId
        ? phrasesData.sections.find(s => s.id === selectedSectionId) || phrasesData.sections[0]
        : null;

    const getRoundIdsForSection = (section) => {
        const activePhrases = PrayerModeService.getPhrasesForSection(section);
        const prefix = getLevel2RoundIdPrefix(section.id, activePrayerMode);
        return buildMasteryRounds(activePhrases, 7, prefix).map(r => r.id);
    };

    const chunkSections = phrasesData.sections.filter(s => {
        const activePhrases = PrayerModeService.getPhrasesForSection(s);
        return sectionHasMasteryChunks(activePhrases, 3);
    });

    if (activeSection) {
        return (
            <div className="active-game-container">
                <div className="game-top-bar">
                    <button className="back-link" onClick={() => setSelectedSectionId(null)}>
                        <span className="material-symbols-outlined">arrow_back</span>
                        <span>Back to Quick Play</span>
                    </button>
                    <span className="current-game-tag">
                        {activeMode === 'match' ? 'Match Whole Verses' : 'Find the Meaning'} · {activeSection.title}
                    </span>
                </div>

                {activeMode === 'match' ? (
                    <MatchGame
                        section={activeSection}
                        rewardPoints={50}
                        onComplete={() => ProgressService.markActivityComplete(activeSection.id, 'meanings')}
                    />
                ) : (
                    <FindThePieceGame
                        section={activeSection}
                        maxQuestions={10}
                        requiredRoundIds={getRoundIdsForSection(activeSection)}
                        showDirectionToggle
                        allowMastery={false}
                        onBack={() => setSelectedSectionId(null)}
                    />
                )}
            </div>
        );
    }

    const displayedSections = activeMode === 'match' ? phrasesData.sections : chunkSections;

    return (
        <div className="games-hub">
            <header className="games-hero">
                <span className="games-eyebrow">Quick Practice</span>
                <h1 className="font-headline">
                    {activeMode === 'match' ? 'Match Whole Verses' : 'Find the Meaning'}
                </h1>
                <p className="games-subtitle">
                    {activeMode === 'match'
                        ? 'Pick any prayer section below for a fast cross-section Arabic-to-English matching check.'
                        : 'Practice recognizing individual spoken meaning-chunks from your prayer verses.'}
                </p>

                <div className="games-mode-switch" role="tablist" aria-label="Quick play mode">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeMode === 'match'}
                        className={`games-mode-pill ${activeMode === 'match' ? 'active' : ''}`}
                        onClick={() => setActiveMode('match')}
                    >
                        Match Whole Verses
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeMode === 'find'}
                        className={`games-mode-pill ${activeMode === 'find' ? 'active' : ''}`}
                        onClick={() => setActiveMode('find')}
                    >
                        Find the Meaning
                    </button>
                </div>
            </header>

            <div className="game-cards-grid">
                {displayedSections.map(section => {
                    const isDone = activeMode === 'match'
                        ? ProgressService.isActivityComplete(section.id, 'meanings')
                        : ProgressService.isLevel2Mastered(section.id, getRoundIdsForSection(section));

                    return (
                        <div
                            key={section.id}
                            className="game-mode-card"
                            onClick={() => setSelectedSectionId(section.id)}
                        >
                            <div className="game-mode-icon-box">
                                <span className="game-emoji">{activeMode === 'match' ? '🎯' : '🧩'}</span>
                            </div>

                            <div className="game-mode-content">
                                <div className="game-mode-title-row">
                                    <h3>{section.title}</h3>
                                    {isDone && (
                                        <span className="activity-status-chip">
                                            <span className="material-symbols-outlined fill-icon" style={{ fontSize: '0.875rem' }}>
                                                {activeMode === 'match' ? 'check_circle' : 'star'}
                                            </span>
                                            {activeMode === 'match' ? 'Done' : 'Mastered'}
                                        </span>
                                    )}
                                </div>
                                <p>
                                    {activeMode === 'match'
                                        ? 'Match Arabic phrases (with transliteration & audio) to their English meanings.'
                                        : 'Spot key spoken pieces in either direction — Meaning → Arabic or Arabic → Meaning.'}
                                </p>
                                <span className="game-reward-tag">
                                    {activeMode === 'match'
                                        ? '+50 Hasanat'
                                        : 'Quick mixed practice'}
                                </span>
                            </div>

                            <div className="game-card-action">
                                <button className="play-now-btn" type="button">
                                    <span>{isDone ? 'Play Again' : 'Play Now'}</span>
                                    <span className="material-symbols-outlined">play_arrow</span>
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {activeMode === 'find' && chunkSections.length < phrasesData.sections.length && (
                <p className="games-coming-note">
                    Very short sections (like Takbir) use Flashcard word breakdowns instead of a full quiz.
                </p>
            )}
        </div>
    );
};

export default GamesHub;
