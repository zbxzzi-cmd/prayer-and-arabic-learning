import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    getWordKeyLabel,
    buildAdaptiveChoices,
    shuffleArray,
} from '../../utils/chunkQuizUtils';
import './ChunkBreakdownSheet.css';

const READING_TIP_KEY = 'salat-cbs-reading-tip-seen';

const MINI_RETRY_MESSAGES = [
    'Close! Look again — you can catch it next time',
    "Almost! We'll circle back to this one in a moment",
    'Good try — it will pop back up gently',
];

const ChunkBreakdownSheet = ({ isOpen, onClose, phrase, seenWordKeys }) => {
    const [revealedMap, setRevealedMap] = useState({});
    const [allRevealed, setAllRevealed] = useState(false);
    const [mode, setMode] = useState('explore'); // 'explore' | 'quiz' | 'done'

    // Mini-drill state (scoped strictly to this verse's chunks)
    const [quizQueue, setQuizQueue] = useState([]);
    const [currentItem, setCurrentItem] = useState(null);
    const [choices, setChoices] = useState([]);
    const [selectedChoiceId, setSelectedChoiceId] = useState(null);
    const [answerState, setAnswerState] = useState(null); // null | 'correct' | 'wrong'
    const [wrongCount, setWrongCount] = useState(0);
    const [correctTotal, setCorrectTotal] = useState(0);
    const [uniqueTargetCount, setUniqueTargetCount] = useState(0);
    const audioRef = useRef(null);
    const advanceTimerRef = useRef(null);

    // Show the quick Arabic reading tip ONLY the first time a learner opens Break down words
    const [showReadingTip, setShowReadingTip] = useState(() => {
        try {
            return localStorage.getItem(READING_TIP_KEY) !== '1';
        } catch {
            return true;
        }
    });
    const tipWasShownThisOpenRef = useRef(false);

    const markReadingTipSeen = () => {
        try {
            localStorage.setItem(READING_TIP_KEY, '1');
        } catch {
            // Ignore storage errors
        }
        setShowReadingTip(false);
    };

    const handleClose = () => {
        if (tipWasShownThisOpenRef.current) {
            markReadingTipSeen();
        }
        onClose();
    };

    const chunks = useMemo(() => {
        if (!phrase || !Array.isArray(phrase.chunks)) return [];
        return phrase.chunks.map((c, idx) => ({
            ...c,
            id: `${phrase.id}_c${idx}`,
        }));
    }, [phrase]);

    useEffect(() => {
        if (!isOpen) {
            if (advanceTimerRef.current) {
                clearTimeout(advanceTimerRef.current);
                advanceTimerRef.current = null;
            }
            if (audioRef.current) {
                audioRef.current.pause();
            }
            return;
        }
        if (showReadingTip) {
            tipWasShownThisOpenRef.current = true;
        }
        setRevealedMap({});
        setAllRevealed(false);
        setMode('explore');
        setQuizQueue([]);
        setCurrentItem(null);
        setChoices([]);
        setSelectedChoiceId(null);
        setAnswerState(null);
        setWrongCount(0);
        setCorrectTotal(0);
    }, [isOpen, phrase?.id]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') handleClose();
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
            if (advanceTimerRef.current) {
                clearTimeout(advanceTimerRef.current);
                advanceTimerRef.current = null;
            }
        };
    }, [isOpen, onClose]);

    if (!isOpen || !phrase || chunks.length === 0) return null;

    const handleToggleChunk = (chunkId) => {
        setRevealedMap(prev => {
            const next = { ...prev, [chunkId]: !prev[chunkId] };
            setAllRevealed(chunks.every(c => Boolean(next[c.id])));
            return next;
        });
    };

    const handleToggleAll = () => {
        if (allRevealed) {
            setRevealedMap({});
            setAllRevealed(false);
        } else {
            const next = {};
            chunks.forEach(c => { next[c.id] = true; });
            setRevealedMap(next);
            setAllRevealed(true);
        }
    };

    const handlePlayChunkAudio = (e, src) => {
        e.stopPropagation();
        if (!src || !audioRef.current) return;
        audioRef.current.src = src;
        try { audioRef.current.currentTime = 0; } catch { /* ignore */ }
        audioRef.current.play().catch(() => { /* silent fallback */ });
    };

    const prepareQuestion = (queue, pool) => {
        if (queue.length === 0) {
            setCurrentItem(null);
            setChoices([]);
            setMode('done');
            return;
        }
        const [nextItem, ...rest] = queue;
        setCurrentItem(nextItem);
        setQuizQueue(rest);
        setChoices(buildAdaptiveChoices(nextItem, pool, 4));
        setSelectedChoiceId(null);
        setAnswerState(null);
    };

    const handleStartMiniDrill = () => {
        if (tipWasShownThisOpenRef.current) {
            markReadingTipSeen();
        }
        // Deduplicate exact (arabic, meaning) pairs inside the verse just in case
        const seenPairs = new Set();
        const uniqueVerseChunks = [];
        chunks.forEach(c => {
            const key = `${(c.arabic || '').trim()}||${(c.meaning || '').trim().toLowerCase()}`;
            if (seenPairs.has(key)) return;
            seenPairs.add(key);
            uniqueVerseChunks.push(c);
        });

        const shuffled = shuffleArray(uniqueVerseChunks);
        setWrongCount(0);
        setCorrectTotal(0);
        setUniqueTargetCount(shuffled.length);
        setMode('quiz');
        prepareQuestion(shuffled, uniqueVerseChunks);
    };

    const handleSelectChoice = (choice) => {
        if (!currentItem || answerState) return;
        setSelectedChoiceId(choice.id);

        if (choice.id === currentItem.id) {
            setAnswerState('correct');
            setCorrectTotal(prev => prev + 1);
            advanceTimerRef.current = setTimeout(() => {
                prepareQuestion(quizQueue, chunks);
            }, 680);
        } else {
            setAnswerState('wrong');
            setWrongCount(prev => prev + 1);
            // Re-queue gently at the end so learner finishes on a correct recall
            const requeued = [...quizQueue, currentItem];
            advanceTimerRef.current = setTimeout(() => {
                prepareQuestion(requeued, chunks);
            }, 1050);
        }
    };

    const sheetContent = (
        <div
            className="cbs-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Break down words"
            onClick={handleClose}
        >
            <audio ref={audioRef} playsInline preload="none" style={{ display: 'none' }} />

            <div className="cbs-sheet" onClick={(e) => e.stopPropagation()}>
                <div className="cbs-grabber" aria-hidden="true" />

                <header className="cbs-header">
                    <div className="cbs-title-block">
                        <span className="cbs-eyebrow">
                            {mode === 'explore' ? 'Word by Word' : mode === 'quiz' ? 'Quick Self-Check' : 'Nice Work'}
                        </span>
                        <h3 className="cbs-title">
                            {mode === 'explore' ? 'Break down words' : 'Test these words'}
                        </h3>
                    </div>
                    <button
                        type="button"
                        className="cbs-close-btn"
                        onClick={handleClose}
                        aria-label="Close word breakdown"
                    >
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </header>

                {mode === 'explore' && (
                    <>
                        <div className="cbs-toolbar">
                            <span className="cbs-helper">Tap each piece to reveal its meaning</span>
                            <button
                                type="button"
                                className="cbs-toggle-btn"
                                onClick={handleToggleAll}
                            >
                                {allRevealed ? 'Quiz me' : 'Show all'}
                            </button>
                        </div>

                        <div className="cbs-chunk-list">
                            {chunks.map(chunk => {
                                const isRevealed = Boolean(revealedMap[chunk.id]);
                                const isSeenBefore = Boolean(chunk.wordKey && seenWordKeys?.has(chunk.wordKey));

                                return (
                                    <div
                                        key={chunk.id}
                                        role="button"
                                        tabIndex={0}
                                        className={`cbs-chunk-row ${isRevealed ? 'is-revealed' : ''}`}
                                        onClick={() => handleToggleChunk(chunk.id)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleToggleChunk(chunk.id);
                                            }
                                        }}
                                        aria-expanded={isRevealed}
                                    >
                                        <div className="cbs-chunk-top">
                                            <div className="cbs-chunk-badges">
                                                {isSeenBefore && (
                                                    <span className="cbs-seen-badge">
                                                        Seen before · {getWordKeyLabel(chunk.wordKey)}
                                                    </span>
                                                )}
                                            </div>
                                            {chunk.audio && (
                                                <button
                                                    type="button"
                                                    className="cbs-audio-btn"
                                                    aria-label={`Play ${chunk.transliteration}`}
                                                    onClick={(e) => handlePlayChunkAudio(e, chunk.audio)}
                                                >
                                                    <span className="material-symbols-outlined">volume_up</span>
                                                </button>
                                            )}
                                        </div>

                                        {/* Strict text hierarchy: Arabic (calm top) -> Transliteration (bold) -> Meaning (below) */}
                                        <p className="cbs-chunk-arabic" dir="rtl">{chunk.arabic}</p>
                                        <p className="cbs-chunk-translit">{chunk.transliteration}</p>

                                        {isRevealed ? (
                                            <div className="cbs-chunk-meaning-wrap">
                                                <p className="cbs-chunk-meaning">{chunk.meaning}</p>
                                                {chunk.note && (
                                                    <p className="cbs-chunk-note">{chunk.note}</p>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="cbs-tap-pill">Tap to reveal</span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {showReadingTip && (
                            <div className="cbs-footnote" role="note">
                                <div className="cbs-footnote-head">
                                    <span className="cbs-footnote-title">
                                        <span className="material-symbols-outlined">lightbulb</span>
                                        Why pieces look slightly different from the full verse
                                    </span>
                                    <button
                                        type="button"
                                        className="cbs-footnote-dismiss"
                                        onClick={markReadingTipSeen}
                                    >
                                        Got it
                                    </button>
                                </div>
                                <p>
                                    <strong>Sounds connect when spoken together:</strong> The end of one word often blends smoothly into the next, so you&apos;ll hear a slight shift compared to reading it alone (e.g., <strong>Bismil-lahi</strong> + <strong>ar-RaHmaan</strong> → <strong>Bismil-laher-RaHmaan</strong>).
                                </p>
                                <p>
                                    <strong>&ldquo;Of&rdquo; is built in automatically:</strong> Arabic doesn&apos;t need a separate word for &ldquo;of&rdquo; — placing two nouns side by side connects them (e.g., <strong>Day</strong> + <strong>Judgment</strong> → &ldquo;Day of Judgment&rdquo;).
                                </p>
                            </div>
                        )}

                        <div className="cbs-footer-actions">
                            <button
                                type="button"
                                className="cbs-primary-btn"
                                onClick={handleStartMiniDrill}
                            >
                                <span className="material-symbols-outlined">psychology</span>
                                <span>Test these words</span>
                            </button>
                        </div>
                    </>
                )}

                {mode === 'quiz' && currentItem && (
                    <div className="cbs-quiz-body">
                        <div className="cbs-quiz-meta">
                            <span className="cbs-quiz-pill">
                                {Math.min(correctTotal + 1, uniqueTargetCount)} of {uniqueTargetCount}
                            </span>
                            <button
                                type="button"
                                className="cbs-text-link"
                                onClick={() => setMode('explore')}
                            >
                                Back to list
                            </button>
                        </div>

                        <div className="cbs-quiz-prompt">
                            <span className="cbs-prompt-label">Which part means</span>
                            <p className="cbs-prompt-meaning">&ldquo;{currentItem.meaning}&rdquo;?</p>
                        </div>

                        <div className={`cbs-quiz-choices ${choices.length === 2 ? 'cols-2' : ''}`}>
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
                                        className={`cbs-choice-chip ${stateClass}`}
                                        onClick={() => handleSelectChoice(choice)}
                                        disabled={Boolean(answerState)}
                                    >
                                        <span className="cbs-choice-arabic" dir="rtl">{choice.arabic}</span>
                                        <span className="cbs-choice-translit">{choice.transliteration}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className={`cbs-quiz-feedback ${answerState ? 'is-visible' : ''}`} aria-live="polite">
                            {answerState === 'correct' && 'Yes! You remembered that one'}
                            {answerState === 'wrong' && MINI_RETRY_MESSAGES[wrongCount % MINI_RETRY_MESSAGES.length]}
                        </div>
                    </div>
                )}

                {mode === 'done' && (
                    <div className="cbs-done-body">
                        <div className="cbs-done-icon">✨</div>
                        <h4>You got every piece!</h4>
                        <p>
                            {wrongCount === 0
                                ? `Clean sweep — all ${uniqueTargetCount} pieces recalled on the first try`
                                : `You stayed with it and nailed all ${uniqueTargetCount} pieces`}
                        </p>
                        <div className="cbs-done-actions">
                            <button
                                type="button"
                                className="cbs-secondary-btn"
                                onClick={handleStartMiniDrill}
                            >
                                Practice again
                            </button>
                            <button
                                type="button"
                                className="cbs-primary-btn"
                                onClick={handleClose}
                            >
                                Back to card
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    return createPortal(sheetContent, document.body);
};

export default ChunkBreakdownSheet;
