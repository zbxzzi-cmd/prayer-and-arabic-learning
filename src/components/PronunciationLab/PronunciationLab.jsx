import React, { useState, useEffect, useRef } from 'react';
import phrasesData from '../../data/phrases.json';
import AudioPlayer from '../AudioPlayer/AudioPlayer';
import Recorder from '../Recorder/Recorder';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import { AudioManager } from '../../services/AudioManager';
import { AudioAnalysisService } from '../../services/AudioAnalysisService';
import VoiceTransformationService from '../../services/VoiceTransformationService';
import AuthService from '../../services/AuthService';
import { splitTranslitShaddah } from '../../utils/phraseBreakdown';
import './PronunciationLab.css';

const KEY_AUDIO_LABELS = {
    translit_key_H: 'H (ح)',
    translit_key_h: 'h (هـ)',
    translit_key_3: '3 (ع)',
};

const PronunciationLab = () => {
    const [selectedSectionId, setSelectedSectionId] = useState(phrasesData.sections[0]?.id || 'takbir');
    const [selectedPhraseId, setSelectedPhraseId] = useState(phrasesData.sections[0]?.phrases[0]?.id || 'takbir_1');
    const [analysisResult, setAnalysisResult] = useState(null);

    // Teacher _expl audio state
    const [explAudioUrl, setExplAudioUrl] = useState(null);
    // Pronunciation key audio availability & playback
    const [keyAudioUrls, setKeyAudioUrls] = useState({});
    const [playingKeyId, setPlayingKeyId] = useState(null);
    const keyAudioRef = useRef(new Audio());

    // Subtle AI model download progress state
    const [modelStatus, setModelStatus] = useState('idle'); // 'idle' | 'downloading' | 'ready' | 'fallback'
    const [modelProgress, setModelProgress] = useState({ progress: 0, file: '' });

    // Superadmin calibration view state
    const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());

    const activeSection = phrasesData.sections.find(s => s.id === selectedSectionId) || phrasesData.sections[0];
    const phrases = activeSection?.phrases || [];
    const activePhrase = phrases.find(p => p.id === selectedPhraseId) || phrases[0];

    // Lazy warmup & model progress listener
    useEffect(() => {
        let mounted = true;
        const onProgress = (e) => {
            if (!mounted) return;
            const detail = e.detail || {};
            if (detail.status === 'ready' || detail.status === 'done') {
                setModelStatus('ready');
            } else {
                setModelStatus('downloading');
                setModelProgress({
                    progress: typeof detail.progress === 'number' ? detail.progress : 0,
                    file: detail.file || '',
                });
            }
        };

        const onAuthChange = () => {
            if (mounted) setIsSuperAdmin(AuthService.isSuperAdmin());
        };

        window.addEventListener('asr-model-progress', onProgress);
        window.addEventListener('auth-state-change', onAuthChange);

        AudioAnalysisService.warmupModel()
            .then((ok) => {
                if (mounted) setModelStatus(ok ? 'ready' : 'fallback');
            })
            .catch(() => {
                if (mounted) setModelStatus('fallback');
            });

        return () => {
            mounted = false;
            window.removeEventListener('asr-model-progress', onProgress);
            window.removeEventListener('auth-state-change', onAuthChange);
            keyAudioRef.current.pause();
        };
    }, []);

    // Load Teacher _expl audio when activePhrase changes
    useEffect(() => {
        let revoked = false;
        let currentUrl = null;

        const loadExplanation = async () => {
            setExplAudioUrl(null);
            if (!activePhrase?.id) return;
            try {
                const exists = await AudioManager.hasExplanation(activePhrase.id);
                if (!exists || revoked) return;
                const blob = await AudioManager.getExplanation(activePhrase.id);
                if (!blob || revoked) return;
                currentUrl = URL.createObjectURL(blob);
                setExplAudioUrl(currentUrl);
            } catch {
                // Ignore if no custom explanation
            }
        };

        loadExplanation();

        return () => {
            revoked = true;
            if (currentUrl) URL.revokeObjectURL(currentUrl);
        };
    }, [activePhrase?.id]);

    // Check availability of Pronunciation Key audio clips (H, h, 3) when feedback contains keyAudioIds
    useEffect(() => {
        let cancelled = false;
        const keyIds = new Set();
        (analysisResult?.details || []).forEach((item) => {
            (item.keyAudioIds || []).forEach((id) => keyIds.add(id));
        });

        if (keyIds.size === 0) {
            setKeyAudioUrls({});
            return;
        }

        const loadKeys = async () => {
            const voice = VoiceTransformationService.getStudentVoice();
            const map = {};
            for (const id of keyIds) {
                try {
                    const details = await AudioManager.getRecordingDetails(id, voice);
                    if (details?.exists && details?.url) {
                        map[id] = details.url;
                    }
                } catch {
                    // Ignore missing key audio
                }
            }
            if (!cancelled) setKeyAudioUrls(map);
        };

        loadKeys();
        return () => {
            cancelled = true;
        };
    }, [analysisResult]);

    const handlePlayKeyAudio = (keyId) => {
        const url = keyAudioUrls[keyId];
        if (!url) return;

        if (playingKeyId === keyId) {
            keyAudioRef.current.pause();
            setPlayingKeyId(null);
            return;
        }

        keyAudioRef.current.src = url;
        keyAudioRef.current.onended = () => setPlayingKeyId(null);
        setPlayingKeyId(keyId);
        keyAudioRef.current.play().catch(() => setPlayingKeyId(null));
    };

    const handleSectionChange = (sectionId) => {
        setSelectedSectionId(sectionId);
        const section = phrasesData.sections.find(s => s.id === sectionId);
        if (section && section.phrases.length > 0) {
            setSelectedPhraseId(section.phrases[0].id);
        }
        setAnalysisResult(null);
    };

    const handleAnalysisComplete = (result) => {
        setAnalysisResult(result);
        if (result.passed) {
            ProgressionManager.addHasanat(25, 'pronunciation_lab_pass');
            ProgressService.markPhraseComplete(activeSection.id, activePhrase.id);
        }
    };

    return (
        <div className="pronunciation-lab">
            {/* Header Section */}
            <section className="lab-header">
                <div className="header-title-row">
                    <span className="material-symbols-outlined text-secondary text-4xl">graphic_eq</span>
                    <h1 className="font-headline">Pronunciation Lab</h1>
                </div>
                <p className="subtitle">
                    Select any phrase to perfect your recitation with Arabic phoneme AI detection, acoustic matching, and Tajweed feedback.
                </p>

                {/* Subtle AI Model Download Progress Bar / Ready Pill */}
                {modelStatus === 'downloading' && (
                    <div className="model-progress-pill" role="status" aria-live="polite">
                        <div className="model-progress-row">
                            <span className="material-symbols-outlined">downloading</span>
                            <span>
                                Preparing Arabic Phoneme AI ({modelProgress.progress || 0}%)
                                {modelProgress.file ? ` — ${modelProgress.file.split('/').pop()}` : ''}
                            </span>
                        </div>
                        <div className="model-progress-track">
                            <div
                                className="model-progress-fill"
                                style={{ width: `${Math.min(100, Math.max(5, modelProgress.progress || 0))}%` }}
                            />
                        </div>
                    </div>
                )}
                {modelStatus === 'ready' && (
                    <div className="model-status-chip ready">
                        <span className="material-symbols-outlined fill-icon">verified</span>
                        <span>Arabic Phoneme AI Ready (Cached Offline)</span>
                    </div>
                )}
                {modelStatus === 'fallback' && (
                    <div className="model-status-chip fallback">
                        <span className="material-symbols-outlined">speed</span>
                        <span>Acoustic MFCC + Speech Mode Active</span>
                    </div>
                )}

                {/* Section & Phrase Selectors */}
                <div className="lab-selectors-row">
                    <div className="selector-group">
                        <label>Section</label>
                        <select
                            className="lab-dropdown"
                            value={selectedSectionId}
                            onChange={(e) => handleSectionChange(e.target.value)}
                        >
                            {phrasesData.sections.map(s => (
                                <option key={s.id} value={s.id}>{s.title}</option>
                            ))}
                        </select>
                    </div>

                    <div className="selector-group">
                        <label>Verse / Phrase</label>
                        <select
                            className="lab-dropdown"
                            value={selectedPhraseId}
                            onChange={(e) => {
                                setSelectedPhraseId(e.target.value);
                                setAnalysisResult(null);
                            }}
                        >
                            {phrases.map((p, i) => (
                                <option key={p.id} value={p.id}>
                                    {i + 1}. {p.transliteration} ({p.translation.substring(0, 28)}...)
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </section>

            {/* Grid Layout */}
            <div className="lab-grid">
                {/* Left Column: Master & Record */}
                <div className="left-column">
                    {/* Master Audio Section */}
                    <div className="master-audio-card card-shadow">
                        <div className="card-header">
                            <h3 className="font-headline">
                                <span className="material-symbols-outlined">verified</span> Reference Audio
                            </h3>
                            <span className="section-tag">{activeSection.title}</span>
                        </div>
                        <div className="master-player-inner">
                            <div className="player-top">
                                <div className="arabic-text arabic-script">
                                    {activePhrase?.arabic}
                                </div>
                                <p className="transliteration-lab font-headline">
                                    {splitTranslitShaddah(activePhrase?.transliteration).map((part, i) =>
                                        part.isShaddah ? (
                                            <span key={i} className="shaddah-highlight" title="Shaddah (ّ) — hold/stress twice as long">
                                                {part.text}
                                            </span>
                                        ) : (
                                            <React.Fragment key={i}>{part.text}</React.Fragment>
                                        )
                                    )}
                                </p>
                                <p className="translation-lab">
                                    "{activePhrase?.translation}"
                                </p>
                            </div>
                            <div className="player-audio-widget">
                                <AudioPlayer
                                    src={activePhrase?.audio}
                                    phraseId={activePhrase?.id}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Record Yourself Section */}
                    <div className="record-section card-border">
                        <div className="record-header">
                            <h3 className="font-headline">Record Your Recitation</h3>
                            <p>Recite the phrase clearly into your microphone to receive instant phoneme &amp; Tajweed feedback.</p>
                        </div>

                        <div className="record-widget-wrap">
                            {activePhrase && (
                                <Recorder
                                    phrase={activePhrase}
                                    onAnalysisComplete={handleAnalysisComplete}
                                />
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column: AI Feedback */}
                <div className="right-column">
                    {analysisResult ? (
                        <div className="ai-feedback-card">
                            <div className="bg-glow"></div>
                            <div className="feedback-header">
                                <div>
                                    <h3 className="font-headline">{analysisResult.passed ? "Masha'Allah!" : "AI Evaluation"}</h3>
                                    <p className="last-attempt-label">{analysisResult.passed ? "Passed (≥ 80%)" : "Needs Practice (< 80%)"}</p>
                                </div>
                                <div className="feedback-halo">
                                    <svg viewBox="0 0 80 80">
                                        <circle className="halo-bg" cx="40" cy="40" r="34" />
                                        <circle
                                            className="halo-progress"
                                            cx="40"
                                            cy="40"
                                            r="34"
                                            style={{ strokeDashoffset: 213.6 - (213.6 * (analysisResult.score / 100)) }}
                                        />
                                    </svg>
                                    <span className="halo-text">{analysisResult.score}%</span>
                                </div>
                            </div>

                            <div className="feedback-content">
                                {/* Score Breakdown */}
                                <div className="breakdown-grid">
                                    <div className="breakdown-item">
                                        <span className="breakdown-label">Duration</span>
                                        <span className="breakdown-val">{analysisResult.durationScore ?? analysisResult.score}%</span>
                                    </div>
                                    <div className="breakdown-item">
                                        <span className="breakdown-label">
                                            {analysisResult.phonemeScore !== null && analysisResult.phonemeScore !== undefined ? 'Phonemes' : 'Rhythm'}
                                        </span>
                                        <span className="breakdown-val">
                                            {analysisResult.phonemeScore ?? analysisResult.rhythmScore ?? analysisResult.score}%
                                        </span>
                                    </div>
                                    <div className="breakdown-item">
                                        <span className="breakdown-label">Acoustic</span>
                                        <span className="breakdown-val">{analysisResult.mfccScore ?? analysisResult.clarityScore ?? analysisResult.score}%</span>
                                    </div>
                                </div>

                                <div className="improvement-section">
                                    <h4>Feedback &amp; Guidance</h4>
                                    {(analysisResult.details || []).map((item, idx) => (
                                        <div key={idx} className="improvement-item">
                                            <div className="icon-box">
                                                <span className="material-symbols-outlined">
                                                    {item.video_link ? 'ondemand_video' : item.explanationPhraseId ? 'record_voice_over' : 'school'}
                                                </span>
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <h5>{item.type}</h5>
                                                <p>{item.message}</p>
                                                {item.advice && <p className="advice-note">{item.advice}</p>}

                                                {/* Pronunciation Key Audio Buttons (H, h, 3) when those letters were missed */}
                                                {item.keyAudioIds && item.keyAudioIds.some(id => keyAudioUrls[id]) && (
                                                    <div className="key-audio-chips">
                                                        {item.keyAudioIds.map((keyId) => {
                                                            if (!keyAudioUrls[keyId]) return null;
                                                            const isPlaying = playingKeyId === keyId;
                                                            return (
                                                                <button
                                                                    key={keyId}
                                                                    type="button"
                                                                    className={`key-tip-btn ${isPlaying ? 'playing' : ''}`}
                                                                    onClick={() => handlePlayKeyAudio(keyId)}
                                                                >
                                                                    <span className="material-symbols-outlined">
                                                                        {isPlaying ? 'stop' : 'volume_up'}
                                                                    </span>
                                                                    <span>Listen: {KEY_AUDIO_LABELS[keyId] || keyId}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {/* Teacher's Custom _expl Audio Tip Player */}
                                                {item.explanationPhraseId && explAudioUrl && (
                                                    <div className="teacher-expl-player">
                                                        <div className="teacher-expl-label">
                                                            <span className="material-symbols-outlined">headphones</span>
                                                            <span>Listen to Teacher&apos;s Tip</span>
                                                        </div>
                                                        <audio controls src={explAudioUrl} className="teacher-expl-audio" />
                                                    </div>
                                                )}

                                                {item.video_link && (
                                                    <a
                                                        href={item.video_link.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="video-link-pill"
                                                    >
                                                        <span className="material-symbols-outlined">play_circle</span>
                                                        <span>{item.video_link.title}</span>
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="ai-feedback-placeholder card-shadow">
                            <span className="material-symbols-outlined placeholder-icon">mic_external_on</span>
                            <h3 className="font-headline">Ready for Analysis</h3>
                            <p>Play the reference audio, listen to the pronunciation, and press record when you are ready to evaluate your recitation.</p>
                            <div className="threshold-tag">Pass Threshold: 80% Match</div>
                        </div>
                    )}

                    {/* Superadmin Calibration View */}
                    {isSuperAdmin && analysisResult && (
                        <div className="superadmin-calibration-box" aria-label="Superadmin Calibration">
                            <div className="calibration-header">
                                <span className="material-symbols-outlined">build</span>
                                <strong>Superadmin Calibration Debug</strong>
                                <span className="calibration-engine-tag">{analysisResult.analysisEngine || 'unknown'}</span>
                            </div>
                            <div className="calibration-rows">
                                <div>
                                    <span className="cal-label">Raw Transcript:</span>{' '}
                                    <span className="cal-arabic" dir="rtl">
                                        {analysisResult.rawTranscript || '(none)'}
                                    </span>
                                </div>
                                <div>
                                    <span className="cal-label">Target Phonetic:</span>{' '}
                                    <span className="cal-arabic" dir="rtl">
                                        {analysisResult.debug?.targetLetters || '(none)'}
                                    </span>
                                </div>
                                <div>
                                    <span className="cal-label">Detected Mistakes:</span>{' '}
                                    <code>
                                        {analysisResult.detectedMistakes?.length
                                            ? analysisResult.detectedMistakes.join(', ')
                                            : 'None'}
                                    </code>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Learning Insight */}
                    <div className="learning-insight-card">
                        <div className="insight-content">
                            <span className="quick-tip-badge">Tajweed Tip</span>
                            <h4 className="font-headline">The Art of Khushu (Presence)</h4>
                            <p>Recitation accuracy begins with stillness. Before pressing record, pause for a moment, steady your breathing, and recite with deliberation.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PronunciationLab;
