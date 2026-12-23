import React, { useState, useEffect } from 'react';
import AudioPlayer from '../AudioPlayer/AudioPlayer';
import Recorder from '../Recorder/Recorder';
import { AudioManager } from '../../services/AudioManager';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService, { PRAYER_MODES, RAK3_OPTIONS } from '../../services/PrayerModeService';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import AuthService from '../../services/AuthService';
import { AudioAnalysisService } from '../../services/AudioAnalysisService';
import { getPhraseWords, splitTranslitShaddah } from '../../utils/phraseBreakdown';
import './LearningView.css';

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

                            <div className="audio-action-panel" style={{ marginTop: '12px' }}>
                                <div className="listen-control-group">
                                    <p className="control-label">
                                        Listen ({listenCounts[currentItem.id] || 0}x)
                                    </p>
                                    <AudioPlayer
                                        src={currentItem.audio}
                                        phraseId={currentItem.id}
                                        onEnded={() => handlePieceAudioEnd(currentItem.id)}
                                    />
                                </div>

                                <div className="record-control-group">
                                    <p className="control-label">Record &amp; Feedback</p>
                                    <Recorder
                                        phrase={currentItem}
                                        onAnalysisComplete={(res) => setItemFeedback(res)}
                                    />
                                </div>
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
                    <div className="teacher-expl-player" style={{ marginBottom: '12px' }}>
                        <div className="teacher-expl-label">
                            <span className="material-symbols-outlined">headphones</span>
                            <span>Listen to Teacher&apos;s Explanation</span>
                        </div>
                        <audio controls playsInline preload="auto" src={explanationUrl} className="teacher-expl-audio" style={{ width: '100%' }} />
                    </div>
                )}
                {feedback.details.map((item, idx) => (
                    <div key={idx} className="improvement-item">
                        <div className="icon-box">
                            <span className="material-symbols-outlined">
                                {item.video_link && !item.video_link.isOptionalOnlineBonus
                                    ? 'ondemand_video'
                                    : item.type.toLowerCase().includes('sun') || item.type.toLowerCase().includes('wasl')
                                    ? 'record_voice_over'
                                    : 'school'}
                            </span>
                        </div>
                        <div className="improvement-text-content">
                            <h5>{item.type}</h5>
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

const LearningView = ({ section, onComplete }) => {
    const [prayerMode, setPrayerMode] = useState(() => PrayerModeService.getMode());
    const [rak3Option, setRak3Option] = useState(() => PrayerModeService.getRak3Option());
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());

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
    const canRecord = (id) => getListenCount(id) >= 3;

    return (
        <div className="learning-module-layout">
            <div className="module-container centered-layout">

                {/* Header Section — Centered with dynamic section description */}
                <div className="module-header centered-header">
                    <span className="module-badge">Learning Module 0{unlockedIndex + 1}</span>
                    <h1 className="font-headline">{section.title}</h1>
                    <p className="module-description">
                        {section.description || "Master the correct pronunciation, Tajweed rules, and inner meanings with interactive AI recitation feedback."}
                    </p>

                    {/* Mode Switcher Banner */}
                    <div className="learning-mode-banner">
                        <div className="learning-mode-selector">
                            <span className="mode-selector-label">Curriculum Mode:</span>
                            <div className="mode-pills-row">
                                <button
                                    type="button"
                                    className={`mode-pill-btn ${prayerMode === PRAYER_MODES.SIMPLE ? 'active' : ''}`}
                                    onClick={() => PrayerModeService.setMode(PRAYER_MODES.SIMPLE)}
                                    title="Minimal Wajib-only prayer path"
                                >
                                    <span className="material-symbols-outlined mode-icon">bolt</span>
                                    <span>Simple (Wajib Only)</span>
                                </button>
                                <button
                                    type="button"
                                    className={`mode-pill-btn ${prayerMode === PRAYER_MODES.FULL ? 'active' : ''}`}
                                    onClick={() => PrayerModeService.setMode(PRAYER_MODES.FULL)}
                                    title="Complete prayer recitation with recommended acts"
                                >
                                    <span className="material-symbols-outlined mode-icon">auto_awesome</span>
                                    <span>Full (Recommended)</span>
                                </button>
                            </div>
                        </div>

                        {/* Reciter Voice Selector */}
                        <div className="learning-mode-selector">
                            <span className="mode-selector-label">Reciter Voice:</span>
                            <div className="mode-pills-row">
                                <button
                                    type="button"
                                    className={`mode-pill-btn ${studentVoice === VOICE_TYPES.BROTHER ? 'active' : ''}`}
                                    onClick={() => VoiceTransformationService.setStudentVoice(VOICE_TYPES.BROTHER)}
                                    title="Brother's voice (Male Reciter)"
                                >
                                    <span>🧔 Brother's Voice</span>
                                </button>
                                <button
                                    type="button"
                                    className={`mode-pill-btn ${studentVoice === VOICE_TYPES.SISTER ? 'active' : ''}`}
                                    onClick={() => VoiceTransformationService.setStudentVoice(VOICE_TYPES.SISTER)}
                                    title="Sister's voice (Female Reciter)"
                                >
                                    <span>🧕 Sister's Voice</span>
                                </button>
                            </div>
                        </div>

                        {section?.id === 'tasbihat' && (
                            <div className="rak3-option-selector">
                                <span className="rak3-label">Rak'ah 3 & 4 Choice:</span>
                                <div className="rak3-pills-row">
                                    <button
                                        type="button"
                                        className={`rak3-pill-btn ${rak3Option === RAK3_OPTIONS.FATIHA ? 'active' : ''}`}
                                        onClick={() => PrayerModeService.setRak3Option(RAK3_OPTIONS.FATIHA)}
                                    >
                                        Surat Al-Fatiha (1x)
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
                                        Tasbeehat (3x) ⭐
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {isSectionFinished ? (
                    <div className="carousel-card centered-card" style={{ padding: '48px 32px', textAlign: 'center' }}>
                        <div style={{ fontSize: '4rem', marginBottom: '16px' }}>👑</div>
                        <h2 style={{ fontFamily: 'var(--font-headline)', fontSize: '2rem', color: 'var(--color-primary)', marginBottom: '12px' }}>
                            Masha'Allah! Module Completed
                        </h2>
                        <p style={{ color: 'var(--color-on-surface-variant)', fontSize: '1.1rem', maxWidth: '480px', margin: '0 auto 24px' }}>
                            You have completed all {phrases.length} recitation steps in <strong>{section.title}</strong>!
                        </p>
                        <div style={{
                            display: 'inline-block',
                            background: 'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                            color: 'var(--color-primary)',
                            padding: '10px 24px',
                            borderRadius: '999px',
                            fontFamily: 'var(--font-headline)',
                            fontWeight: 800,
                            fontSize: '1.25rem',
                            marginBottom: '24px'
                        }}>
                            +50 Hasanat 💚
                        </div>
                        <div>
                            <button className="btn-primary" onClick={handleRestart} style={{
                                background: 'var(--color-primary)',
                                color: '#ffffff',
                                border: 'none',
                                padding: '14px 32px',
                                borderRadius: '999px',
                                cursor: 'pointer',
                                fontWeight: 700,
                                fontSize: '1rem'
                            }}>
                                Practice Again
                            </button>
                        </div>
                    </div>
                ) : (
                    /* Learning Bento Grid */
                    <div className="module-grid">
                        <div className="main-carousel-column">
                            <div className="carousel-card centered-card">

                                {/* Integrated Compact Progress */}
                                <div className="compact-integrated-progress">
                                    <div className="progress-label-row">
                                        <span className="compact-step-tag">STEP {unlockedIndex + 1} OF {phrases.length}</span>
                                        <span className="compact-percent-tag">{progressPercent}% Mastered</span>
                                    </div>
                                    <div className="compact-progress-bar-bg">
                                        <div
                                            className="compact-progress-bar-fill"
                                            style={{ width: `${Math.max(5, progressPercent)}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Navigation Arrows */}
                                <div className="carousel-nav left">
                                    <button onClick={() => setUnlockedIndex(Math.max(0, unlockedIndex - 1))} disabled={unlockedIndex === 0}>
                                        <span className="material-symbols-outlined">chevron_left</span>
                                    </button>
                                </div>
                                <div className="carousel-nav right">
                                    <button onClick={handleNext} disabled={unlockedIndex === phrases.length - 1}>
                                        <span className="material-symbols-outlined">chevron_right</span>
                                    </button>
                                </div>

                                <div className="carousel-content centered-content practice-vertical-layout">
                                    {/* Centered Text Block */}
                                    <div className="phrase-text-block centered-text-block">
                                        <div className="phrase-meta-row">
                                            <h3 className="step-label">Step {unlockedIndex + 1}: {section.title}</h3>
                                            <div className="phrase-fiqh-badge-wrap">
                                                {currentPhrase.category === 'mustahab' ? (
                                                    <span className="phrase-fiqh-badge badge-mustahab" title="Mustaḥabb: Sunnah of the Prophet (s) & Ahlulbayt (a.s.) — Recommended for extra reward">
                                                        <span className="material-symbols-outlined badge-icon">stars</span>
                                                        <span>Mustaḥabb (Recommended)</span>
                                                    </span>
                                                ) : (
                                                    <span className="phrase-fiqh-badge badge-wajib" title="Wājib: Obligatory according to Shia Ithna Ashari fiqh">
                                                        <span className="material-symbols-outlined badge-icon">verified</span>
                                                        <span>Wājib (Obligatory)</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>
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
                                        <p className="translation-display">"{currentPhrase.translation}"</p>
                                    </div>

                                    {/* Sleek Unified Audio/Record Control Panel */}
                                    <div className="audio-action-panel">
                                        <div className="listen-control-group">
                                            <p className="control-label">Listen ({getListenCount(currentPhrase.id)}/3)</p>
                                            <AudioPlayer
                                                src={currentPhrase.audio}
                                                phraseId={currentPhrase.id}
                                                onEnded={() => handleAudioEnd(currentPhrase.id)}
                                            />
                                        </div>

                                        <div className="record-control-group">
                                            <p className="control-label">Record</p>
                                            {isThreeTimesDhikr && (
                                                <div
                                                    style={{
                                                        marginBottom: '8px',
                                                        padding: '8px 10px',
                                                        borderRadius: '10px',
                                                        background: 'color-mix(in srgb, var(--color-secondary) 10%, #fff)',
                                                        border: '1px solid color-mix(in srgb, var(--color-secondary) 28%, transparent)',
                                                        fontSize: '0.8rem',
                                                        lineHeight: '1.4',
                                                        color: 'var(--color-on-surface)',
                                                    }}
                                                    role="note"
                                                >
                                                    Recite once clearly here so we can check your Arabic — remember to say it 3 times in prayer!
                                                </div>
                                            )}
                                            {canRecord(currentPhrase.id) ? (
                                                <Recorder
                                                    phrase={currentPhrase}
                                                    onAnalysisComplete={handleRecordingAnalysis}
                                                />
                                            ) : (
                                                <div className="locked-badge">🔒 Listen {Math.max(0, 3 - getListenCount(currentPhrase.id))} more times</div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Grouped Phrases & Word-by-Word Breakdown */}
                                    <VerseBreakdownPanel phrase={currentPhrase} studentVoice={studentVoice} />
                                </div>

                                {latestFeedback && (
                                    <div className="feedback-integration-area" style={{ marginTop: '32px' }}>
                                        <FeedbackCard
                                            feedback={latestFeedback}
                                            phraseId={currentPhrase.id}
                                            onNext={handleNext}
                                            onRetry={() => setLatestFeedback(null)}
                                        />
                                    </div>
                                )}

                                {/* Dot Indicators */}
                                <div className="dot-indicators">
                                    {phrases.map((_, i) => (
                                        <div key={i} className={`dot ${i === unlockedIndex ? 'active' : ''}`}></div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Footer Action */}
                {!isSectionFinished && (
                    <div className="module-footer centered-footer">
                        <button
                            className="save-btn"
                            onClick={() => {
                                ProgressService.markPhraseComplete(section.id, currentPhrase.id);
                                window.dispatchEvent(new CustomEvent('toast-notification', {
                                    detail: { message: "Progress saved for this verse! 💾", type: 'info' }
                                }));
                            }}
                        >
                            Save for later
                        </button>
                        <button className="complete-btn" onClick={handleNext}>
                            {unlockedIndex === phrases.length - 1 ? 'Finish Module' : 'Complete & Next Step'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LearningView;
