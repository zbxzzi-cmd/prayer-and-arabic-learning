import React, { useState, useEffect, useRef } from 'react';
import PrayerModeService from '../../services/PrayerModeService';
import ProgressService from '../../services/ProgressService';
import {
    buildLevel2Questions,
    buildAdaptiveChoices,
    shuffleArray,
} from '../../utils/chunkQuizUtils';
import './FindThePieceGame.css';

const MISMATCH_MESSAGES = [
    'Ooh, so close! Read the verse below, then tap Next to try it again later',
    'Good try! Check where it sits in the verse, then tap Next to keep going',
    'Almost there — steady recall sticks! Tap Next whenever you are ready',
];

const FindThePieceGame = ({
    section,
    embedded = false,
    headerTitle = null,
    roundItems = null,       // When passed (Home Level 2 rounds), quizzes ALL items in this round
    fallbackPool = null,     // Optional section-wide pool used only if round has < 4 unique options
    maxQuestions = 10,
    showDirectionToggle = false,
    defaultDirection = 'meaning-to-arabic', // 'meaning-to-arabic' | 'arabic-to-meaning'
    allowMastery = false,    // Strictly false for Play tab quick mixed rounds (prevents false mastery)
    requiredRoundIds = null, // Optional exact round IDs for active prayer mode mastery badge
    customVictory = null,    // Optional custom victory renderer ({ misses, totalTarget, replay, direction })
    onComplete,
    onBack,
}) => {
    const [direction, setDirection] = useState(defaultDirection);
    const [primaryPool, setPrimaryPool] = useState([]);
    const [sectionFallbackPool, setSectionFallbackPool] = useState([]);
    const [queue, setQueue] = useState([]);
    const [currentItem, setCurrentItem] = useState(null);
    const [choices, setChoices] = useState([]);
    const [totalTarget, setTotalTarget] = useState(0);
    const [answeredCount, setAnsweredCount] = useState(0);
    const [misses, setMisses] = useState(0);
    const [selectedChoiceId, setSelectedChoiceId] = useState(null);
    const [answerState, setAnswerState] = useState(null); // null | 'correct' | 'wrong'
    const [isComplete, setIsComplete] = useState(false);
    const [alreadyMastered, setAlreadyMastered] = useState(() =>
        section?.id ? ProgressService.isLevel2Mastered(section.id, requiredRoundIds) : false
    );
    const timerRef = useRef(null);
    const isMountedRef = useRef(true);

    const clearPendingTimer = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    };

    const startRound = (activeDir = direction) => {
        clearPendingTimer();

        let questions = [];
        let pPool = [];
        let fPool = [];

        if (Array.isArray(roundItems) && roundItems.length > 0) {
            // Structured Home Level 2 round: test every piece in this round with round-first distractors
            questions = shuffleArray(roundItems);
            pPool = roundItems;
            fPool = Array.isArray(fallbackPool) ? fallbackPool : [];
        } else {
            // Quick mixed practice (Play tab): shuffle full pool and slice maxQuestions
            const activePhrases = PrayerModeService.getPhrasesForSection(section);
            const built = buildLevel2Questions(activePhrases, maxQuestions);
            questions = built.questions;
            pPool = built.pool;
            fPool = [];
        }

        setDirection(activeDir);
        setPrimaryPool(pPool);
        setSectionFallbackPool(fPool);
        setTotalTarget(questions.length);
        setAnsweredCount(0);
        setMisses(0);
        setSelectedChoiceId(null);
        setAnswerState(null);
        setIsComplete(false);
        setAlreadyMastered(section?.id ? ProgressService.isLevel2Mastered(section.id, requiredRoundIds) : false);

        if (questions.length === 0) {
            setQueue([]);
            setCurrentItem(null);
            setChoices([]);
            return;
        }

        const [first, ...rest] = questions;
        setCurrentItem(first);
        setQueue(rest);
        setChoices(buildAdaptiveChoices(first, pPool, 4, fPool));
    };

    useEffect(() => {
        isMountedRef.current = true;
        startRound(defaultDirection);
        return () => {
            isMountedRef.current = false;
            clearPendingTimer();
        };
    }, [section?.id, defaultDirection, maxQuestions, roundItems]);

    const handleDirectionChange = (nextDir) => {
        if (nextDir === direction) return;
        startRound(nextDir);
    };

    const advanceQueue = (nextQueue, pPool, fPool) => {
        clearPendingTimer();
        if (nextQueue.length === 0) {
            setCurrentItem(null);
            setChoices([]);
            setIsComplete(true);

            // Play tab quick practice passes allowMastery=false so it can never bypass Level 2 rounds
            if (allowMastery && section?.id) {
                ProgressService.markLevel2Mastered(section.id);
                setAlreadyMastered(true);
            }
            if (onComplete) onComplete({ misses, totalTarget, direction });
            return;
        }

        const [nextItem, ...rest] = nextQueue;
        setCurrentItem(nextItem);
        setQueue(rest);
        setChoices(buildAdaptiveChoices(nextItem, pPool, 4, fPool));
        setSelectedChoiceId(null);
        setAnswerState(null);
    };

    const handleSelect = (choice) => {
        if (!currentItem || answerState) return;
        setSelectedChoiceId(choice.id);

        if (choice.id === currentItem.id) {
            setAnswerState('correct');
            setAnsweredCount(prev => prev + 1);
            clearPendingTimer();
            timerRef.current = setTimeout(() => {
                if (!isMountedRef.current) return;
                advanceQueue(queue, primaryPool, sectionFallbackPool);
            }, 680);
        } else {
            // Wrong answer: do NOT auto-advance — hold with full verse-context hint + manual Next button
            setAnswerState('wrong');
            setMisses(prev => prev + 1);
        }
    };

    const handleManualNext = () => {
        if (answerState !== 'wrong' || !currentItem) return;
        const requeued = [...queue, currentItem];
        advanceQueue(requeued, primaryPool, sectionFallbackPool);
    };

    if (totalTarget === 0) {
        return (
            <div className="ftp-game">
                <div className="ftp-card ftp-empty">
                    <p>Word breakdowns aren&apos;t ready for this section yet — check back soon!</p>
                </div>
            </div>
        );
    }

    const progressPct = totalTarget > 0 ? Math.min(100, Math.round((answeredCount / totalTarget) * 100)) : 0;

    return (
        <div className="ftp-game">
            <header className="ftp-header">
                <div className="ftp-header-top">
                    <h2>{headerTitle || (embedded ? 'Level 2: Word Mastery' : 'Find the Meaning')}</h2>
                    {alreadyMastered && (
                        <span className="ftp-mastery-badge">
                            <span className="material-symbols-outlined">star</span>
                            Mastered
                        </span>
                    )}
                </div>
                <p>
                    {direction === 'meaning-to-arabic'
                        ? 'Tap the Arabic piece that matches each meaning'
                        : 'Tap the English meaning that matches each Arabic piece'}
                </p>

                {showDirectionToggle && (
                    <div className="ftp-direction-toggle" role="tablist" aria-label="Quiz direction">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={direction === 'meaning-to-arabic'}
                            className={`ftp-dir-pill ${direction === 'meaning-to-arabic' ? 'active' : ''}`}
                            onClick={() => handleDirectionChange('meaning-to-arabic')}
                        >
                            Meaning → Arabic
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={direction === 'arabic-to-meaning'}
                            className={`ftp-dir-pill ${direction === 'arabic-to-meaning' ? 'active' : ''}`}
                            onClick={() => handleDirectionChange('arabic-to-meaning')}
                        >
                            Arabic → Meaning
                        </button>
                    </div>
                )}
            </header>

            {isComplete ? (
                customVictory ? customVictory({
                    misses,
                    totalTarget,
                    direction,
                    replay: () => startRound(direction),
                }) : (
                    <div className="ftp-card ftp-victory">
                        <div className="ftp-trophy">✨</div>
                        <h3>Masha&apos;Allah — Great Practice!</h3>
                        <p>
                            {misses === 0
                                ? `Amazing focus — you nailed all ${totalTarget} pieces on the first try`
                                : `You recognized all ${totalTarget} pieces from ${section.title} — that's real progress`}
                        </p>
                        <div className="ftp-bonus-pill is-replayed">
                            Quick mixed practice complete
                        </div>
                        <div className="ftp-victory-actions">
                            <button type="button" className="ftp-btn-secondary" onClick={() => startRound(direction)}>
                                Play Again
                            </button>
                            {onBack && (
                                <button type="button" className="ftp-btn-primary" onClick={onBack}>
                                    Back
                                </button>
                            )}
                        </div>
                    </div>
                )
            ) : currentItem && (
                <div className="ftp-card">
                    <div className="ftp-progress-row">
                        <span className="ftp-count-pill">
                            {Math.min(answeredCount + 1, totalTarget)} of {totalTarget}
                        </span>
                        <div className="ftp-progress-track" aria-hidden="true">
                            <div className="ftp-progress-fill" style={{ width: `${progressPct}%` }} />
                        </div>
                    </div>

                    <div className="ftp-prompt">
                        {direction === 'meaning-to-arabic' ? (
                            <>
                                <span className="ftp-prompt-label">Which piece means</span>
                                <p className="ftp-prompt-meaning">&ldquo;{currentItem.meaning}&rdquo;?</p>
                            </>
                        ) : (
                            <>
                                <span className="ftp-prompt-label">What does this piece mean?</span>
                                <p className="ftp-prompt-arabic" dir="rtl">{currentItem.arabic}</p>
                                <p className="ftp-prompt-translit">{currentItem.transliteration}</p>
                            </>
                        )}
                    </div>

                    <div className={`ftp-choices ${choices.length === 2 ? 'cols-1' : ''}`}>
                        {choices.map(choice => {
                            let stateClass = '';
                            if (answerState && choice.id === selectedChoiceId) {
                                stateClass = answerState === 'correct' ? 'is-correct' : 'is-wrong';
                            } else if (answerState === 'wrong' && choice.id === currentItem.id) {
                                stateClass = 'is-hint';
                            }

                            return (
                                <button
                                    key={choice.id}
                                    type="button"
                                    className={`ftp-choice ${stateClass}`}
                                    onClick={() => handleSelect(choice)}
                                    disabled={Boolean(answerState)}
                                >
                                    {direction === 'meaning-to-arabic' ? (
                                        <>
                                            <span className="ftp-choice-arabic" dir="rtl">{choice.arabic}</span>
                                            <span className="ftp-choice-translit">{choice.transliteration}</span>
                                        </>
                                    ) : (
                                        <span className="ftp-choice-meaning">{choice.meaning}</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <div className={`ftp-feedback-area ${answerState ? 'is-visible' : ''}`} aria-live="polite">
                        {answerState === 'correct' && (
                            <p className="ftp-feedback-ok">
                                {currentItem.note
                                    ? `Spot on! ${currentItem.note}`
                                    : 'Spot on! Keep going'}
                            </p>
                        )}
                        {answerState === 'wrong' && (
                            <div className="ftp-miss-panel">
                                <p className="ftp-miss-msg">
                                    {MISMATCH_MESSAGES[misses % MISMATCH_MESSAGES.length]}
                                </p>
                                {(currentItem.verseTranslit || currentItem.verseTranslation) && (
                                    <div className="ftp-verse-hint-box">
                                        <p className="ftp-verse-hint">
                                            <strong>From {currentItem.verseLabel || `Verse ${currentItem.verseNumber}`}:</strong>{' '}
                                            {currentItem.verseTranslit}
                                        </p>
                                        {currentItem.verseTranslation && (
                                            <p className="ftp-verse-translation">
                                                &ldquo;{currentItem.verseTranslation}&rdquo;
                                            </p>
                                        )}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    className="ftp-btn-primary ftp-next-btn"
                                    onClick={handleManualNext}
                                >
                                    Next →
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default FindThePieceGame;
