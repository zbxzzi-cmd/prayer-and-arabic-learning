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

const ALWAYS_SHOW_PROB_TOKENS = new Set(['ح', 'ه', 'غ', 'خ', 'ض', 'د', 'ذ', 'ظ', 'ع', 'ء']);
const SHORT_VOWELS_SET = new Set(['َ', 'ُ', 'ِ']);

function formatTajweedTroubleProbs(tokenDetails = []) {
    if (!Array.isArray(tokenDetails) || tokenDetails.length === 0) return '';
    const parts = [];
    for (const td of tokenDetails) {
        const isTargetConsonant = ALWAYS_SHOW_PROB_TOKENS.has(td.token);
        const isInterestingVowel =
            SHORT_VOWELS_SET.has(td.token) &&
            (['ت', 'ه', 'د'].includes(td.prevToken) ||
                td.top1Pct < 95 ||
                Boolean(td.runnerUp && td.runnerUp.pct >= 5));
        const hasCloseRunnerUp = Boolean(td.runnerUp && td.runnerUp.pct >= 5);

        if (!isTargetConsonant && !isInterestingVowel && !hasCloseRunnerUp) continue;

        const prefix = SHORT_VOWELS_SET.has(td.token) && td.prevToken ? `${td.prevToken}:` : '';
        const peerList = (td.peers || [])
            .filter(p =>
                p.pct > 0 ||
                td.token === 'ح' ||
                td.token === 'ه' ||
                ['غ', 'خ', 'ض', 'د', 'ذ'].includes(td.token) ||
                (SHORT_VOWELS_SET.has(td.token) && ['َ', 'ِ'].includes(p.token))
            )
            .slice(0, 3)
            .map(p => `${p.token}:${p.pct}%`);
        parts.push(`${prefix}${td.token}(${td.top1Pct}%${peerList.length ? ` | ${peerList.join(' ')}` : ''})`);
    }
    return parts.join(' • ');
}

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

    // Superadmin calibration view & unified 11-clip Golden Test Suite state
    const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());
    const [lastRecordedBlob, setLastRecordedBlob] = useState(null);
    const [devSamplesStatus, setDevSamplesStatus] = useState({});
    const [savingSlot, setSavingSlot] = useState(null);
    const [goldenResults, setGoldenResults] = useState(null);
    const [isRunningGolden, setIsRunningGolden] = useState(false);

    // Superadmin tajweed-v2 live take & vocabulary inspector state
    const [tajweedCurrentResult, setTajweedCurrentResult] = useState(null);
    const [isRunningTajweedCurrent, setIsRunningTajweedCurrent] = useState(false);
    const [tajweedVocabInfo, setTajweedVocabInfo] = useState(null);
    const [showTajweedVocab, setShowTajweedVocab] = useState(false);
    const [tajweedProgressMsg, setTajweedProgressMsg] = useState('');
    const [tajweedErrorMsg, setTajweedErrorMsg] = useState('');

    const activeSection = phrasesData.sections.find(s => s.id === selectedSectionId) || phrasesData.sections[0];
    const phrases = activeSection?.phrases || [];
    const activePhrase = phrases.find(p => p.id === selectedPhraseId) || phrases[0];

    const isThreeTimesDhikr = Boolean(
        activePhrase &&
        (['ruku_simple_1', 'sujood_simple_1', 'tasbihat_3x'].includes(activePhrase.id) ||
            /×٣|3 times/i.test(`${activePhrase.arabic || ''} ${activePhrase.transliteration || ''}`))
    );

    const refreshDevSamplesStatus = async () => {
        if (!AuthService.isSuperAdmin()) return;
        const status = await AudioManager.getDevSamplesStatus();
        setDevSamplesStatus(status || {});
    };

    useEffect(() => {
        if (isSuperAdmin) {
            refreshDevSamplesStatus();
        }
    }, [isSuperAdmin]);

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

        const onTajweedProgress = (e) => {
            if (!mounted) return;
            const detail = e.detail || {};
            if (detail.ready || !detail.message) {
                setTajweedProgressMsg('');
            } else {
                setTajweedProgressMsg(detail.message);
            }
        };

        window.addEventListener('asr-model-progress', onProgress);
        window.addEventListener('auth-state-change', onAuthChange);
        window.addEventListener('tajweed-v2-progress', onTajweedProgress);

        AudioAnalysisService.warmupModel()
            .then((ok) => {
                if (mounted) setModelStatus(ok ? 'ready' : 'fallback');
            })
            .catch(() => {
                if (mounted) setModelStatus('fallback');
            })
            .finally(() => {
                if (mounted) setTajweedProgressMsg('');
            });

        return () => {
            mounted = false;
            window.removeEventListener('asr-model-progress', onProgress);
            window.removeEventListener('auth-state-change', onAuthChange);
            window.removeEventListener('tajweed-v2-progress', onTajweedProgress);
            keyAudioRef.current.pause();
            AudioAnalysisService.unloadWav2Vec2Worker();
        };
    }, []);

    // Free Wav2Vec2 WASM memory whenever switching onto a non-cross-check phrase
    useEffect(() => {
        if (!activePhrase?.needsWav2VecCrossCheck) {
            AudioAnalysisService.unloadWav2Vec2Worker();
        }
    }, [activePhrase?.id, activePhrase?.needsWav2VecCrossCheck]);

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
        setTajweedCurrentResult(null);
    };

    const handleAnalysisComplete = (result) => {
        setAnalysisResult(result);
        if (result.passed) {
            ProgressionManager.addHasanat(25, 'pronunciation_lab_pass');
            ProgressService.markPhraseComplete(activeSection.id, activePhrase.id);
        }
    };

    const UNIFIED_GOLDEN_SLOTS = [
        {
            slot: 'perfect',
            phraseId: 'fatiha_1',
            phraseLabel: 'Fatiha 1:1',
            label: '1. Clean / Perfect',
            expectation: 'Pass ≥ 80%, no Wasl/Sun/H mistakes (Fatiha 1:1)',
            evaluate: (res) => {
                const m = new Set(res.detectedMistakes || []);
                const pauseOk = (res.debug?.maxMidPauseMs ?? 0) <= 430;
                return Boolean(res.passed && !m.has('ha_confusion') && !m.has('wasl_break') && !m.has('sun_letter_al') && pauseOk);
            },
        },
        {
            slot: 'wrong_al_pause',
            phraseId: 'fatiha_1',
            phraseLabel: 'Fatiha 1:1',
            label: '2. Al- + Wasl Pause',
            expectation: 'Fail < 80%, Wasl + Sun/Moon triggered (Fatiha 1:1)',
            evaluate: (res, cards) => {
                const m = new Set(res.detectedMistakes || []);
                const hasWasl = m.has('wasl_break') || cards.some(c => c.includes('Connection'));
                const hasSunMoon = m.has('sun_letter_al') || cards.some(c => c.includes('Sun vs Moon'));
                return Boolean(!res.passed && hasWasl && hasSunMoon);
            },
        },
        {
            slot: 'wrong_h',
            phraseId: 'fatiha_1',
            phraseLabel: 'Fatiha 1:1',
            label: '3. Wrong ح → هـ',
            expectation: 'Fail < 80%, Two H Letters triggered (no false Sun-Letter alarm)',
            evaluate: (res, cards) => {
                const m = new Set(res.detectedMistakes || []);
                const hasHa = m.has('ha_confusion') || cards.some(c => c.includes('Two H Letters'));
                const noFalseSun = !m.has('sun_letter_al') && !cards.some(c => c.includes('Sun vs Moon'));
                return Boolean(!res.passed && hasHa && noFalseSun);
            },
        },
        {
            slot: 'both_h_al_wrong',
            phraseId: 'fatiha_1',
            phraseLabel: 'Fatiha 1:1',
            label: '4. Bismillah: Both ح→هـ + Al- Wrong',
            expectation: 'Fail < 80%, BOTH Two H Letters & Sun/Wasl triggered',
            evaluate: (res, cards) => {
                const m = new Set(res.detectedMistakes || []);
                const hasHa = m.has('ha_confusion') || cards.some(c => c.includes('Two H Letters'));
                const hasAlOrWasl =
                    m.has('sun_letter_al') ||
                    m.has('wasl_break') ||
                    cards.some(c => c.includes('Sun vs Moon') || c.includes('Connection'));
                return Boolean(!res.passed && hasHa && hasAlOrWasl);
            },
        },
        {
            slot: 'fatiha_7_clean',
            phraseId: 'fatiha_7',
            phraseLabel: 'Fatiha 1:7',
            label: '5. Fatiha 1:7 Clean (أَنْعَمْتَ + full Madd)',
            expectation: 'Pass ≥ 80% (Fatiha 1:7)',
            evaluate: (res) => Boolean(res.passed),
        },
        {
            slot: 'fatiha_7_wrong_harakat',
            phraseId: 'fatiha_7',
            phraseLabel: 'Fatiha 1:7',
            label: '6. Fatiha 1:7 Wrong Harakat (أَنْعَمْتُ instead of أَنْعَمْتَ)',
            expectation: 'Fail < 80%, Short Vowels (Harakat) triggered (Fatiha 1:7)',
            evaluate: (res, cards) => {
                const m = new Set(res.detectedMistakes || []);
                return Boolean(!res.passed && (m.has('wrong_harakat') || cards.some(c => c.includes('Harakat'))));
            },
        },
        {
            slot: 'fatiha_7_short_madd',
            phraseId: 'fatiha_7',
            phraseLabel: 'Fatiha 1:7',
            label: '7. Fatiha 1:7 Short Madd (الضالين rushed)',
            expectation: 'Fail < 80%, Long Vowel Stretch (Madd) triggered (Fatiha 1:7)',
            evaluate: (res, cards) => {
                const m = new Set(res.detectedMistakes || []);
                return Boolean(!res.passed && (m.has('short_madd') || cards.some(c => c.includes('Madd'))));
            },
        },
        {
            slot: 'fatiha_5_clean',
            phraseId: 'fatiha_5',
            phraseLabel: 'Fatiha 1:5',
            label: '8. Fatiha 1:5 Clean (إِيَّاكَ with Shaddah)',
            expectation: 'Pass ≥ 80% (Fatiha 1:5)',
            evaluate: (res) => Boolean(res.passed),
        },
        {
            slot: 'fatiha_5_dropped_shaddah',
            phraseId: 'fatiha_5',
            phraseLabel: 'Fatiha 1:5',
            label: '9. Fatiha 1:5 Dropped Shaddah (إِيَاكَ)',
            expectation: 'Fail < 80%, Doubled Letters (Shaddah ّ) triggered (Fatiha 1:5)',
            evaluate: (res, cards) => {
                const m = new Set(res.detectedMistakes || []);
                return Boolean(!res.passed && (m.has('dropped_shaddah') || cards.some(c => c.includes('Shaddah'))));
            },
        },
        {
            slot: 'ruku_clean',
            phraseId: 'ruku_1',
            phraseLabel: 'Ruku 1',
            label: '10. Ruku Dhikr Clean (سُبْحَانَ رَبِّيَ الْعَظِيمِ وَبِحَمْدِهِ)',
            expectation: 'Pass ≥ 80% (Rukoo → Subhana Rabbiyal Adheem)',
            evaluate: (res) => Boolean(res.passed),
        },
        {
            slot: 'ruku_wrong',
            phraseId: 'ruku_1',
            phraseLabel: 'Ruku 1',
            label: '11. Ruku Dhikr Wrong (mispronounced ع or ظ)',
            expectation: 'Fail < 80%, Ayn or Tafkheem (ظ) or Ha triggered',
            evaluate: (res, cards) => {
                const m = new Set(res.detectedMistakes || []);
                const hasExpected =
                    m.has('ayn_confusion') ||
                    m.has('za_confusion') ||
                    m.has('ha_confusion') ||
                    cards.some(c => c.includes('Ayn') || c.includes('Tafkheem') || c.includes('Two H Letters'));
                return Boolean(!res.passed && hasExpected);
            },
        },
    ];

    const findPhraseById = (phraseId) => {
        for (const section of phrasesData.sections || []) {
            const found = (section.phrases || []).find(p => p.id === phraseId);
            if (found) return found;
        }
        return activePhrase;
    };

    const handleSaveGoldenSlot = async (slot) => {
        if (!lastRecordedBlob) return;
        setSavingSlot(slot);
        try {
            const res = await AudioManager.saveDevSample(slot, lastRecordedBlob);
            if (res?.success) {
                await refreshDevSamplesStatus();
                window.dispatchEvent(new CustomEvent('toast-notification', {
                    detail: { message: `Saved take to Golden Slot: ${slot}.wav`, type: 'success' }
                }));
            } else {
                window.dispatchEvent(new CustomEvent('toast-notification', {
                    detail: { message: `Could not save ${slot}.wav (check Superadmin login)`, type: 'error' }
                }));
            }
        } finally {
            setSavingSlot(null);
        }
    };

    const handleRunGoldenSuite = async () => {
        if (isRunningGolden || isRunningTajweedCurrent) return;
        setIsRunningGolden(true);
        setTajweedErrorMsg('');
        setGoldenResults([]);

        try {
            const teacherSrcCache = {};
            const getTeacherSrc = async (phraseObj) => {
                if (!phraseObj?.id) return null;
                if (teacherSrcCache[phraseObj.id] !== undefined) return teacherSrcCache[phraseObj.id];
                let src = phraseObj.audio || null;
                try {
                    const rawTeacherBlob = await AudioManager.getRecording(phraseObj.id, null);
                    if (rawTeacherBlob) src = rawTeacherBlob;
                } catch {
                    // Use fallback audio path
                }
                teacherSrcCache[phraseObj.id] = src;
                return src;
            };

            let activeDevStatus = devSamplesStatus;
            const hasAnySaved = UNIFIED_GOLDEN_SLOTS.some(m => activeDevStatus?.[m.slot]?.exists);
            if (!hasAnySaved) {
                const freshStatus = await AudioManager.getDevSamplesStatus();
                if (freshStatus && typeof freshStatus === 'object') {
                    activeDevStatus = freshStatus;
                    setDevSamplesStatus(freshStatus);
                }
            }

            const rows = [];
            for (const meta of UNIFIED_GOLDEN_SLOTS) {
                if (!activeDevStatus?.[meta.slot]?.exists) {
                    rows.push({
                        slot: meta.slot,
                        label: meta.label,
                        phraseLabel: meta.phraseLabel,
                        status: 'MISSING',
                        finalScore: '—',
                        tierLabel: '—',
                        cards: ['No sample saved yet'],
                        tajweedHeard: '',
                        wav2vecHeard: '',
                        maxPause: '—',
                        ok: null,
                    });
                    continue;
                }

                const targetPhrase = findPhraseById(meta.phraseId);
                const teacherSrc = await getTeacherSrc(targetPhrase);

                try {
                    const sampleBlob = await AudioManager.getDevSampleBlob(meta.slot);
                    const res = await AudioAnalysisService.analyzeAudio(teacherSrc, sampleBlob, targetPhrase, null);
                    const cards = (res.details || [])
                        .map(d => d.type)
                        .filter(t => !t.startsWith('Teacher Tip') && !t.startsWith('Mastery Check'));
                    const ok = meta.evaluate(res, cards);
                    const score = res.score ?? 0;
                    const tierLabel = score >= 90
                        ? 'Beautiful (90%+)'
                        : res.passed
                        ? 'Clear & Valid (80-89%)'
                        : 'So Close (<80%)';

                    rows.push({
                        slot: meta.slot,
                        label: meta.label,
                        phraseLabel: meta.phraseLabel,
                        status: ok ? 'PASS' : 'FAIL',
                        finalScore: score,
                        tierLabel,
                        cards: cards.length > 0 ? cards : (res.passed ? ['Clean Pass'] : ['None']),
                        tajweedHeard: res.debug?.studentHeard || res.rawTranscript || '',
                        wav2vecHeard: res.debug?.wav2vecHeard || '',
                        maxPause: `${res.debug?.maxMidPauseMs ?? 0}ms`,
                        ok,
                    });
                } catch (err) {
                    rows.push({
                        slot: meta.slot,
                        label: meta.label,
                        phraseLabel: meta.phraseLabel,
                        status: 'ERROR',
                        finalScore: '—',
                        tierLabel: '—',
                        cards: [err?.message || 'Error'],
                        tajweedHeard: '',
                        wav2vecHeard: '',
                        maxPause: '—',
                        ok: false,
                    });
                }
            }
            setGoldenResults(rows);
            setTajweedProgressMsg('');
        } finally {
            setIsRunningGolden(false);
        }
    };

    const syncTajweedVocab = (res) => {
        if (!res) return;
        if (Array.isArray(res.phonemes) && res.phonemes.length > 0) {
            setTajweedVocabInfo({
                modelSource: res.modelSource || 'tajweed-v2',
                phonemes: res.phonemes,
                riwayat: res.riwayat || [],
            });
        }
    };

    const handleLoadTajweedVocab = async () => {
        setTajweedErrorMsg('');
        setTajweedProgressMsg('Loading tajweed-v2 config & model...');
        try {
            const info = await AudioAnalysisService.warmupTajweedV2Sandbox();
            syncTajweedVocab(info);
            setTajweedProgressMsg('');
            setShowTajweedVocab(true);
        } catch (err) {
            setTajweedProgressMsg('');
            setTajweedErrorMsg(err?.message || 'Could not load tajweed-v2 model.');
        }
    };

    const handleTestCurrentTajweed = async () => {
        if (!lastRecordedBlob || isRunningTajweedCurrent || isRunningGolden) return;
        setIsRunningTajweedCurrent(true);
        setTajweedErrorMsg('');

        try {
            const res = await AudioAnalysisService.testTajweedV2Sandbox(lastRecordedBlob);
            syncTajweedVocab(res);
            setTajweedProgressMsg('');
            setTajweedCurrentResult({
                phraseId: activePhrase?.id || 'custom',
                phraseTitle: activePhrase?.transliteration || activePhrase?.id || 'Current Phrase',
                phraseArabic: activePhrase?.arabic || '',
                rawText: res.text || '(empty)',
                spacedTokens: res.spacedTokens || '',
                troubleProbsLine: formatTajweedTroubleProbs(res.tokenDetails),
                inferenceMs: res.inferenceMs ?? 0,
                melFrames: res.melFrames ?? 0,
                outFrames: res.outFrames ?? 0,
                modelSource: res.modelSource || 'tajweed-v2',
            });
        } catch (err) {
            setTajweedProgressMsg('');
            setTajweedErrorMsg(err?.message || 'Failed to test recording on tajweed-v2');
        } finally {
            setIsRunningTajweedCurrent(false);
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
                                setTajweedCurrentResult(null);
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

                        {isThreeTimesDhikr && (
                            <div className="repeat-dhikr-hint" role="note">
                                <span className="material-symbols-outlined">repeat</span>
                                <span>Recite once clearly here so we can check your Arabic — remember to say it 3 times in prayer!</span>
                            </div>
                        )}

                        <div className="record-widget-wrap">
                            {activePhrase && (
                                <Recorder
                                    phrase={activePhrase}
                                    onAnalysisComplete={handleAnalysisComplete}
                                    onRecordingCaptured={setLastRecordedBlob}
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
                                    <h3 className="font-headline">
                                        {analysisResult.noSpeechOrTooNoisy
                                            ? "Couldn't Hear Your Recitation Clearly"
                                            : analysisResult.score >= 90
                                            ? "Masha'Allah — Beautifully Recited!"
                                            : analysisResult.passed
                                            ? "Masha'Allah — Clear & Valid!"
                                            : "Great Effort — You're So Close!"}
                                    </h3>
                                    <p className="last-attempt-label">
                                        {analysisResult.noSpeechOrTooNoisy
                                            ? 'No clear Arabic recitation detected — let’s try one more calm take:'
                                            : analysisResult.score >= 90
                                            ? 'Near-Native Polish (90%+)'
                                            : analysisResult.passed
                                            ? 'Valid Prayer Recitation (80%–89%)'
                                            : "You're doing wonderfully — every practice attempt strengthens your prayer! Let's polish a quick detail together:"}
                                    </p>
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
                                                    {item.video_link && !item.video_link.isOptionalOnlineBonus
                                                        ? 'ondemand_video'
                                                        : item.explanationPhraseId
                                                        ? 'record_voice_over'
                                                        : 'school'}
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
                                <span className="calibration-engine-tag">
                                    {analysisResult.analysisEngine || 'unknown'}
                                    {analysisResult.debug?.asrDtype ? ` (${analysisResult.debug.asrDtype})` : ''}
                                </span>
                            </div>
                            <div className="calibration-rows">
                                <div>
                                    <span className="cal-label">Scores:</span>{' '}
                                    <code>
                                        tajweed-v2: {analysisResult.debug?.tajweedScore ?? 'N/A'}% | W2V2: {analysisResult.debug?.wav2vecStatus ?? 'N/A'} | MFCC: {analysisResult.debug?.mfccScore ?? 'N/A'}% | Final: {analysisResult.debug?.finalScore ?? analysisResult.score}%
                                    </code>
                                </div>
                                <div>
                                    <span className="cal-label">Duration (raw &rarr; trimmed):</span>{' '}
                                    <code>
                                        {analysisResult.debug?.rawDurationMs ?? '?'}ms &rarr; {analysisResult.debug?.trimmedDurationMs ?? '?'}ms
                                    </code>{' '}
                                    | <span className="cal-label">Max mid-pause:</span>{' '}
                                    <code>{analysisResult.debug?.maxMidPauseMs ?? analysisResult.debug?.maxPauseMs ?? 0}ms</code>
                                </div>
                                {analysisResult.debug?.pauseDebug && (
                                    <div>
                                        <span className="cal-label">Pause Window:</span>{' '}
                                        <code>
                                            peak: {analysisResult.debug.pauseDebug.peakRms} | floor: {analysisResult.debug.pauseDebug.pauseFloor} | gap: {analysisResult.debug.pauseDebug.startMs}&ndash;{analysisResult.debug.pauseDebug.endMs}ms
                                        </code>
                                    </div>
                                )}
                                {analysisResult.debug?.recorderMode && (
                                    <div>
                                        <span className="cal-label">Recorder Capture:</span>{' '}
                                        <code>
                                            {analysisResult.debug.recorderMode}
                                            {analysisResult.debug?.capturedMs != null ? ` (${analysisResult.debug.capturedMs}ms)` : ''}
                                        </code>
                                    </div>
                                )}
                                <div>
                                    <span className="cal-label">Student Heard (tajweed-v2):</span>{' '}
                                    <span className="cal-arabic" dir="rtl">
                                        {analysisResult.debug?.studentHeard || analysisResult.rawTranscript || '(none)'}
                                    </span>
                                </div>
                                {analysisResult.debug?.wav2vecHeard && (
                                    <div>
                                        <span className="cal-label">Wav2Vec2 Cross-Check Heard:</span>{' '}
                                        <span className="cal-arabic" dir="rtl">
                                            {analysisResult.debug.wav2vecHeard}
                                        </span>
                                    </div>
                                )}
                                <div>
                                    <span className="cal-label">Expected Target:</span>{' '}
                                    <span className="cal-arabic" dir="rtl">
                                        {analysisResult.debug?.expectedCanonical || analysisResult.debug?.targetLetters || '(none)'}
                                    </span>
                                </div>
                                <div>
                                    <span className="cal-label">Detected Mistakes / Swaps:</span>{' '}
                                    <code>
                                        {analysisResult.detectedMistakes?.length
                                            ? analysisResult.detectedMistakes.join(', ')
                                            : analysisResult.debug?.detectedSwaps?.length
                                            ? analysisResult.debug.detectedSwaps.map(s => `${s.expected}→${s.actual}`).join(', ')
                                            : 'None'}
                                    </code>
                                </div>
                                {analysisResult.debug?.workerError && (
                                    <div>
                                        <span className="cal-label">Worker Note:</span>{' '}
                                        <code>{analysisResult.debug.workerError}</code>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Superadmin-Only Unified 11-Clip Hybrid Golden Audio Test Suite */}
                    {isSuperAdmin && (
                        <div className="golden-suite-box" aria-label="Golden Audio Test Suite">
                            <div className="golden-suite-header">
                                <span className="material-symbols-outlined">science</span>
                                <div>
                                    <strong>Golden Audio Test Suite (11 Hybrid Checks)</strong>
                                    <div className="golden-suite-sub">
                                        Runs Option A Hybrid (tajweed-v2 + selective Wav2Vec2 q4 + MFCC) across Fatiha &amp; Rukoo
                                    </div>
                                </div>
                            </div>

                            <div className="golden-slots-list">
                                {UNIFIED_GOLDEN_SLOTS.map((meta) => {
                                    const slotInfo = devSamplesStatus?.[meta.slot];
                                    const hasClip = Boolean(slotInfo?.exists);
                                    return (
                                        <div key={meta.slot} className="golden-slot-row">
                                            <div className="golden-slot-info">
                                                <div className="golden-slot-title">
                                                    <span>{meta.label}</span>
                                                    <span className={`golden-badge ${hasClip ? 'saved' : 'empty'}`}>
                                                        {hasClip ? `Saved (${Math.round((slotInfo.size || 0) / 1024)} KB)` : 'Empty'}
                                                    </span>
                                                </div>
                                                <div className="golden-slot-exp">{meta.expectation}</div>
                                            </div>
                                            <button
                                                type="button"
                                                className="golden-save-btn"
                                                disabled={!lastRecordedBlob || savingSlot === meta.slot}
                                                onClick={() => handleSaveGoldenSlot(meta.slot)}
                                                title={lastRecordedBlob ? `Save your latest recorded take into ${meta.slot}.wav` : 'Record a take first, then save it here'}
                                            >
                                                {savingSlot === meta.slot ? 'Saving...' : 'Save Current Take'}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="tajweed-sandbox-actions">
                                <button
                                    type="button"
                                    className="golden-run-btn"
                                    onClick={handleRunGoldenSuite}
                                    disabled={isRunningGolden || isRunningTajweedCurrent}
                                >
                                    <span className="material-symbols-outlined">play_arrow</span>
                                    <span>
                                        {isRunningGolden
                                            ? 'Running All 11 Golden Tests...'
                                            : 'Run All 11 Golden Tests'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    className="golden-save-btn tajweed-current-btn"
                                    onClick={handleTestCurrentTajweed}
                                    disabled={!lastRecordedBlob || isRunningTajweedCurrent || isRunningGolden}
                                    title={
                                        lastRecordedBlob
                                            ? 'Run your latest captured recording (Review or Results) on raw tajweed-v2'
                                            : 'Record a take first on any phrase (works right in Review mode)'
                                    }
                                >
                                    <span className="material-symbols-outlined">record_voice_over</span>
                                    <span>
                                        {isRunningTajweedCurrent
                                            ? 'Testing Take on tajweed-v2...'
                                            : 'Test Current Recording on tajweed-v2'}
                                    </span>
                                </button>
                            </div>

                            {tajweedProgressMsg && (
                                <div className="tajweed-progress-note" role="status">
                                    {tajweedProgressMsg}
                                </div>
                            )}

                            {tajweedErrorMsg && (
                                <div className="tajweed-error-note" role="alert">
                                    <strong>tajweed-v2 load/run error:</strong> {tajweedErrorMsg}
                                </div>
                            )}

                            {/* Unified 11-Clip Hybrid Benchmark Table */}
                            {goldenResults && goldenResults.length > 0 && (
                                <div className="golden-results-table-wrap">
                                    <table className="golden-results-table">
                                        <thead>
                                            <tr>
                                                <th>Clip Name</th>
                                                <th>Phrase</th>
                                                <th>Score %</th>
                                                <th>Tier</th>
                                                <th>Cards Triggered</th>
                                                <th>Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {goldenResults.map((row) => (
                                                <tr key={row.slot}>
                                                    <td>
                                                        <div>{row.label}</div>
                                                        {(row.tajweedHeard || row.wav2vecHeard) && (
                                                            <div className="golden-debug-sub">
                                                                {row.tajweedHeard && (
                                                                    <span>
                                                                        v2: <span className="cal-arabic" dir="rtl">{row.tajweedHeard}</span>
                                                                    </span>
                                                                )}
                                                                {row.wav2vecHeard && (
                                                                    <span>
                                                                        {' '}| W2V2: <span className="cal-arabic" dir="rtl">{row.wav2vecHeard}</span>
                                                                    </span>
                                                                )}
                                                                {row.maxPause && row.maxPause !== '—' && (
                                                                    <span> | pause {row.maxPause}</span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td style={{ whiteSpace: 'nowrap' }}>{row.phraseLabel}</td>
                                                    <td>
                                                        <strong>
                                                            {typeof row.finalScore === 'number' ? `${row.finalScore}%` : row.finalScore}
                                                        </strong>
                                                    </td>
                                                    <td style={{ whiteSpace: 'nowrap' }}>{row.tierLabel}</td>
                                                    <td className="golden-cards-cell">{row.cards.join(' • ')}</td>
                                                    <td>
                                                        <span className={`golden-status-pill ${row.status.toLowerCase()}`}>
                                                            {row.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* Collapsible Raw Phoneme Vocabulary & Current Take Inspector */}
                            <div className="tajweed-vocab-wrap" style={{ marginTop: '4px' }}>
                                <button
                                    type="button"
                                    className="tajweed-vocab-toggle"
                                    onClick={() => {
                                        if (!tajweedVocabInfo && !isRunningGolden && !isRunningTajweedCurrent) {
                                            handleLoadTajweedVocab();
                                        } else {
                                            setShowTajweedVocab(prev => !prev);
                                        }
                                    }}
                                >
                                    <span>
                                        {tajweedVocabInfo
                                            ? `${showTajweedVocab ? 'Hide' : 'Show'} tajweed-v2 Phoneme Vocabulary (${tajweedVocabInfo.phonemes.length} phonemes + blank)`
                                            : 'Load & Inspect tajweed-v2 Phoneme Vocabulary (config.json)'}
                                    </span>
                                    <span className="material-symbols-outlined">
                                        {showTajweedVocab ? 'expand_less' : 'expand_more'}
                                    </span>
                                </button>

                                {showTajweedVocab && tajweedVocabInfo && (
                                    <div className="tajweed-vocab-box">
                                        <div className="tajweed-vocab-meta">
                                            <span><strong>Source:</strong> {tajweedVocabInfo.modelSource}</span>
                                            {tajweedVocabInfo.riwayat?.length > 0 && (
                                                <span><strong>Riwayat:</strong> {tajweedVocabInfo.riwayat.join(', ')}</span>
                                            )}
                                        </div>
                                        <div className="tajweed-vocab-chips" dir="rtl">
                                            <span className="tajweed-token-chip blank" title="CTC Blank (id 0)">0: &lt;blank&gt;</span>
                                            {tajweedVocabInfo.phonemes.map((tok, i) => (
                                                <span key={i} className="tajweed-token-chip">
                                                    {i + 1}: {tok === ' ' ? '␠(space)' : tok}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {tajweedCurrentResult && (
                                <div className="tajweed-current-card">
                                    <div className="tajweed-current-header">
                                        <strong>Current Take ({tajweedCurrentResult.phraseTitle})</strong>
                                        <span>{tajweedCurrentResult.inferenceMs}ms • {tajweedCurrentResult.melFrames}→{tajweedCurrentResult.outFrames} frames</span>
                                    </div>
                                    {tajweedCurrentResult.phraseArabic && (
                                        <div className="tajweed-row-line">
                                            <span className="cal-label">Expected:</span>{' '}
                                            <span className="cal-arabic" dir="rtl">{tajweedCurrentResult.phraseArabic}</span>
                                        </div>
                                    )}
                                    <div className="tajweed-row-line">
                                        <span className="cal-label">Phonemes Heard:</span>{' '}
                                        <span className="cal-arabic" dir="rtl">{tajweedCurrentResult.rawText}</span>
                                    </div>
                                    {tajweedCurrentResult.spacedTokens && (
                                        <div className="tajweed-tokens-line" dir="rtl">
                                            {tajweedCurrentResult.spacedTokens}
                                        </div>
                                    )}
                                    {tajweedCurrentResult.troubleProbsLine && (
                                        <div className="tajweed-probs-line">
                                            <code>{tajweedCurrentResult.troubleProbsLine}</code>
                                        </div>
                                    )}
                                </div>
                            )}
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
