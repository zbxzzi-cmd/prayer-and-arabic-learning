import React, { useState, useEffect } from 'react';
import AudioPlayer from '../AudioPlayer/AudioPlayer';
import InlineAudioBar from '../AudioPlayer/InlineAudioBar';
import Recorder from '../Recorder/Recorder';
import ThemeSwitcher from '../ThemeSwitcher/ThemeSwitcher';
import { AudioManager } from '../../services/AudioManager';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService, { PRAYER_MODES, RAK3_OPTIONS } from '../../services/PrayerModeService';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import AuthService from '../../services/AuthService';
import { AudioAnalysisService } from '../../services/AudioAnalysisService';
import { getPhraseWords, splitTranslitShaddah } from '../../utils/phraseBreakdown';
import './LearningView.css';

const stripTrailingEmojis = (text = '') =>
    text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]+/gu, '').trim();

const TEACHER_EXPLANATION_SPEEDS = ['0.5', '0.75', '1', '1.25', '1.5'];

const COURTYARD_LEAF_MAP = {
    emerald: 'olive%20tree%20leaves.png',
    pastel: 'date%20leaves.png',
    lavender: 'figs%20tree%20leaves.png',
    rosewood: 'pomegranete%20leaves.png',
};

const isBackgroundDark = () => {
    try {
        const bg = getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim();
        const hex = bg.replace('#', '');
        if (hex.length !== 6) return false;
        const r = parseInt(hex.slice(0, 2), 16) / 255;
        const g = parseInt(hex.slice(2, 4), 16) / 255;
        const b = parseInt(hex.slice(4, 6), 16) / 255;
        const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
        const lum = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
        return lum < 0.35;
    } catch {
        return false;
    }
};

const getCourtyardLeafUrl = (themeId) => {
    if (isBackgroundDark()) return null;
    const file = COURTYARD_LEAF_MAP[themeId] || COURTYARD_LEAF_MAP.pastel;
    return `${import.meta.env.BASE_URL}courtyard-leaves/${file}`;
};

const VerseBreakdownPanel = ({ phrase, studentVoice }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [showInfo, setShowInfo] = useState(false);
    const [tab, setTab] = useState('groups'); // 'groups' | 'words'
    const [selectedItem, setSelectedItem] = useState(null);
    const [itemFeedback, setItemFeedback] = useState(null);
    const [listenCounts, setListenCounts] = useState({});

    const segments = phrase?.segments || [];
    const words = getPhraseWords(phrase);
    const hasGroups = segments.length > 0;
    const hasWords = words.length > 1;

    useEffect(() => {
        if (!hasGroups && hasWords) setTab('words');
        else setTab('groups');
        setSelectedItem(null);
        setItemFeedback(null);
        setIsOpen(false);
    }, [phrase?.id, hasGroups, hasWords]);

    if (!hasGroups && !hasWords) return null;

    const activeItems = tab === 'groups' ? segments : words;
    const currentItem = selectedItem || activeItems[0];

    const handleTabSwitch = (nextTab) => {
        setTab(nextTab);
        const nextList = nextTab === 'groups' ? segments : words;
        setSelectedItem(nextList[0] || null);
        setItemFeedback(null);
    };

    const handleSelectChip = (item) => {
        setSelectedItem(item);
        setItemFeedback(null);
    };

    const handlePieceAudioEnd = (id) => {
        setListenCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    };

    return (
        <div className="verse-breakdown-wrapper">
            <div className="breakdown-trigger-row">
                <button
                    type="button"
                    className={`breakdown-toggle-btn ${isOpen ? 'open' : ''}`}
                    onClick={() => {
                        setIsOpen(prev => {
                            const next = !prev;
                            if (next && !selectedItem && activeItems[0]) {
                                setSelectedItem(activeItems[0]);
                            }
                            return next;
                        });
                    }}
                >
                    <span className="material-symbols-outlined">content_cut</span>
                    <span>Break down the verse</span>
                    <span className="material-symbols-outlined">
                        {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                </button>

                <button
                    type="button"
                    className={`breakdown-info-btn ${showInfo ? 'active' : ''}`}
                    onClick={() => setShowInfo(v => !v)}
                    aria-label="About Break down the verse"
                    title="What does this do?"
                >
                    <span className="material-symbols-outlined">info</span>
                </button>
            </div>

            {showInfo && (
                <div className="breakdown-info-box">
                    <p>
                        Break longer verses into smaller <strong>Grouped Phrases</strong> or practice{' '}
                        <strong>Word by Word</strong>. Tap any piece to listen as many times as you like,
                        record yourself, and get instant AI pronunciation feedback before putting the full verse together!
                    </p>
                    {phrase?.fiqhNote && (
                        <p className="breakdown-fiqh-note">
                            <strong>Fiqh note:</strong> {phrase.fiqhNote}
                        </p>
                    )}
                </div>
            )}

            {isOpen && (
                <div className="verse-breakdown-panel">
                    <div className="breakdown-header-row">
                        <span className="breakdown-title">Choose Breakdown Style</span>
                        <div className="breakdown-tabs">
                            {hasGroups && (
                                <button
                                    type="button"
                                    className={`breakdown-tab-btn ${tab === 'groups' ? 'active' : ''}`}
                                    onClick={() => handleTabSwitch('groups')}
                                >
                                    Grouped Phrases
                                </button>
                            )}
                            {hasWords && (
                                <button
                                    type="button"
                                    className={`breakdown-tab-btn ${tab === 'words' ? 'active' : ''}`}
                                    onClick={() => handleTabSwitch('words')}
                                >
                                    Word by Word
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="breakdown-chips-grid">
                        {activeItems.map((item) => {
                            const isSelected = currentItem?.id === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    className={`breakdown-word-chip ${isSelected ? 'playing' : ''}`}
                                    onClick={() => handleSelectChip(item)}
                                >
                                    <span className="chip-arabic arabic-script">{item.arabic}</span>
                                    {item.transliteration && (
                                        <span className="chip-translit">{item.transliteration}</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {currentItem && (
                        <div className="breakdown-practice-box">
                            <div className="breakdown-practice-header">
                                <span className="arabic-script breakdown-practice-arabic">{currentItem.arabic}</span>
                                {currentItem.transliteration && (
                                    <span className="breakdown-practice-translit">{currentItem.transliteration}</span>
                                )}
                                {currentItem.translation && (
                                    <span className="breakdown-practice-translation">&ldquo;{currentItem.translation}&rdquo;</span>
                                )}
                            </div>

                            <div className="practice-dock breakdown-practice-dock">
                                <AudioPlayer
                                    src={currentItem.audio}
                                    phraseId={currentItem.id}
                                    listenCount={listenCounts[currentItem.id] || 0}
                                    onEnded={() => handlePieceAudioEnd(currentItem.id)}
                                />
                                <Recorder
                                    phrase={currentItem}
                                    onAnalysisComplete={(res) => setItemFeedback(res)}
                                />
                            </div>

                            {itemFeedback && (
                                <div style={{ marginTop: '20px' }}>
                                    <FeedbackCard
                                        feedback={itemFeedback}
                                        phraseId={currentItem.id}
                                        onRetry={() => setItemFeedback(null)}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

// --- SUB-COMPONENT: Comprehensive Feedback Card ---
const FeedbackCard = ({ feedback, phraseId, onNext, onRetry }) => {
    const [explanationUrl, setExplanationUrl] = useState(null);

    useEffect(() => {
        let isMounted = true;
        let createdUrl = null;
        setExplanationUrl(null);

        const loadExpl = async () => {
            const blob = await AudioManager.getExplanation(phraseId);
            if (blob && isMounted) {
                createdUrl = URL.createObjectURL(blob);
                setExplanationUrl(createdUrl);
            }
        };
        if (feedback.score < 100) loadExpl();
        return () => {
            isMounted = false;
            if (createdUrl) URL.revokeObjectURL(createdUrl);
        };
    }, [feedback, phraseId]);

    const hasDetectedErrors = Boolean(
        feedback.noSpeechOrTooNoisy ||
        (feedback.debug?.detectedSwaps && feedback.debug.detectedSwaps.length > 0) ||
        feedback.details.some(d => !/mastery check|teacher tip/i.test(d.type || ''))
    );
    const isCleanPass80To95 =
        !hasDetectedErrors &&
        feedback.passed &&
        feedback.score >= 80 &&
        feedback.score <= 95;

    return (
        <div className={`feedback-card-premium ${feedback.passed ? 'success' : 'retry'}`}>
            <div className="feedback-header-premium">
                <div className="score-halo">
                    <svg viewBox="0 0 80 80">
                        <circle className="halo-bg" cx="40" cy="40" r="34" />
                        <circle className="halo-progress" cx="40" cy="40" r="34" style={{ strokeDashoffset: 213.6 - (213.6 * (feedback.score / 100)) }} />
                    </svg>
                    <span className="halo-text">{feedback.score}%</span>
                </div>
                <div className="feedback-summary">
                    <h4>
                        {feedback.noSpeechOrTooNoisy
                            ? "Couldn't Hear Your Recitation Clearly"
                            : feedback.score >= 90
                            ? "Masha'Allah — Beautifully Recited!"
                            : feedback.passed
                            ? "Masha'Allah — Clear & Valid!"
                            : "Great Effort — You're So Close!"}
                    </h4>
                    <p>
                        {feedback.noSpeechOrTooNoisy
                            ? "No clear Arabic recitation detected — let's try one more calm take:"
                            : isCleanPass80To95
                            ? "Your letters and vowels were clear and valid — the remaining points only reflect natural voice tone, pace, or microphone acoustics."
                            : feedback.score >= 90
                            ? "Near-native polish — your Arabic letters, vowels, and flow shine."
                            : feedback.passed
                            ? "Your prayer recitation is clear and valid! Take a calm look below if you'd like to polish any detail."
                            : "You're doing wonderfully — every practice attempt strengthens your prayer! Let's polish a quick detail together:"}
                    </p>
                </div>
            </div>

            <div className="feedback-details-premium">
                {explanationUrl && (
                    <InlineAudioBar
                        src={explanationUrl}
                        label="Teacher's Explanation"
                        speeds={TEACHER_EXPLANATION_SPEEDS}
                    />
                )}
                {feedback.details.map((item, idx) => (
                    <div key={idx} className="improvement-item">
                        <div className="icon-box">
                            <span className="material-symbols-outlined">
                                {item.video_link && !item.video_link.isOptionalOnlineBonus
                                    ? 'ondemand_video'
                                    : item.type.toLowerCase().includes('mic') || item.type.toLowerCase().includes('quiet')
                                    ? 'mic'
                                    : item.type.toLowerCase().includes('sun') || item.type.toLowerCase().includes('wasl')
                                    ? 'record_voice_over'
                                    : 'school'}
                            </span>
                        </div>
                        <div className="improvement-text-content">
                            <h5>{stripTrailingEmojis(item.type)}</h5>
                            <p className="item-message">{item.message}</p>
                            {item.advice && <p className="advice-text">{item.advice}</p>}
                            {item.video_link && (
                                <a
                                    href={item.video_link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="video-lesson-btn"
                                >
                                    <span className="material-symbols-outlined">play_circle</span>
                                    <span>
                                        {item.video_link.isOptionalOnlineBonus
                                            ? item.video_link.title
                                            : `Watch Video Lesson: ${item.video_link.title}`}
                                    </span>
                                </a>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            <div className="feedback-actions-premium">
                {feedback.passed && onNext && (
                    <button className="btn-primary" onClick={onNext}>Next Verse ➔</button>
                )}
                {!feedback.passed && onRetry && (
                    <button className="btn-secondary" onClick={onRetry}>Try Again</button>
                )}
            </div>

            {AuthService.isSuperAdmin() && (
                <div style={{ marginTop: '14px', padding: '10px 12px', borderRadius: '10px', background: 'var(--color-surface-container-low)', fontSize: '0.78rem', color: 'var(--color-on-surface-variant)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div>
                        <strong>Debug ({feedback.analysisEngine || 'unknown'}):</strong>{' '}
                        <code>
                            tajweed-v2: {feedback.debug?.tajweedScore ?? 'N/A'}% | W2V2: {feedback.debug?.wav2vecStatus ?? 'N/A'} | MFCC: {feedback.debug?.mfccScore ?? 'N/A'}% | Final: {feedback.debug?.finalScore ?? feedback.score}%
                        </code>
                    </div>
                    <div>
                        <strong>Timing:</strong>{' '}
                        <code>{feedback.debug?.rawDurationMs ?? '?'}ms &rarr; {feedback.debug?.trimmedDurationMs ?? '?'}ms</code> |{' '}
                        <strong>Max mid-pause:</strong> <code>{feedback.debug?.maxMidPauseMs ?? feedback.debug?.maxPauseMs ?? 0}ms</code>
                    </div>
                    {feedback.debug?.pauseDebug && (
                        <div>
                            <strong>Pause Window:</strong>{' '}
                            <code>
                                peak: {feedback.debug.pauseDebug.peakRms} | floor: {feedback.debug.pauseDebug.pauseFloor} | gap: {feedback.debug.pauseDebug.startMs}&ndash;{feedback.debug.pauseDebug.endMs}ms
                            </code>
                        </div>
                    )}
                    {feedback.debug?.recorderMode && (
                        <div>
                            <strong>Recorder:</strong>{' '}
                            <code>
                                {feedback.debug.recorderMode}
                                {feedback.debug?.capturedMs != null ? ` (${feedback.debug.capturedMs}ms)` : ''}
                            </code>
                        </div>
                    )}
                    <div>
                        <strong>Student Heard (tajweed-v2):</strong> <span dir="rtl">{feedback.debug?.studentHeard || feedback.rawTranscript || '(none)'}</span>
                    </div>
                    {feedback.debug?.wav2vecHeard && (
                        <div>
                            <strong>Wav2Vec2 Cross-Check:</strong> <span dir="rtl">{feedback.debug.wav2vecHeard}</span>
                        </div>
                    )}
                    {feedback.debug?.detectedSwaps?.length > 0 && (
                        <div>
                            <strong>Swaps:</strong>{' '}
                            <code>{feedback.debug.detectedSwaps.map(s => `${s.expected}→${s.actual}`).join(', ')}</code>
                        </div>
                    )}
                    {feedback.debug?.workerError && (
                        <div><strong>Worker note:</strong> <code>{feedback.debug.workerError}</code></div>
                    )}
                </div>
            )}
        </div>
    );
};

const LearningView = ({ section, onComplete, onBack, onOpenTeacherMode }) => {
    const [prayerMode, setPrayerMode] = useState(() => PrayerModeService.getMode());
    const [rak3Option, setRak3Option] = useState(() => PrayerModeService.getRak3Option());
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());
    const [isA11y, setIsA11y] = useState(() => localStorage.getItem('accessibilityMode') === 'true');
    const [activeThemeId, setActiveThemeId] = useState(() => localStorage.getItem('app-theme') || 'emerald');
    const [leafOverlayUrl, setLeafOverlayUrl] = useState(() =>
        getCourtyardLeafUrl(localStorage.getItem('app-theme') || 'emerald')
    );

    useEffect(() => {
        const onThemeChange = (e) => {
            const nextId = e?.detail?.themeId || localStorage.getItem('app-theme') || 'emerald';
            setActiveThemeId(nextId);
            setLeafOverlayUrl(getCourtyardLeafUrl(nextId));
        };
        window.addEventListener('app-theme-change', onThemeChange);
        return () => window.removeEventListener('app-theme-change', onThemeChange);
    }, []);

    useEffect(() => {
        document.documentElement.classList.toggle('accessible-mode', isA11y);
        localStorage.setItem('accessibilityMode', String(isA11y));
    }, [isA11y]);

    useEffect(() => {
        const modeHandler = () => {
            setPrayerMode(PrayerModeService.getMode());
            setRak3Option(PrayerModeService.getRak3Option());
        };
        const voiceHandler = (e) => {
            if (e.detail && e.detail.voice) {
                setStudentVoice(e.detail.voice);
            } else {
                setStudentVoice(VoiceTransformationService.getStudentVoice());
            }
        };

        window.addEventListener('prayer-mode-change', modeHandler);
        window.addEventListener('reciter-voice-change', voiceHandler);
        return () => {
            window.removeEventListener('prayer-mode-change', modeHandler);
            window.removeEventListener('reciter-voice-change', voiceHandler);
        };
    }, []);

    const phrases = PrayerModeService.getPhrasesForSection(section, prayerMode, rak3Option);
    const [unlockedIndex, setUnlockedIndex] = useState(0);
    const [listenCounts, setListenCounts] = useState({});
    const [audioStatusMap, setAudioStatusMap] = useState({});
    const [latestFeedback, setLatestFeedback] = useState(null);
    const [isSectionFinished, setIsSectionFinished] = useState(false);
    const [hasAwardedModule, setHasAwardedModule] = useState(false);

    useEffect(() => {
        setLatestFeedback(null);
    }, [unlockedIndex]);

    useEffect(() => {
        if (unlockedIndex >= phrases.length && phrases.length > 0) {
            setUnlockedIndex(0);
        }
    }, [phrases.length, unlockedIndex]);

    if (!phrases || phrases.length === 0) {
        return (
            <div className="learning-module-layout">
                <div className="module-container centered-layout">
                    <h2>{section?.title || 'Section'}</h2>
                    <p>No learning phrases available for this section in the selected mode.</p>
                    <button
                        className="btn-primary"
                        onClick={() => PrayerModeService.setMode(PRAYER_MODES.FULL)}
                        style={{ marginTop: '16px' }}
                    >
                        Switch to Full Mode
                    </button>
                </div>
            </div>
        );
    }

    const currentPhrase = phrases[unlockedIndex] || phrases[0];
    const isThreeTimesDhikr = Boolean(
        currentPhrase &&
        (['ruku_simple_1', 'sujood_simple_1', 'tasbihat_3x'].includes(currentPhrase.id) ||
            /×٣|3 times/i.test(`${currentPhrase.arabic || ''} ${currentPhrase.transliteration || ''}`))
    );
    const progressPercent = Math.round(((unlockedIndex + (isSectionFinished ? 1 : 0)) / phrases.length) * 100);

    useEffect(() => {
        if (!currentPhrase?.needsWav2VecCrossCheck) {
            AudioAnalysisService.unloadWav2Vec2Worker();
        }
    }, [currentPhrase?.id, currentPhrase?.needsWav2VecCrossCheck]);

    useEffect(() => {
        return () => {
            AudioAnalysisService.unloadWav2Vec2Worker();
        };
    }, []);

    const handleAudioEnd = (id) => {
        setListenCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    };

    const handleRecordingAnalysis = (feedbackResult) => {
        setLatestFeedback(feedbackResult);
        if (feedbackResult.passed) {
            // Award Hasanat for mastering phrase
            ProgressionManager.addHasanat(25, 'learn_phrase');
            ProgressService.markPhraseComplete(section.id, currentPhrase.id);
        }
    };

    const handleNext = () => {
        if (unlockedIndex < phrases.length - 1) {
            setUnlockedIndex(unlockedIndex + 1);
        } else {
            setIsSectionFinished(true);
            if (!hasAwardedModule) {
                setHasAwardedModule(true);
                ProgressionManager.addHasanat(50, 'learn_module_complete');
                ProgressService.markActivityComplete(section.id, 'learn');
                if (onComplete) onComplete('learn');
            }
        }
    };

    const handleRestart = () => {
        setUnlockedIndex(0);
        setIsSectionFinished(false);
        setLatestFeedback(null);
    };

    const getListenCount = (id) => listenCounts[id] || 0;
    const isAudioMissing = audioStatusMap[currentPhrase.id] === 'missing';
    const canRecord = (id) => getListenCount(id) >= 3 || audioStatusMap[id] === 'missing';
    const remainingListens = Math.max(0, 3 - getListenCount(currentPhrase.id));
    const hasPassedCurrent = Boolean(latestFeedback?.passed);
    const isSuperAdmin = AuthService.isSuperAdmin();

    return (
        <div
            className="learning-module-layout focus-lesson-layout"
            data-theme={activeThemeId}
        >
            {/* Fixed non-interactive courtyard backdrop (z-index: 0) */}
            <div className="courtyard-backdrop" aria-hidden="true">
                {leafOverlayUrl && <div className="courtyard-sunbeam" />}
                {leafOverlayUrl && (
                    <img
                        src={leafOverlayUrl}
                        alt=""
                        className="courtyard-leaf-img"
                        decoding="async"
                    />
                )}
            </div>

            {/* Slim 48px Focus Lesson Header — permanently transparent in normal flow */}
            <header className="lesson-focus-header">
                <button
                    type="button"
                    className="lesson-header-btn"
                    onClick={onBack}
                    aria-label="Back to section activities"
                    title="Back"
                >
                    <span className="material-symbols-outlined">arrow_back</span>
                </button>

                <div className="lesson-header-center">
                    <span className="lesson-header-title">
                        {section.title} · {unlockedIndex + 1}/{phrases.length}
                    </span>
                    <div className="lesson-header-progress" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
                        <div
                            className="lesson-header-progress-fill"
                            style={{ width: `${Math.max(8, progressPercent)}%` }}
                        />
                    </div>
                </div>

                <div className="lesson-header-actions">
                    <button
                        type="button"
                        className={`lesson-header-btn lesson-a11y-btn ${isA11y ? 'lesson-a11y-btn--on' : ''}`}
                        onClick={() => setIsA11y(v => !v)}
                        aria-pressed={isA11y}
                        aria-label="Toggle large-text accessibility mode"
                        title={isA11y ? 'Accessibility mode on' : 'Turn on large-text mode'}
                    >
                        Aa
                    </button>
                    <ThemeSwitcher inHeader />
                </div>
            </header>

            <div className="module-container focus-lesson-container">
                {section?.id === 'tasbihat' && (
                    <div className="rak3-option-selector focus-rak3-strip">
                        <span className="rak3-label">Rak'ah 3 &amp; 4:</span>
                        <div className="rak3-pills-row">
                            <button
                                type="button"
                                className={`rak3-pill-btn ${rak3Option === RAK3_OPTIONS.FATIHA ? 'active' : ''}`}
                                onClick={() => PrayerModeService.setRak3Option(RAK3_OPTIONS.FATIHA)}
                            >
                                Al-Fatiha (1x)
                            </button>
                            <button
                                type="button"
                                className={`rak3-pill-btn ${rak3Option === RAK3_OPTIONS.TASBIHAT_1X ? 'active' : ''}`}
                                onClick={() => PrayerModeService.setRak3Option(RAK3_OPTIONS.TASBIHAT_1X)}
                            >
                                Tasbeehat (1x)
                            </button>
                            <button
                                type="button"
                                className={`rak3-pill-btn ${rak3Option === RAK3_OPTIONS.TASBIHAT_3X ? 'active' : ''}`}
                                onClick={() => PrayerModeService.setRak3Option(RAK3_OPTIONS.TASBIHAT_3X)}
                            >
                                Tasbeehat (3x)
                            </button>
                        </div>
                    </div>
                )}

                {isSectionFinished ? (
                    <div className="focus-complete-card">
                        <div style={{ fontSize: '3.5rem', marginBottom: '12px' }}>👑</div>
                        <h2 style={{ fontFamily: 'var(--font-headline)', fontSize: '1.75rem', color: 'var(--color-primary)', marginBottom: '10px' }}>
                            Masha'Allah! Lesson Complete
                        </h2>
                        <p style={{ color: 'var(--color-on-surface-variant)', fontSize: '1rem', maxWidth: '420px', margin: '0 auto 20px' }}>
                            You completed all {phrases.length} steps in <strong>{section.title}</strong>.
                        </p>
                        <div className="focus-reward-pill">+50 Hasanat 💚</div>
                        <div>
                            <button type="button" className="btn-primary" onClick={handleRestart}>
                                Practice Again
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="focus-lesson-stage">
                        {/* Open Canvas: Verse + Practice Dock */}
                        <div className={`focus-lesson-card ${isAudioMissing ? 'focus-lesson-card--audio-missing' : ''}`}>
                            <div className="phrase-text-block centered-text-block focus-verse-block">
                                <div className="arabic-text-display arabic-script centered-arabic">
                                    {currentPhrase.arabic}
                                </div>
                                <p className="transliteration-display font-headline">
                                    {splitTranslitShaddah(currentPhrase.transliteration).map((part, i) =>
                                        part.isShaddah ? (
                                            <span key={i} className="shaddah-highlight" title="Shaddah (ّ) — hold/stress twice as long">
                                                {part.text}
                                            </span>
                                        ) : (
                                            <React.Fragment key={i}>{part.text}</React.Fragment>
                                        )
                                    )}
                                </p>
                                <div className="divider-line centered-divider"></div>
                                <p className="translation-display">&ldquo;{currentPhrase.translation}&rdquo;</p>
                            </div>

                            {/* Unified Compact Practice Dock */}
                            <div className="practice-dock">
                                <AudioPlayer
                                    src={currentPhrase.audio}
                                    phraseId={currentPhrase.id}
                                    onEnded={() => handleAudioEnd(currentPhrase.id)}
                                    onAvailabilityChange={(status) => {
                                        const pid = currentPhrase.id;
                                        setAudioStatusMap(prev => (prev[pid] === status ? prev : { ...prev, [pid]: status }));
                                    }}
                                />

                                <div className="practice-dock-record">
                                    {isAudioMissing && (
                                        <p className="dhikr-once-note focus-audio-soon-note" role="status">
                                            Teacher audio coming soon — you can still practice or continue!
                                        </p>
                                    )}
                                    {isThreeTimesDhikr && (
                                        <p className="dhikr-once-note" role="note">
                                            Recite once clearly here — say it 3 times in prayer.
                                        </p>
                                    )}
                                    {canRecord(currentPhrase.id) ? (
                                        <Recorder
                                            phrase={currentPhrase}
                                            onAnalysisComplete={handleRecordingAnalysis}
                                        />
                                    ) : (
                                        <div className="locked-record-pill" role="status">
                                            <span className="material-symbols-outlined locked-icon" aria-hidden="true">lock</span>
                                            <span>
                                                {remainingListens === 3
                                                    ? 'Listen 3 times to unlock'
                                                    : `Listen ${remainingListens} more ${remainingListens === 1 ? 'time' : 'times'} to unlock`}
                                            </span>
                                        </div>
                                    )}
                                    {!hasPassedCurrent && isAudioMissing && (
                                        <button
                                            type="button"
                                            className="focus-skip-link"
                                            onClick={handleNext}
                                        >
                                            {unlockedIndex === phrases.length - 1 ? 'Finish module →' : 'Skip for now →'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {latestFeedback && (
                            <div className="feedback-integration-area">
                                <FeedbackCard
                                    feedback={latestFeedback}
                                    phraseId={currentPhrase.id}
                                    onNext={handleNext}
                                    onRetry={() => setLatestFeedback(null)}
                                />
                            </div>
                        )}

                        {/* Show compact Next Verse pill after passing */}
                        {hasPassedCurrent && (
                            <div className="focus-pass-action">
                                <button
                                    type="button"
                                    className="complete-btn complete-btn--primary"
                                    onClick={handleNext}
                                >
                                    {unlockedIndex === phrases.length - 1 ? 'Finish Module' : 'Next Verse →'}
                                </button>
                            </div>
                        )}

                        {/* Bottom-pinned dock: Break down the verse + arrows + Superadmin link */}
                        <div className="focus-bottom-dock">
                            <VerseBreakdownPanel phrase={currentPhrase} studentVoice={studentVoice} />

                            <div className="dot-indicators-row">
                                <button
                                    type="button"
                                    className="mobile-step-btn"
                                    onClick={() => setUnlockedIndex(Math.max(0, unlockedIndex - 1))}
                                    disabled={unlockedIndex === 0}
                                    aria-label="Previous step"
                                >
                                    <span className="material-symbols-outlined">chevron_left</span>
                                </button>
                                <div className="dot-indicators">
                                    {phrases.map((_, i) => (
                                        <div key={i} className={`dot ${i === unlockedIndex ? 'active' : ''}`}></div>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    className="mobile-step-btn"
                                    onClick={handleNext}
                                    disabled={unlockedIndex === phrases.length - 1}
                                    aria-label="Next step"
                                >
                                    <span className="material-symbols-outlined">chevron_right</span>
                                </button>
                            </div>

                            {isSuperAdmin && (
                                <details className="superadmin-lesson-strip">
                                    <summary className="superadmin-strip-summary">
                                        <span className="material-symbols-outlined" aria-hidden="true">admin_panel_settings</span>
                                        <span>Superadmin tools</span>
                                    </summary>
                                    <div className="superadmin-strip-body">
                                        <div className="superadmin-voice-row">
                                            <span className="superadmin-label">Preview Voice:</span>
                                            <div className="mode-pills-row">
                                                <button
                                                    type="button"
                                                    className={`mode-pill-btn ${studentVoice === VOICE_TYPES.BROTHER ? 'active' : ''}`}
                                                    onClick={() => VoiceTransformationService.setStudentVoice(VOICE_TYPES.BROTHER)}
                                                >
                                                    Brother
                                                </button>
                                                <button
                                                    type="button"
                                                    className={`mode-pill-btn ${studentVoice === VOICE_TYPES.SISTER ? 'active' : ''}`}
                                                    onClick={() => VoiceTransformationService.setStudentVoice(VOICE_TYPES.SISTER)}
                                                >
                                                    Sister
                                                </button>
                                            </div>
                                        </div>
                                        {onOpenTeacherMode && (
                                            <button
                                                type="button"
                                                className="superadmin-recorder-btn"
                                                onClick={onOpenTeacherMode}
                                            >
                                                <span className="material-symbols-outlined" aria-hidden="true">mic</span>
                                                <span>Open Teacher Reference Recorder</span>
                                            </button>
                                        )}
                                    </div>
                                </details>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LearningView;
