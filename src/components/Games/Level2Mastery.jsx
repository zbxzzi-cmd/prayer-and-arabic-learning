import React, { useState, useEffect, useMemo, useRef } from 'react';
import PrayerModeService from '../../services/PrayerModeService';
import ProgressService from '../../services/ProgressService';
import { ProgressionManager } from '../../services/ProgressionManager';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import phrasesData from '../../data/phrases.json';
import FindThePieceGame from './FindThePieceGame';
import {
    buildMasteryRounds,
    dedupeChunkPool,
    getLevel2RoundIdPrefix,
    getSeenWordKeys,
    getWordKeyLabel,
} from '../../utils/chunkQuizUtils';
import './Level2Mastery.css';

const Level2Mastery = ({ section, onMasteryChange, onBack }) => {
    const [modeTick, setModeTick] = useState(0);
    useEffect(() => {
        const handler = () => setModeTick(t => t + 1);
        window.addEventListener('prayer-mode-change', handler);
        return () => window.removeEventListener('prayer-mode-change', handler);
    }, []);

    const activeMode = PrayerModeService.getMode();
    const idPrefix = getLevel2RoundIdPrefix(section?.id, activeMode);
    const allPhrases = useMemo(
        () => PrayerModeService.getPhrasesForSection(section),
        [section, modeTick]
    );
    const rounds = useMemo(
        () => buildMasteryRounds(allPhrases, 7, idPrefix),
        [allPhrases, idPrefix]
    );
    const requiredRoundIds = useMemo(() => rounds.map(r => r.id), [rounds]);
    const sectionPool = useMemo(() => dedupeChunkPool(allPhrases), [allPhrases]);

    const [activeRoundId, setActiveRoundId] = useState(null);
    const [phase, setPhase] = useState('rounds'); // 'rounds' | 'review' | 'quiz'
    const [revealedMap, setRevealedMap] = useState({});
    const [completedRounds, setCompletedRounds] = useState(() =>
        section?.id ? ProgressService.getCompletedLevel2Rounds(section.id) : []
    );
    const [sectionMastered, setSectionMastered] = useState(() =>
        section?.id ? ProgressService.isLevel2Mastered(section.id, requiredRoundIds) : false
    );
    const [lastReward, setLastReward] = useState({ roundBonus: false, unlockedMastery: false });

    // Single DOM <audio playsInline> + Brother/Sister voice Blob preload (iOS Safari safe)
    const audioRef = useRef(null);
    const [audioUrls, setAudioUrls] = useState({});
    const [playingPhraseId, setPlayingPhraseId] = useState(null);
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());

    const activeRound = rounds.find(r => r.id === activeRoundId) || null;

    const stopAudio = () => {
        const el = audioRef.current;
        if (el) {
            el.onended = null;
            el.onerror = null;
            el.pause();
            try { el.currentTime = 0; } catch { /* ignore */ }
        }
        setPlayingPhraseId(null);
    };

    useEffect(() => {
        const handler = (e) => {
            setStudentVoice(e.detail?.voice || VoiceTransformationService.getStudentVoice());
        };
        window.addEventListener('reciter-voice-change', handler);
        return () => window.removeEventListener('reciter-voice-change', handler);
    }, []);

    useEffect(() => {
        setActiveRoundId(null);
        setPhase('rounds');
        setRevealedMap({});
        const savedRounds = section?.id ? ProgressService.getCompletedLevel2Rounds(section.id) : [];
        const isTrulyMastered = section?.id
            ? ProgressService.reconcileLevel2Mastery(section.id, requiredRoundIds)
            : false;
        setCompletedRounds(savedRounds);
        setSectionMastered(isTrulyMastered);
        if (onMasteryChange) onMasteryChange(isTrulyMastered);
        stopAudio();
    }, [section?.id, requiredRoundIds.join('|')]);

    // Preload verse Blob URLs only while in the Review screen for the active round
    useEffect(() => {
        stopAudio();
        if (phase !== 'review' || !activeRound) {
            setAudioUrls({});
            return undefined;
        }

        let isMounted = true;
        const createdUrls = [];
        const voiceKey = studentVoice === VOICE_TYPES.SISTER ? 'female' : 'male';
        const phrases = activeRound.verseGroups.map(g => g.phrase);

        const preload = async () => {
            const urlMap = {};
            await Promise.all(phrases.map(async (phrase) => {
                try {
                    const details = await AudioManager.getRecordingDetails(phrase.id, voiceKey);
                    if (details?.exists && details?.url) {
                        const res = await fetch(details.url);
                        if (res.ok && isMounted) {
                            const blob = await res.blob();
                            const objUrl = URL.createObjectURL(blob);
                            createdUrls.push(objUrl);
                            urlMap[phrase.id] = objUrl;
                            return;
                        }
                    }
                } catch {
                    // Fallback cleanly below
                }
                if (phrase.audio) urlMap[phrase.id] = phrase.audio;
            }));
            if (isMounted) setAudioUrls(urlMap);
        };

        preload();

        return () => {
            isMounted = false;
            stopAudio();
            createdUrls.forEach(u => URL.revokeObjectURL(u));
        };
    }, [phase, activeRound?.id, studentVoice]);

    // Ensure audio stops cleanly on unmount
    useEffect(() => {
        return () => stopAudio();
    }, []);

    const handleOpenRound = (roundId) => {
        stopAudio();
        setActiveRoundId(roundId);
        setRevealedMap({});
        setLastReward({ roundBonus: false, unlockedMastery: false });
        setPhase('review');
    };

    const handleStartQuiz = () => {
        stopAudio();
        setLastReward({ roundBonus: false, unlockedMastery: false });
        setPhase('quiz');
    };

    const handleBackToRounds = () => {
        stopAudio();
        setActiveRoundId(null);
        setPhase('rounds');
    };

    const handlePlayVerse = (phrase) => {
        const el = audioRef.current;
        const src = audioUrls[phrase.id] || phrase.audio;
        if (!el || !src) return;

        if (playingPhraseId === phrase.id) {
            stopAudio();
            return;
        }

        el.onended = null;
        el.onerror = null;
        el.pause();
        el.src = src;
        try { el.currentTime = 0; } catch { /* ignore */ }
        el.onended = () => setPlayingPhraseId(null);
        el.onerror = () => setPlayingPhraseId(null);
        setPlayingPhraseId(phrase.id);
        el.play().catch(() => setPlayingPhraseId(null));
    };

    const handleToggleChunk = (chunkId) => {
        setRevealedMap(prev => ({ ...prev, [chunkId]: !prev[chunkId] }));
    };

    const displayedRoundChunks = activeRound
        ? activeRound.verseGroups.flatMap(g => g.displayChunks || g.uniqueChunks)
        : [];

    const allInRoundRevealed = displayedRoundChunks.length > 0
        ? displayedRoundChunks.every(item => Boolean(revealedMap[item.id]))
        : false;

    const handleToggleAll = () => {
        if (!activeRound) return;
        if (allInRoundRevealed) {
            setRevealedMap({});
        } else {
            const next = {};
            displayedRoundChunks.forEach(item => { next[item.id] = true; });
            setRevealedMap(next);
        }
    };

    const handleRoundComplete = () => {
        if (!activeRound || !section?.id) return;
        const result = ProgressService.markLevel2RoundComplete(section.id, activeRound.id, requiredRoundIds);
        if (result.isFirstRoundCompletion) {
            ProgressionManager.addHasanat(10, `word_mastery_${activeRound.id}`);
        }
        setCompletedRounds(ProgressService.getCompletedLevel2Rounds(section.id));
        const nowMastered = ProgressService.isLevel2Mastered(section.id, requiredRoundIds);
        if (nowMastered) {
            setSectionMastered(true);
            if (onMasteryChange) onMasteryChange(true);
        }
        setLastReward({
            roundBonus: result.isFirstRoundCompletion,
            unlockedMastery: result.isFirstSectionMastery,
        });
    };

    const getSeenKeysForVerse = (phraseId) => {
        const completedPhraseIds = section?.id ? ProgressService.getCompletedPhraseIds(section.id) : [];
        // Include earlier phrases from this section that appear in earlier rounds too
        const earlierIds = [];
        if (activeRound) {
            for (const p of allPhrases) {
                if (p.id === phraseId) break;
                earlierIds.push(p.id);
            }
        }
        return getSeenWordKeys(allPhrases, phraseId, completedPhraseIds, earlierIds, {
            sections: phrasesData.sections,
            currentSectionId: section?.id,
            getSectionPhrases: (sec) => PrayerModeService.getPhrasesForSection(sec),
            isEarlierPhraseEncountered: (secId, pId) =>
                ProgressService.hasEncounteredPhrase(secId, pId),
        });
    };

    if (rounds.length === 0) {
        return (
            <div className="l2m-container">
                <div className="l2m-card">
                    <p className="l2m-empty">Word mastery rounds aren&apos;t available for this section yet.</p>
                </div>
            </div>
        );
    }

    const doneCount = rounds.filter(r => completedRounds.includes(r.id)).length;
    const isEffectivelyMastered = sectionMastered && doneCount >= rounds.length;

    return (
        <div className="l2m-container">
            {/* Single shared DOM audio element for iOS Safari reliability */}
            <audio ref={audioRef} playsInline preload="auto" style={{ display: 'none' }} />

            {phase === 'rounds' && (
                <div className="l2m-rounds-view">
                    <header className="l2m-header">
                        <div className="l2m-title-row">
                            <h2>Word Mastery Rounds</h2>
                            {isEffectivelyMastered && (
                                <span className="l2m-star-badge">
                                    <span className="material-symbols-outlined">star</span>
                                    Mastered
                                </span>
                            )}
                        </div>
                        <p className="l2m-subtitle">
                            Master every single piece of {section.title} in {rounds.length === 1 ? '1 calm round' : `${rounds.length} calm rounds`} — review inside each verse first, then quiz yourself!
                        </p>
                        <div className="l2m-progress-summary">
                            <span className="l2m-count-pill">
                                {doneCount} of {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'} complete
                            </span>
                        </div>
                    </header>

                    <div className="l2m-rounds-grid">
                        {rounds.map(round => {
                            const isDone = completedRounds.includes(round.id);
                            return (
                                <button
                                    key={round.id}
                                    type="button"
                                    className={`l2m-round-card ${isDone ? 'is-done' : ''}`}
                                    onClick={() => handleOpenRound(round.id)}
                                >
                                    <div className="l2m-round-left">
                                        <span className="l2m-round-title">
                                            {round.title} · {round.verseRange}
                                        </span>
                                        <span className="l2m-round-meta">
                                            {round.items.length} unique pieces · {isDone ? 'Completed' : '+10 Hasanat'}
                                        </span>
                                    </div>
                                    <span className="l2m-round-status">
                                        {isDone ? (
                                            <span className="material-symbols-outlined is-done-icon">check_circle</span>
                                        ) : (
                                            <span className="material-symbols-outlined">arrow_forward</span>
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {phase === 'review' && activeRound && (
                <div className="l2m-review-view">
                    <div className="l2m-top-bar">
                        <button type="button" className="l2m-text-btn" onClick={handleBackToRounds}>
                            ← All Rounds
                        </button>
                        {/* Quiet Skip to Quiz placed cleanly at the TOP (not duplicated at bottom) */}
                        <button type="button" className="l2m-skip-btn" onClick={handleStartQuiz}>
                            Skip to Quiz →
                        </button>
                    </div>

                    <header className="l2m-review-header">
                        <span className="l2m-eyebrow">{activeRound.title} · {activeRound.verseRange}</span>
                        <h3>Review in Context</h3>
                        <p>Listen to each verse, then tap each piece to check its meaning before your quiz.</p>
                        <button type="button" className="l2m-toggle-all-btn" onClick={handleToggleAll}>
                            {allInRoundRevealed ? 'Quiz me (hide all)' : 'Show all meanings'}
                        </button>
                    </header>

                    <div className="l2m-verse-blocks">
                        {activeRound.verseGroups.map(group => {
                            const seenKeys = getSeenKeysForVerse(group.phrase.id);
                            const isPlaying = playingPhraseId === group.phrase.id;
                            const hasAudio = Boolean(audioUrls[group.phrase.id] || group.phrase.audio);

                            return (
                                <section key={group.phrase.id} className="l2m-verse-card">
                                    <div className="l2m-verse-top">
                                        <span className="l2m-verse-pill">{group.verseLabel}</span>
                                        <button
                                            type="button"
                                            className={`l2m-listen-btn ${isPlaying ? 'is-playing' : ''}`}
                                            onClick={() => handlePlayVerse(group.phrase)}
                                            disabled={!hasAudio}
                                        >
                                            <span className="material-symbols-outlined">
                                                {isPlaying ? 'graphic_eq' : 'volume_up'}
                                            </span>
                                            <span>{isPlaying ? 'Playing...' : 'Listen to verse'}</span>
                                        </button>
                                    </div>

                                    <p className="l2m-verse-arabic" dir="rtl">{group.phrase.arabic}</p>
                                    <p className="l2m-verse-translit">{group.phrase.transliteration}</p>
                                    {group.phrase.translation && (
                                        <p className="l2m-verse-translation">{group.phrase.translation}</p>
                                    )}

                                    <div className="l2m-piece-list">
                                        {(group.displayChunks || group.uniqueChunks).map(piece => {
                                            const isRevealed = Boolean(revealedMap[piece.id]);
                                            const isSeenBefore = Boolean(piece.wordKey && seenKeys.has(piece.wordKey));

                                            return (
                                                <div
                                                    key={piece.id}
                                                    role="button"
                                                    tabIndex={0}
                                                    className={`l2m-piece-row ${isRevealed ? 'is-revealed' : ''}`}
                                                    onClick={() => handleToggleChunk(piece.id)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            e.preventDefault();
                                                            handleToggleChunk(piece.id);
                                                        }
                                                    }}
                                                    aria-expanded={isRevealed}
                                                >
                                                    {isSeenBefore && (
                                                        <span className="l2m-seen-badge">
                                                            Seen before · {getWordKeyLabel(piece.wordKey)}
                                                        </span>
                                                    )}
                                                    <span className="l2m-piece-arabic" dir="rtl">{piece.arabic}</span>
                                                    <span className="l2m-piece-translit">{piece.transliteration}</span>
                                                    {isRevealed ? (
                                                        <div className="l2m-piece-meaning-wrap">
                                                            <span className="l2m-piece-meaning">{piece.meaning}</span>
                                                            {piece.note && (
                                                                <span className="l2m-piece-note">{piece.note}</span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="l2m-tap-hint">Tap to reveal</span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {group.repeatNotes.length > 0 && (
                                        <div className="l2m-repeat-note">
                                            {group.repeatNotes.map((note, idx) => (
                                                <p key={idx}>{note}</p>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                    </div>

                    <div className="l2m-review-footer">
                        <button type="button" className="l2m-start-quiz-btn" onClick={handleStartQuiz}>
                            Start Quiz ({activeRound.items.length}) →
                        </button>
                    </div>
                </div>
            )}

            {phase === 'quiz' && activeRound && (
                <div className="l2m-quiz-view">
                    <div className="l2m-top-bar">
                        <button type="button" className="l2m-text-btn" onClick={handleBackToRounds}>
                            ← All Rounds
                        </button>
                        <span className="l2m-round-tag">{activeRound.title} · {activeRound.verseRange}</span>
                    </div>

                    <FindThePieceGame
                        section={section}
                        embedded
                        headerTitle={`${activeRound.title}: ${activeRound.verseRange}`}
                        roundItems={activeRound.items}
                        fallbackPool={sectionPool}
                        requiredRoundIds={requiredRoundIds}
                        showDirectionToggle
                        allowMastery={false}
                        onComplete={handleRoundComplete}
                        customVictory={({ misses, totalTarget, replay }) => {
                            const nextRound = rounds.find(
                                r => r.roundNumber > activeRound.roundNumber && !completedRounds.includes(r.id)
                            ) || rounds.find(r => r.id !== activeRound.id && !completedRounds.includes(r.id));

                            return (
                                <div className="ftp-card ftp-victory">
                                    <div className="ftp-trophy">{lastReward.unlockedMastery ? '🌟' : '🎉'}</div>
                                    <h3>
                                        {lastReward.unlockedMastery
                                            ? `${section.title} Word Mastery Unlocked!`
                                            : `${activeRound.title} Complete!`}
                                    </h3>
                                    <p>
                                        {misses === 0
                                            ? `Clean sweep — you recalled all ${totalTarget} pieces on the first try`
                                            : `Masha'Allah! You worked through all ${totalTarget} pieces in ${activeRound.verseRange}`}
                                    </p>
                                    {lastReward.roundBonus ? (
                                        <div className="ftp-bonus-pill">+10 Hasanat 💚</div>
                                    ) : (
                                        <div className="ftp-bonus-pill is-replayed">
                                            {sectionMastered ? 'Word Mastery Badge Earned' : 'Round Complete'}
                                        </div>
                                    )}
                                    <div className="ftp-victory-actions">
                                        <button type="button" className="ftp-btn-secondary" onClick={replay}>
                                            Practice Again
                                        </button>
                                        {nextRound ? (
                                            <button
                                                type="button"
                                                className="ftp-btn-primary"
                                                onClick={() => handleOpenRound(nextRound.id)}
                                            >
                                                Next: {nextRound.title} →
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="ftp-btn-primary"
                                                onClick={onBack || handleBackToRounds}
                                            >
                                                {onBack ? 'Back to Section' : 'Back to Rounds'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        }}
                    />
                </div>
            )}
        </div>
    );
};

export default Level2Mastery;
