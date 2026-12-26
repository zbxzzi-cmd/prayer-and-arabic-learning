import React, { useState, useEffect, useMemo } from 'react';
import Flashcard from '../Flashcard/Flashcard';
import ChunkBreakdownSheet from '../Flashcard/ChunkBreakdownSheet';
import MatchGame from '../Games/MatchGame';
import Level2Mastery from '../Games/Level2Mastery';
import ProgressService from '../../services/ProgressService';
import PrayerModeService from '../../services/PrayerModeService';
import phrasesData from '../../data/phrases.json';
import {
    sectionHasChunks,
    sectionHasMasteryChunks,
    buildMasteryRounds,
    getLevel2RoundIdPrefix,
    getSeenWordKeys,
} from '../../utils/chunkQuizUtils';
import './FlashcardView.css';

const FlashcardView = ({ section, onComplete, onBack }) => {
    const [modeTick, setModeTick] = useState(0);
    useEffect(() => {
        const handler = () => setModeTick(t => t + 1);
        window.addEventListener('prayer-mode-change', handler);
        return () => window.removeEventListener('prayer-mode-change', handler);
    }, []);

    const activeMode = PrayerModeService.getMode();
    const allPhrases = useMemo(
        () => PrayerModeService.getPhrasesForSection(section),
        [section, modeTick]
    );
    const hasAnyChunks = sectionHasChunks(allPhrases);
    const hasMastery = useMemo(() => sectionHasMasteryChunks(allPhrases, 3), [allPhrases]);
    const requiredRoundIds = useMemo(() => {
        if (!hasMastery) return [];
        const prefix = getLevel2RoundIdPrefix(section?.id, activeMode);
        return buildMasteryRounds(allPhrases, 7, prefix).map(r => r.id);
    }, [allPhrases, hasMastery, section?.id, activeMode]);

    const [activeLevel, setActiveLevel] = useState(1); // 1 | 2
    const [stage, setStage] = useState('cards'); // 'cards' | 'transition' | 'match' | 'level1_done'
    const [deck, setDeck] = useState(allPhrases);
    const [round, setRound] = useState(1);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [cardRatings, setCardRatings] = useState({}); // { [phraseId]: 'known' | 'learning' }
    const [sessionSeenPhraseIds, setSessionSeenPhraseIds] = useState([]);
    const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
    const [level1Done, setLevel1Done] = useState(() =>
        section?.id ? ProgressService.isActivityComplete(section.id, 'meanings') : false
    );
    const [level2Mastered, setLevel2Mastered] = useState(() =>
        section?.id && hasMastery ? ProgressService.isLevel2Mastered(section.id, requiredRoundIds) : false
    );

    const currentPhrase = deck[currentIndex];

    useEffect(() => {
        const initialPhrases = PrayerModeService.getPhrasesForSection(section);
        const canMaster = sectionHasMasteryChunks(initialPhrases, 3);
        const prefix = getLevel2RoundIdPrefix(section?.id, PrayerModeService.getMode());
        const roundIds = canMaster ? buildMasteryRounds(initialPhrases, 7, prefix).map(r => r.id) : [];

        setActiveLevel(1);
        setStage('cards');
        setDeck(initialPhrases);
        setRound(1);
        setCurrentIndex(0);
        setCardRatings({});
        setSessionSeenPhraseIds([]);
        setIsBreakdownOpen(false);
        setLevel1Done(section?.id ? ProgressService.isActivityComplete(section.id, 'meanings') : false);
        setLevel2Mastered(section?.id && canMaster ? ProgressService.isLevel2Mastered(section.id, roundIds) : false);
    }, [section, modeTick]);

    const seenWordKeys = useMemo(() => {
        if (!currentPhrase || !hasAnyChunks) return new Set();
        const completedPhraseIds = section?.id ? ProgressService.getCompletedPhraseIds(section.id) : [];
        return getSeenWordKeys(allPhrases, currentPhrase.id, completedPhraseIds, sessionSeenPhraseIds, {
            sections: phrasesData.sections,
            currentSectionId: section?.id,
            getSectionPhrases: (sec) => PrayerModeService.getPhrasesForSection(sec),
            isEarlierPhraseEncountered: (secId, phraseId) =>
                ProgressService.hasEncounteredPhrase(secId, phraseId),
        });
    }, [allPhrases, currentPhrase?.id, hasAnyChunks, section?.id, sessionSeenPhraseIds, modeTick]);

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
        setSessionSeenPhraseIds(prev => (prev.includes(currentPhrase.id) ? prev : [...prev, currentPhrase.id]));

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
        setActiveLevel(1);
        setStage('cards');
        setDeck(allPhrases);
        setRound(1);
        setCurrentIndex(0);
    };

    const handleMatchComplete = () => {
        ProgressService.markActivityComplete(section.id, 'meanings');
        setLevel1Done(true);
        if (onComplete) onComplete('meanings');
        if (hasMastery) {
            setStage('level1_done');
        }
    };

    const renderLevelSwitch = () => {
        if (!hasMastery) return null;
        return (
            <div className="fc-level-switch-wrap">
                <div className="fc-level-switch" role="tablist" aria-label="Meanings & Match levels">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeLevel === 1}
                        className={`fc-level-pill ${activeLevel === 1 ? 'active' : ''}`}
                        onClick={() => setActiveLevel(1)}
                    >
                        <span>Level 1 · Core</span>
                        {level1Done && (
                            <span className="material-symbols-outlined fc-level-icon">check_circle</span>
                        )}
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeLevel === 2}
                        className={`fc-level-pill ${activeLevel === 2 ? 'active' : ''}`}
                        onClick={() => setActiveLevel(2)}
                    >
                        <span>Level 2 · Word Mastery</span>
                        {level2Mastered && (
                            <span className="material-symbols-outlined fc-level-icon is-star">star</span>
                        )}
                    </button>
                </div>
                {activeLevel === 2 && !level1Done && (
                    <p className="fc-soft-tip">
                        Recommended after Level 1 — feel free to jump right in though!
                    </p>
                )}
            </div>
        );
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

    // Level 2: Word Mastery (structured rounds with Verse-in-Context Review -> Quiz)
    if (hasMastery && activeLevel === 2) {
        return (
            <div className="flashcard-view">
                {renderLevelSwitch()}
                <Level2Mastery
                    section={section}
                    onMasteryChange={(val) => setLevel2Mastered(Boolean(val))}
                    onBack={onBack}
                />
            </div>
        );
    }

    if (stage === 'transition') {
        return (
            <div className="flashcard-view">
                {renderLevelSwitch()}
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

    if (stage === 'level1_done' && hasMastery) {
        return (
            <div className="flashcard-view">
                {renderLevelSwitch()}
                <div className="fc-summary-card">
                    <div className="trophy-icon">🏆</div>
                    <h3>Level 1 Complete!</h3>
                    <p className="fc-summary-stat">
                        Masha&apos;Allah! You finished <strong>Meanings &amp; Match</strong> for {section.title} and earned <strong>+50 Hasanat</strong>.
                    </p>
                    <p style={{ color: 'var(--color-on-surface-variant)', margin: 0 }}>
                        Want to go deeper with individual words, or take a calm break?
                    </p>
                    <div className="fc-summary-actions" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                            className="fc-nav-btn"
                            onClick={onBack || handleBackToCards}
                        >
                            {onBack ? 'Take a Break / Back to Section' : 'Review Cards Again'}
                        </button>
                        <button
                            className="fc-nav-btn primary"
                            onClick={() => setActiveLevel(2)}
                        >
                            Try Level 2: Word Mastery →
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (stage === 'match') {
        return (
            <div className="flashcard-view">
                {renderLevelSwitch()}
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
            {renderLevelSwitch()}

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
                    hasChunks={Array.isArray(currentPhrase.chunks) && currentPhrase.chunks.length > 0}
                    onOpenBreakdown={() => setIsBreakdownOpen(true)}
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

            {/* Lifted OUTSIDE Flashcard 3D flip container (+ portaled to document.body) for iOS Safari */}
            <ChunkBreakdownSheet
                isOpen={isBreakdownOpen}
                onClose={() => setIsBreakdownOpen(false)}
                phrase={currentPhrase}
                seenWordKeys={seenWordKeys}
            />
        </div>
    );
};

export default FlashcardView;
