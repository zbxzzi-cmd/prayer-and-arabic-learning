import React, { useState, useEffect, useRef } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, {
    VOICE_TYPES,
    TEACHER_BASE_GENDERS
} from '../../services/VoiceTransformationService';
import phrasesData from '../../data/phrases.json';
import { getPhraseWords } from '../../utils/phraseBreakdown';
import { startWavRecordingSession } from '../../utils/wavRecorder';
import './TeacherDashboard.css';

const getLinkedClipsForSection = (section) => {
    const phrases = section?.phrases || [];
    const clips = [];
    for (let i = 1; i < phrases.length; i++) {
        clips.push({
            id: `${section.id}_link_${i}_${i + 1}`,
            badge: `Link ${i} → ${i + 1}`,
            arabic: `${phrases[i - 1].arabic}   ←   ${phrases[i].arabic}`,
            transliteration: `${phrases[i - 1].transliteration} → ${phrases[i].transliteration}`,
            sectionTitle: section.title,
        });
    }
    if (phrases.length > 3) {
        clips.push({
            id: `${section.id}_milestone_1_3`,
            badge: 'Milestone 1–3',
            arabic: phrases.slice(0, 3).map(p => p.arabic).join('  '),
            transliteration: phrases.slice(0, 3).map(p => p.transliteration).join(' → '),
            sectionTitle: section.title,
        });
    }
    if (phrases.length >= 3) {
        clips.push({
            id: `${section.id}_full`,
            badge: 'Final Full Run',
            arabic: `${section.title} (Full)`,
            transliteration: `Continuous recitation of all ${phrases.length} phrases`,
            sectionTitle: section.title,
        });
    }
    return clips;
};

const TeacherDashboard = ({ onBack }) => {
    const [selectedSection, setSelectedSection] = useState('all');
    const [recordingsStatus, setRecordingsStatus] = useState({});
    const [recordingId, setRecordingId] = useState(null); // id currently being recorded
    const [currentMode, setCurrentMode] = useState(null); // 'main' or 'expl'
    const [teacherGender, setTeacherGender] = useState(() => VoiceTransformationService.getTeacherBaseGender());
    const recorderSessionRef = useRef(null);
    const stopTimerRef = useRef(null);
    const recordingMetaRef = useRef(null);

    // Voice Studio State
    const [studioItem, setStudioItem] = useState(null);
    const [previewAudioUrl, setPreviewAudioUrl] = useState(null);
    const [previewTargetVoice, setPreviewTargetVoice] = useState(null);
    const [isTransforming, setIsTransforming] = useState(false);
    const [customSemitones, setCustomSemitones] = useState(null);
    const [statusMessage, setStatusMessage] = useState('');
    const [isBatchProcessing, setIsBatchProcessing] = useState(false);

    useEffect(() => {
        checkRecordings();
    }, [teacherGender]);

    useEffect(() => {
        return () => {
            if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
            if (recorderSessionRef.current) {
                recorderSessionRef.current.abort();
                recorderSessionRef.current = null;
            }
            if (previewAudioUrl) {
                URL.revokeObjectURL(previewAudioUrl);
            }
        };
    }, [previewAudioUrl]);

    const checkRecordings = async () => {
        const status = {};
        for (const section of phrasesData.sections) {
            for (const phrase of section.phrases) {
                const voices = await AudioManager.checkVoices(phrase.id);
                status[phrase.id] = voices.original;
                status[`${phrase.id}_male`] = voices.male;
                status[`${phrase.id}_female`] = voices.female;
                status[`${phrase.id}_expl`] = await AudioManager.hasExplanation(phrase.id);

                if (phrase.segments) {
                    for (const segment of phrase.segments) {
                        const segVoices = await AudioManager.checkVoices(segment.id);
                        status[segment.id] = segVoices.original;
                        status[`${segment.id}_male`] = segVoices.male;
                        status[`${segment.id}_female`] = segVoices.female;
                        status[`${segment.id}_expl`] = await AudioManager.hasExplanation(segment.id);
                    }
                }

                const words = getPhraseWords(phrase);
                if (words.length > 1) {
                    for (const w of words) {
                        const wVoices = await AudioManager.checkVoices(w.id);
                        status[w.id] = wVoices.original;
                        status[`${w.id}_male`] = wVoices.male;
                        status[`${w.id}_female`] = wVoices.female;
                    }
                }
            }
            for (const clip of getLinkedClipsForSection(section)) {
                const clipVoices = await AudioManager.checkVoices(clip.id);
                status[clip.id] = clipVoices.original;
                status[`${clip.id}_male`] = clipVoices.male;
                status[`${clip.id}_female`] = clipVoices.female;
                status[`${clip.id}_expl`] = await AudioManager.hasExplanation(clip.id);
            }
        }
        setRecordingsStatus(status);
    };

    const handleGenderChange = (gender) => {
        VoiceTransformationService.setTeacherBaseGender(gender);
        setTeacherGender(gender);
    };

    const handleStartRecord = async (id, mode = 'main') => {
        if (stopTimerRef.current) {
            clearTimeout(stopTimerRef.current);
            stopTimerRef.current = null;
        }
        if (recorderSessionRef.current) {
            recorderSessionRef.current.abort();
            recorderSessionRef.current = null;
        }

        setRecordingId(id);
        setCurrentMode(mode);
        recordingMetaRef.current = { id, mode };

        try {
            const session = await startWavRecordingSession();
            recorderSessionRef.current = session;
        } catch (err) {
            console.error("Mic error:", err);
            alert("Could not access microphone");
            setRecordingId(null);
            setCurrentMode(null);
            recordingMetaRef.current = null;
        }
    };

    const handleStopRecord = () => {
        const session = recorderSessionRef.current;
        if (!session || stopTimerRef.current) return;

        stopTimerRef.current = setTimeout(async () => {
            stopTimerRef.current = null;
            recorderSessionRef.current = null;
            const meta = recordingMetaRef.current || { id: recordingId, mode: currentMode };

            try {
                const audioBlob = await session.stop();
                if (meta.mode === 'main') {
                    // Save original uncompressed PCM WAV recording
                    await AudioManager.saveRecording(meta.id, audioBlob);
                    // Also auto-save as the teacher's natural voice variant
                    const naturalVoice = teacherGender === TEACHER_BASE_GENDERS.MALE ? 'male' : 'female';
                    await AudioManager.saveRecording(meta.id, audioBlob, naturalVoice);
                } else {
                    await AudioManager.saveExplanation(meta.id, audioBlob);
                }
            } catch (err) {
                console.error("Save recording failed:", err);
            } finally {
                setRecordingId(null);
                setCurrentMode(null);
                recordingMetaRef.current = null;
                checkRecordings();
            }
        }, 250);
    };

    const handleListen = async (id, mode = 'main', defaultAudio = null, voice = null) => {
        try {
            let blob = null;
            if (mode === 'main') {
                blob = await AudioManager.getRecording(id, voice);
            } else {
                blob = await AudioManager.getExplanation(id);
            }

            if (blob) {
                const url = URL.createObjectURL(blob);
                const audio = new Audio(url);
                audio.play();
                audio.onended = () => URL.revokeObjectURL(url);
            } else {
                if (mode === 'main' && defaultAudio) {
                    new Audio(defaultAudio).play();
                } else {
                    alert("No recording found for this voice.");
                }
            }
        } catch (err) {
            console.error("Playback error:", err);
        }
    };

    const handleDelete = async (id, mode = 'main', voice = null) => {
        const label = voice ? `${voice} voice` : mode;
        if (confirm(`Delete this ${label} recording?`)) {
            if (mode === 'main') await AudioManager.deleteRecording(id, voice);
            else await AudioManager.deleteExplanation(id);
            checkRecordings();
        }
    };

    // ── Voice Studio Actions ─────────────────────────────────────────

    const openVoiceStudio = (item) => {
        setStudioItem(item);
        setPreviewAudioUrl(null);
        setPreviewTargetVoice(null);
        setCustomSemitones(null);
        setStatusMessage('');
    };

    const closeVoiceStudio = () => {
        if (previewAudioUrl) {
            URL.revokeObjectURL(previewAudioUrl);
        }
        setStudioItem(null);
        setPreviewAudioUrl(null);
        setPreviewTargetVoice(null);
    };

    const handlePreviewVoice = async (targetVoice, semitonesOverride = null) => {
        if (!studioItem) return;
        setIsTransforming(true);
        setStatusMessage(`Transforming voice to ${targetVoice === VOICE_TYPES.BROTHER ? 'Brother (Male)' : 'Sister (Female)'}...`);

        try {
            // Get original audio
            const origBlob = await AudioManager.getRecording(studioItem.id);
            if (!origBlob) {
                alert("Please record the original audio first before converting voice.");
                setIsTransforming(false);
                return;
            }

            const result = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice,
                sourceGender: teacherGender,
                customSemitones: semitonesOverride !== null ? semitonesOverride : undefined
            });

            if (previewAudioUrl) {
                URL.revokeObjectURL(previewAudioUrl);
            }

            setPreviewAudioUrl(result.url);
            setPreviewTargetVoice(targetVoice);

            const audio = new Audio(result.url);
            audio.play();

            setStatusMessage(`Playing ${targetVoice === VOICE_TYPES.BROTHER ? "Brother's" : "Sister's"} voice preview! Pronunciation and Tajweed preserved.`);
        } catch (err) {
            console.error("Voice transformation failed:", err);
            alert("Voice transformation failed. Please check your recording format.");
            setStatusMessage("Transformation error.");
        } finally {
            setIsTransforming(false);
        }
    };

    const handleSaveTransformedVoice = async (targetVoice, semitonesOverride = null) => {
        if (!studioItem) return;
        setIsTransforming(true);
        setStatusMessage(`Generating and saving ${targetVoice} voice to server...`);

        try {
            const origBlob = await AudioManager.getRecording(studioItem.id);
            if (!origBlob) {
                alert("Original recording not found.");
                setIsTransforming(false);
                return;
            }

            const result = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice,
                sourceGender: teacherGender,
                customSemitones: semitonesOverride !== null ? semitonesOverride : undefined
            });

            const voiceKey = targetVoice === VOICE_TYPES.BROTHER ? 'male' : 'female';
            const ok = await AudioManager.saveRecording(studioItem.id, result.blob, voiceKey);

            if (ok) {
                setStatusMessage(`✅ Saved ${targetVoice === VOICE_TYPES.BROTHER ? "Brother's" : "Sister's"} voice successfully!`);
                await checkRecordings();
            } else {
                setStatusMessage("❌ Failed to save voice to server.");
            }
        } catch (err) {
            console.error("Failed to save transformed voice:", err);
            setStatusMessage("❌ Error saving voice.");
        } finally {
            setIsTransforming(false);
        }
    };

    const handleGenerateBothVoices = async (item) => {
        const targetItem = item || studioItem;
        if (!targetItem) return;

        setIsTransforming(true);
        setStatusMessage("Generating Brother and Sister voice variants...");

        try {
            const origBlob = await AudioManager.getRecording(targetItem.id);
            if (!origBlob) {
                alert("Please record the original audio first.");
                setIsTransforming(false);
                return;
            }

            // 1. Brother voice
            const brotherResult = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice: VOICE_TYPES.BROTHER,
                sourceGender: teacherGender
            });
            await AudioManager.saveRecording(targetItem.id, brotherResult.blob, 'male');

            // 2. Sister voice
            const sisterResult = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice: VOICE_TYPES.SISTER,
                sourceGender: teacherGender
            });
            await AudioManager.saveRecording(targetItem.id, sisterResult.blob, 'female');

            setStatusMessage("✅ Both Brother and Sister voice variants saved successfully!");
            await checkRecordings();
        } catch (err) {
            console.error("Failed to generate both voices:", err);
            setStatusMessage("❌ Error generating voices.");
        } finally {
            setIsTransforming(false);
        }
    };

    // Auto-generate all missing voices for all recorded phrases
    const handleBatchGenerateAll = async () => {
        if (!confirm("Generate missing Brother and Sister voices for all recorded verses now?")) return;

        setIsBatchProcessing(true);
        let count = 0;

        for (const section of phrasesData.sections) {
            for (const phrase of section.phrases) {
                if (recordingsStatus[phrase.id]) {
                    if (!recordingsStatus[`${phrase.id}_male`] || !recordingsStatus[`${phrase.id}_female`]) {
                        await handleGenerateBothVoices(phrase);
                        count++;
                    }
                }
            }
        }

        setIsBatchProcessing(false);
        alert(`Finished! Auto-generated voice variants for ${count} recorded items.`);
    };

    const flattenPhrases = () => {
        if (selectedSection === 'all') {
            return phrasesData.sections.flatMap(s => s.phrases.map(p => ({ ...p, sectionTitle: s.title })));
        }
        const section = phrasesData.sections.find(s => s.id === selectedSection);
        return section ? section.phrases.map(p => ({ ...p, sectionTitle: section.title })) : [];
    };

    // Render controls for an item (phrase or segment)
    const renderControls = (item, isSegment = false) => {
        const isRecordingThis = recordingId === item.id;
        const isMainRec = isRecordingThis && currentMode === 'main';
        const isExplRec = isRecordingThis && currentMode === 'expl';

        const hasOriginal = !!recordingsStatus[item.id];
        const hasMale = !!recordingsStatus[`${item.id}_male`];
        const hasFemale = !!recordingsStatus[`${item.id}_female`];
        const hasExpl = !!recordingsStatus[`${item.id}_expl`];

        return (
            <div className={`control-grid ${isSegment ? 'segment-grid' : ''}`}>
                {/* Column 1: Reference Audio & Recording */}
                <div className="control-col">
                    <span className="col-label">Teacher Recording</span>
                    <div className="btn-group">
                        <button
                            className="btn-listen"
                            onClick={() => handleListen(item.id, 'main', item.audio)}
                            title="Listen to original recording"
                        >
                            🔊 Play
                        </button>

                        {isMainRec ? (
                            <button className="btn-record stop" onClick={handleStopRecord}>⏹ Stop</button>
                        ) : (
                            <button className="btn-record" onClick={() => handleStartRecord(item.id, 'main')}>
                                {hasOriginal ? '🎤 Re-record' : '🎤 Record'}
                            </button>
                        )}

                        {hasOriginal && (
                            <button
                                className="btn-delete"
                                onClick={() => handleDelete(item.id, 'main')}
                                title="Delete original"
                            >
                                🗑️
                            </button>
                        )}
                    </div>
                </div>

                {/* Column 2: Voice Variants (Brother / Sister) */}
                <div className="control-col voice-variants-col">
                    <span className="col-label">Student Reciter Voices</span>
                    <div className="voice-badges-row">
                        {/* Brother Voice */}
                        <div className={`voice-pill ${hasMale ? 'ready' : 'missing'}`}>
                            <span className="voice-label">🧔 Brother:</span>
                            {hasMale ? (
                                <>
                                    <button
                                        className="btn-tiny-play"
                                        onClick={() => handleListen(item.id, 'main', null, 'male')}
                                        title="Play Brother voice"
                                    >
                                        🔊
                                    </button>
                                    <button
                                        className="btn-tiny-del"
                                        onClick={() => handleDelete(item.id, 'main', 'male')}
                                        title="Delete Brother voice"
                                    >
                                        ×
                                    </button>
                                </>
                            ) : (
                                <span className="voice-state">Not set</span>
                            )}
                        </div>

                        {/* Sister Voice */}
                        <div className={`voice-pill ${hasFemale ? 'ready' : 'missing'}`}>
                            <span className="voice-label">🧕 Sister:</span>
                            {hasFemale ? (
                                <>
                                    <button
                                        className="btn-tiny-play"
                                        onClick={() => handleListen(item.id, 'main', null, 'female')}
                                        title="Play Sister voice"
                                    >
                                        🔊
                                    </button>
                                    <button
                                        className="btn-tiny-del"
                                        onClick={() => handleDelete(item.id, 'main', 'female')}
                                        title="Delete Sister voice"
                                    >
                                        ×
                                    </button>
                                </>
                            ) : (
                                <span className="voice-state">Not set</span>
                            )}
                        </div>

                        {/* Voice Studio Button */}
                        {hasOriginal && (
                            <button
                                className="btn-voice-studio"
                                onClick={() => openVoiceStudio(item)}
                                title="Open Voice Studio to transform & preview"
                            >
                                🎛️ Voice Studio
                            </button>
                        )}
                    </div>
                </div>

                {/* Column 3: Explanation Audio */}
                <div className="control-col expl-col">
                    <span className="col-label">Explanation Audio</span>
                    <div className="btn-group">
                        <button className="btn-listen" onClick={() => handleListen(item.id, 'expl')}>🔊 Play</button>

                        {isExplRec ? (
                            <button className="btn-record stop" onClick={handleStopRecord}>⏹</button>
                        ) : (
                            <button className="btn-record alt" onClick={() => handleStartRecord(item.id, 'expl')}>
                                {hasExpl ? '🎤 Update' : '🎤 Explain'}
                            </button>
                        )}

                        {hasExpl && (
                            <button className="btn-delete" onClick={() => handleDelete(item.id, 'expl')}>🗑️</button>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="teacher-dashboard container">
            <header className="teacher-header">
                <button className="back-btn" onClick={onBack}>← Back to Dashboard</button>
                <h2>Teacher Audio & Voice Manager</h2>
                <p>
                    Record your recitation once with your exact Tajweed and timing. The voice converter creates
                    distinct <strong>Brother</strong> and <strong>Sister</strong> voices with zero loss of pronunciation.
                </p>

                {/* Teacher Base Identity Selector */}
                <div className="teacher-gender-card">
                    <span className="gender-card-label">I am recording recitation as:</span>
                    <div className="gender-btn-group">
                        <button
                            type="button"
                            className={`gender-btn ${teacherGender === TEACHER_BASE_GENDERS.MALE ? 'active' : ''}`}
                            onClick={() => handleGenderChange(TEACHER_BASE_GENDERS.MALE)}
                        >
                            🧔 Brother (Male Teacher)
                        </button>
                        <button
                            type="button"
                            className={`gender-btn ${teacherGender === TEACHER_BASE_GENDERS.FEMALE ? 'active' : ''}`}
                            onClick={() => handleGenderChange(TEACHER_BASE_GENDERS.FEMALE)}
                        >
                            🧕 Sister (Female Teacher)
                        </button>
                    </div>
                    <p className="gender-hint">
                        {teacherGender === TEACHER_BASE_GENDERS.MALE
                            ? "Male base selected: Sister's voice will be transformed (+5 semitones + feminine head formants)."
                            : "Female base selected: Brother's voice will be transformed (-5 semitones + masculine chest resonance)."}
                    </p>
                </div>
            </header>

            <div className="filter-container">
                <label>Select Section:</label>
                <select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)} className="section-filter">
                    <option value="all">All Sections</option>
                    {phrasesData.sections.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>

                <button
                    className="btn-batch-generate"
                    onClick={handleBatchGenerateAll}
                    disabled={isBatchProcessing}
                >
                    {isBatchProcessing ? '⏳ Generating...' : '⚡ Auto-Generate All Missing Voices'}
                </button>
            </div>

            <div className="recordings-list">
                {flattenPhrases().map(phrase => (
                    <div key={phrase.id} className="recording-card">
                        <div className="card-header">
                            <span className="section-tag">{phrase.sectionTitle}</span>
                            <h3 className="arabic-text-small">{phrase.arabic}</h3>
                            <p className="transliteration">{phrase.transliteration}</p>
                        </div>

                        {renderControls(phrase)}

                        {phrase.segments && (
                            <div className="segments-section">
                                <h4>Grouped Phrases</h4>
                                {phrase.segments.map(seg => (
                                    <div key={seg.id} className="segment-row">
                                        <span className="arabic-seg">{seg.arabic}</span>
                                        {renderControls(seg, true)}
                                    </div>
                                ))}
                            </div>
                        )}

                        {(() => {
                            const words = getPhraseWords(phrase);
                            if (words.length <= 1) return null;
                            return (
                                <div className="segments-section" style={{ marginTop: '12px' }}>
                                    <h4>Word-by-Word</h4>
                                    {words.map(w => (
                                        <div key={w.id} className="segment-row">
                                            <span className="arabic-seg">
                                                {w.arabic}
                                                {w.transliteration ? ` (${w.transliteration})` : ''}
                                            </span>
                                            {renderControls(w, true)}
                                        </div>
                                    ))}
                                </div>
                            );
                        })()}
                    </div>
                ))}

                {(selectedSection === 'all'
                    ? phrasesData.sections
                    : phrasesData.sections.filter(s => s.id === selectedSection)
                ).map(section => {
                    const linkedClips = getLinkedClipsForSection(section);
                    if (linkedClips.length === 0) return null;
                    return (
                        <div key={`${section.id}_linked`} className="recording-card">
                            <div className="card-header">
                                <span className="section-tag">{section.title} · Guided Repetition</span>
                                <h3 className="arabic-text-small">Linked &amp; Milestone Clips</h3>
                                <p className="transliteration">Record smooth continuous clips with zero pause between verses (optional — falls back to single phrases if empty).</p>
                            </div>
                            <div className="segments-section">
                                {linkedClips.map(clip => (
                                    <div key={clip.id} className="segment-row">
                                        <span className="arabic-seg">
                                            <strong>{clip.badge}</strong> — {clip.transliteration}
                                        </span>
                                        {renderControls(clip, true)}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ── VOICE STUDIO MODAL ────────────────────────────────────── */}
            {studioItem && (
                <div className="voice-studio-modal-backdrop" onClick={closeVoiceStudio}>
                    <div className="voice-studio-modal" onClick={e => e.stopPropagation()}>
                        <div className="studio-modal-header">
                            <div>
                                <span className="studio-tag">Voice Transformation Studio</span>
                                <h3>{studioItem.arabic}</h3>
                                <p className="studio-translit">{studioItem.transliteration}</p>
                            </div>
                            <button className="studio-close-btn" onClick={closeVoiceStudio}>✕</button>
                        </div>

                        <div className="studio-modal-body">
                            <div className="studio-notice-box">
                                <span className="material-symbols-outlined notice-icon">auto_fix_high</span>
                                <div className="notice-text">
                                    <strong>Pronunciation Guarantee:</strong>
                                    <p>
                                        Your exact Tajweed, vowels (Madd), stops (Waqf), breath, and syllable timing are
                                        preserved down to the millisecond. Only the vocal pitch and formant resonance change.
                                    </p>
                                </div>
                            </div>

                            {statusMessage && (
                                <div className="studio-status-banner">
                                    {isTransforming && <span className="spinner">⏳</span>}
                                    <span>{statusMessage}</span>
                                </div>
                            )}

                            {/* Audio Comparison & Control Cards */}
                            <div className="voice-cards-grid">
                                {/* 1. Original Recording */}
                                <div className="voice-card original">
                                    <div className="voice-card-header">
                                        <span className="voice-avatar">🎙️</span>
                                        <div>
                                            <h4>Original Recitation</h4>
                                            <span className="voice-sub">Recorded by you ({teacherGender === 'male' ? 'Brother' : 'Sister'})</span>
                                        </div>
                                    </div>
                                    <div className="voice-card-actions">
                                        <button
                                            className="btn-studio-action"
                                            onClick={() => handleListen(studioItem.id, 'main')}
                                        >
                                            🔊 Listen to Original
                                        </button>
                                    </div>
                                </div>

                                {/* 2. Brother's Voice Card */}
                                <div className={`voice-card brother ${recordingsStatus[`${studioItem.id}_male`] ? 'is-saved' : ''}`}>
                                    <div className="voice-card-header">
                                        <span className="voice-avatar">🧔</span>
                                        <div>
                                            <h4>Brother's Voice (Male)</h4>
                                            <span className="voice-sub">
                                                {recordingsStatus[`${studioItem.id}_male`] ? '✅ Saved on Server' : 'Not generated yet'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="voice-card-actions">
                                        <button
                                            className="btn-studio-action preview"
                                            onClick={() => handlePreviewVoice(VOICE_TYPES.BROTHER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            🔊 Preview Voice
                                        </button>
                                        <button
                                            className="btn-studio-action save"
                                            onClick={() => handleSaveTransformedVoice(VOICE_TYPES.BROTHER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            💾 Save Brother Voice
                                        </button>
                                    </div>
                                </div>

                                {/* 3. Sister's Voice Card */}
                                <div className={`voice-card sister ${recordingsStatus[`${studioItem.id}_female`] ? 'is-saved' : ''}`}>
                                    <div className="voice-card-header">
                                        <span className="voice-avatar">🧕</span>
                                        <div>
                                            <h4>Sister's Voice (Female)</h4>
                                            <span className="voice-sub">
                                                {recordingsStatus[`${studioItem.id}_female`] ? '✅ Saved on Server' : 'Not generated yet'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="voice-card-actions">
                                        <button
                                            className="btn-studio-action preview"
                                            onClick={() => handlePreviewVoice(VOICE_TYPES.SISTER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            🔊 Preview Voice
                                        </button>
                                        <button
                                            className="btn-studio-action save"
                                            onClick={() => handleSaveTransformedVoice(VOICE_TYPES.SISTER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            💾 Save Sister Voice
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* One-click Action to save both */}
                            <div className="studio-one-click-bar">
                                <button
                                    className="btn-generate-both"
                                    onClick={() => handleGenerateBothVoices()}
                                    disabled={isTransforming}
                                >
                                    ⚡ Generate & Save Both Voices for Students
                                </button>
                            </div>

                            {/* Fine-Tuning Pitch Section */}
                            <details className="studio-fine-tune-details">
                                <summary>Fine-Tune Pitch & Formants (Optional)</summary>
                                <div className="fine-tune-content">
                                    <label>
                                        Pitch Shift (Semitones): <strong>{customSemitones !== null ? `${customSemitones > 0 ? '+' : ''}${customSemitones} st` : 'Default Preset'}</strong>
                                    </label>
                                    <input
                                        type="range"
                                        min="-8"
                                        max="8"
                                        step="0.5"
                                        value={customSemitones !== null ? customSemitones : (teacherGender === 'male' ? 5 : -5)}
                                        onChange={(e) => setCustomSemitones(parseFloat(e.target.value))}
                                    />
                                    <div className="fine-tune-actions">
                                        <button
                                            type="button"
                                            onClick={() => setCustomSemitones(null)}
                                            className="btn-reset-pitch"
                                        >
                                            Reset to Natural Preset
                                        </button>
                                    </div>
                                </div>
                            </details>
                        </div>

                        <div className="studio-modal-footer">
                            <button className="btn-close-modal" onClick={closeVoiceStudio}>Done</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TeacherDashboard;
