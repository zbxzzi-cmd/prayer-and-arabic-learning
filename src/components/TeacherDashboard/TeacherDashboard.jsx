import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, {
    VOICE_TYPES,
    TEACHER_BASE_GENDERS
} from '../../services/VoiceTransformationService';
import phrasesData from '../../data/phrases.json';
import { getPhraseWords } from '../../utils/phraseBreakdown';
import { buildSectionLinks } from '../../utils/guidedLinks';
import { startWavRecordingSession } from '../../utils/wavRecorder';
import { listServerVisuals, getUniqueVisualEntries } from '../../utils/imageUpload';
import MissingImageDropBox from '../MissingImageDropBox/MissingImageDropBox';
import './TeacherDashboard.css';

const buildPhraseLookup = () => {
    const map = {};
    for (const section of phrasesData.sections) {
        for (const phrase of section.phrases) {
            map[phrase.id] = { ...phrase, sectionTitle: section.title, sectionId: section.id };
        }
    }
    return map;
};

const PHRASE_LOOKUP = buildPhraseLookup();

const formatModeBadges = (phrase) => {
    const badges = [];
    if (phrase.mode === 'simple') badges.push({ label: 'Simple', cls: 'is-simple' });
    else if (phrase.mode === 'full') badges.push({ label: 'Full', cls: 'is-full' });
    if (phrase.category === 'mustahab') badges.push({ label: 'Mustahab', cls: 'is-mustahab' });
    else if (phrase.category === 'wajib') badges.push({ label: 'Wajib', cls: 'is-wajib' });
    return badges;
};

const TeacherDashboard = ({ onBack }) => {
    const [selectedSection, setSelectedSection] = useState('all');
    const [inventory, setInventory] = useState({});
    const [inventoryNotice, setInventoryNotice] = useState('');
    const [isLoadingInventory, setIsLoadingInventory] = useState(true);
    const [recordingId, setRecordingId] = useState(null);
    const [currentMode, setCurrentMode] = useState(null); // 'main' | 'expl'
    const [teacherGender, setTeacherGender] = useState(() => VoiceTransformationService.getTeacherBaseGender());
    const [selectedLinkTrack, setSelectedLinkTrack] = useState({}); // { [sectionId]: trackKey }
    const recorderSessionRef = useRef(null);
    const stopTimerRef = useRef(null);
    const recordingMetaRef = useRef(null);
    const playbackAudioRef = useRef(null);

    // Voice Studio Modal State
    const [studioItem, setStudioItem] = useState(null);
    const [previewAudioUrl, setPreviewAudioUrl] = useState(null);
    const [isTransforming, setIsTransforming] = useState(false);
    const [customSemitones, setCustomSemitones] = useState(null);
    const [statusMessage, setStatusMessage] = useState('');

    // Auto-Generate Preview Modal State
    const [batchPreview, setBatchPreview] = useState(null);
    const [isBatchProcessing, setIsBatchProcessing] = useState(false);
    const [batchSummary, setBatchSummary] = useState(null);

    // Visual Assets Inventory (for collapsed Missing Images gallery)
    const [visualFiles, setVisualFiles] = useState([]);
    const [visualsLoaded, setVisualsLoaded] = useState(false);

    useEffect(() => {
        loadInventory();
        loadVisuals();
        const onVisualUpdate = (e) => {
            if (e.detail?.target === 'visuals' && e.detail?.filename) {
                if (e.detail?.url) {
                    setVisualFiles((prev) => (prev.includes(e.detail.filename) ? prev : [...prev, e.detail.filename]));
                } else {
                    setVisualFiles((prev) => prev.filter((f) => f !== e.detail.filename));
                }
            }
        };
        window.addEventListener('visual-image-updated', onVisualUpdate);
        return () => window.removeEventListener('visual-image-updated', onVisualUpdate);
    }, []);

    const loadVisuals = async () => {
        const res = await listServerVisuals();
        if (!res.error) {
            setVisualFiles(res.visuals || []);
        }
        setVisualsLoaded(true);
    };

    const missingVisuals = useMemo(() => {
        const allEntries = getUniqueVisualEntries(phrasesData.sections, visualFiles);
        return allEntries.filter((entry) => !entry.exists);
    }, [visualFiles]);

    useEffect(() => {
        return () => {
            if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
            if (recorderSessionRef.current) {
                recorderSessionRef.current.abort();
                recorderSessionRef.current = null;
            }
            if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
            if (playbackAudioRef.current) {
                playbackAudioRef.current.pause();
            }
        };
    }, [previewAudioUrl]);

    const loadInventory = async () => {
        setIsLoadingInventory(true);
        const result = await AudioManager.getDetailedInventory();
        setInventory(result.items || {});
        if (result.error && result.fromCache) {
            setInventoryNotice('Showing saved audio status because the server was unreachable.');
        } else if (result.error) {
            setInventoryNotice('Could not reach the local audio server (port 3001). Your files are safe on disk.');
        } else {
            setInventoryNotice('');
        }
        setIsLoadingInventory(false);
    };

    const getItemInfo = (id) => {
        const entry = inventory[id] || {};
        const explEntry = inventory[`${id}_expl`] || {};
        return {
            original: Boolean(entry.original),
            male: Boolean(entry.male),
            female: Boolean(entry.female),
            expl: Boolean(entry.expl || explEntry.original),
            originalGender: entry.originalGender || null,
            format: entry.format || null,
            formats: entry.formats || {},
        };
    };

    // Essential core summary (19 unique spoken phrases — excludes instructional cards & aliased duplicates)
    const summaryStats = useMemo(() => {
        const uniqueEssential = [];
        let instructionalCount = 0;
        let aliasCount = 0;

        for (const section of phrasesData.sections) {
            for (const phrase of section.phrases) {
                if (phrase.isInstructional) {
                    instructionalCount++;
                } else if (phrase.audioId) {
                    aliasCount++;
                } else {
                    uniqueEssential.push(phrase);
                }
            }
        }

        let recordedCount = 0;
        let brotherCount = 0;
        let sisterCount = 0;
        let bothVoicesCount = 0;
        const legacyWebmIds = [];

        for (const phrase of uniqueEssential) {
            const info = getItemInfo(phrase.id);
            const hasAny = info.original || info.male || info.female;
            if (hasAny) recordedCount++;
            if (info.male) brotherCount++;
            if (info.female) sisterCount++;
            if (info.male && info.female) bothVoicesCount++;
            if (info.format === 'webm') legacyWebmIds.push(phrase.id);
        }

        // Also flag any segment/word legacy WebM files
        let totalLegacyWebmFiles = 0;
        for (const [id, entry] of Object.entries(inventory)) {
            if (entry?.format === 'webm') {
                totalLegacyWebmFiles++;
                if (!id.endsWith('_expl')) continue;
            }
        }

        return {
            totalEssential: uniqueEssential.length,
            recordedCount,
            brotherCount,
            sisterCount,
            bothVoicesCount,
            instructionalCount,
            aliasCount,
            legacyWebmIds,
            totalLegacyWebmFiles,
            uniqueEssential,
        };
    }, [inventory]);

    // Build safe missing-only Auto-Generate plan
    const computeBatchPlan = () => {
        const jobs = [];
        const skippedAmbiguous = [];
        const webmInQueue = [];
        let skippedAliases = 0;
        let existingProtected = 0;

        for (const section of phrasesData.sections) {
            for (const phrase of section.phrases) {
                if (phrase.isInstructional) continue;
                const info = getItemInfo(phrase.id);
                const hasOwn = info.original || info.male || info.female;

                // Skip un-overridden aliased duplicates
                if (phrase.audioId && !hasOwn) {
                    skippedAliases++;
                    continue;
                }

                if (!info.original) continue;
                if (info.male) existingProtected++;
                if (info.female) existingProtected++;

                // Already has both variants — nothing to generate
                if (info.male && info.female) continue;

                const sourceGender = info.originalGender;
                if (sourceGender !== 'male' && sourceGender !== 'female') {
                    skippedAmbiguous.push({
                        id: phrase.id,
                        sectionTitle: section.title,
                        transliteration: phrase.transliteration,
                    });
                    continue;
                }

                const targets = [];
                if (sourceGender === 'female' && !info.male) targets.push('male');
                if (sourceGender === 'male' && !info.female) targets.push('female');
                if (targets.length === 0) continue;

                if (info.format === 'webm') {
                    webmInQueue.push(phrase.id);
                }

                jobs.push({
                    id: phrase.id,
                    sectionTitle: section.title,
                    transliteration: phrase.transliteration,
                    sourceGender,
                    targets,
                    format: info.format,
                });
            }
        }

        const maleToCreate = jobs.reduce((sum, j) => sum + (j.targets.includes('male') ? 1 : 0), 0);
        const femaleToCreate = jobs.reduce((sum, j) => sum + (j.targets.includes('female') ? 1 : 0), 0);

        return {
            jobs,
            maleToCreate,
            femaleToCreate,
            totalToCreate: maleToCreate + femaleToCreate,
            skippedAmbiguous,
            webmInQueue,
            skippedAliases,
            existingProtected,
        };
    };

    const handleOpenBatchPreview = () => {
        setBatchSummary(null);
        setBatchPreview(computeBatchPlan());
    };

    const handleExecuteBatch = async () => {
        if (!batchPreview || batchPreview.jobs.length === 0) {
            setBatchPreview(null);
            return;
        }
        setIsBatchProcessing(true);
        const plan = batchPreview;
        setBatchPreview(null);

        let created = 0;
        const failed = [];

        for (const job of plan.jobs) {
            try {
                const origBlob = await AudioManager.getRecording(job.id, null, { disableAlias: true });
                if (!origBlob) {
                    failed.push({ id: job.id, reason: 'Original recording could not be loaded' });
                    continue;
                }

                for (const targetKey of job.targets) {
                    try {
                        const targetVoice = targetKey === 'male' ? VOICE_TYPES.BROTHER : VOICE_TYPES.SISTER;
                        const result = await VoiceTransformationService.transformVoice(origBlob, {
                            targetVoice,
                            sourceGender: job.sourceGender,
                        });
                        const ok = await AudioManager.saveRecording(job.id, result.blob, targetKey);
                        if (result.url) URL.revokeObjectURL(result.url);
                        if (ok) created++;
                        else failed.push({ id: `${job.id} (${targetKey})`, reason: 'Server rejected upload' });
                    } catch (err) {
                        failed.push({
                            id: `${job.id} (${targetKey})`,
                            reason: err?.message || 'Could not decode or transform audio',
                        });
                    }
                }
            } catch (err) {
                failed.push({ id: job.id, reason: err?.message || 'Unexpected error' });
            }
        }

        await loadInventory();
        setIsBatchProcessing(false);
        setBatchSummary({ created, failed });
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
                    const naturalVoice = teacherGender === TEACHER_BASE_GENDERS.MALE ? 'male' : 'female';
                    await AudioManager.saveRecording(meta.id, audioBlob, null, { originalGender: naturalVoice });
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
                await loadInventory();
            }
        }, 250);
    };

    const handleListen = async (id, mode = 'main', voice = null, { allowAlias = false } = {}) => {
        try {
            const blob = mode === 'main'
                ? await AudioManager.getRecording(id, voice, { disableAlias: !allowAlias })
                : await AudioManager.getExplanation(id);

            if (!blob) {
                alert("No recording found yet for this clip.");
                return;
            }

            const el = playbackAudioRef.current;
            if (!el) return;
            if (el.dataset.objUrl) {
                URL.revokeObjectURL(el.dataset.objUrl);
            }
            const url = URL.createObjectURL(blob);
            el.dataset.objUrl = url;
            el.src = url;
            el.onended = () => {
                if (el.dataset.objUrl === url) {
                    URL.revokeObjectURL(url);
                    delete el.dataset.objUrl;
                }
            };
            await el.play();
        } catch (err) {
            console.error("Playback error:", err);
        }
    };

    const handleDelete = async (id, mode = 'main', voice = null, isCustomOverride = false) => {
        const label = voice ? `${voice === 'male' ? 'Brother' : 'Sister'} voice` : mode === 'expl' ? 'explanation' : 'recording';
        const extra = isCustomOverride && mode === 'main' && !voice
            ? ' Deleting your custom override will cleanly revert students back to the shared clip.'
            : '';
        if (!confirm(`Delete this ${label}?${extra}`)) return;
        if (mode === 'main') await AudioManager.deleteRecording(id, voice);
        else await AudioManager.deleteExplanation(id);
        await loadInventory();
    };

    // ── Voice Studio Actions ─────────────────────────────────────────

    const openVoiceStudio = (item) => {
        setStudioItem(item);
        setPreviewAudioUrl(null);
        setCustomSemitones(null);
        setStatusMessage('');
    };

    const closeVoiceStudio = () => {
        if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
        setStudioItem(null);
        setPreviewAudioUrl(null);
    };

    const getStudioSourceGender = (itemId) => {
        const info = getItemInfo(itemId);
        return info.originalGender || teacherGender;
    };

    const handlePreviewVoice = async (targetVoice, semitonesOverride = null) => {
        if (!studioItem) return;
        setIsTransforming(true);
        setStatusMessage(`Preparing ${targetVoice === VOICE_TYPES.BROTHER ? 'Brother' : 'Sister'} voice preview...`);

        try {
            const origBlob = await AudioManager.getRecording(studioItem.id, null, { disableAlias: true });
            if (!origBlob) {
                alert("Please record the original audio first before converting voice.");
                return;
            }
            const result = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice,
                sourceGender: getStudioSourceGender(studioItem.id),
                customSemitones: semitonesOverride !== null ? semitonesOverride : undefined,
            });
            if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
            setPreviewAudioUrl(result.url);

            const el = playbackAudioRef.current;
            if (el) {
                el.src = result.url;
                await el.play();
            }
            setStatusMessage(`Playing ${targetVoice === VOICE_TYPES.BROTHER ? "Brother's" : "Sister's"} voice preview — Tajweed & timing preserved.`);
        } catch (err) {
            console.error("Voice transformation failed:", err);
            setStatusMessage("Could not transform this clip (if it's a legacy WebM file, try re-recording in WAV).");
        } finally {
            setIsTransforming(false);
        }
    };

    const handleSaveTransformedVoice = async (targetVoice, semitonesOverride = null) => {
        if (!studioItem) return;
        setIsTransforming(true);
        setStatusMessage(`Saving ${targetVoice === VOICE_TYPES.BROTHER ? 'Brother' : 'Sister'} voice...`);

        try {
            const origBlob = await AudioManager.getRecording(studioItem.id, null, { disableAlias: true });
            if (!origBlob) {
                alert("Original recording not found.");
                return;
            }
            const result = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice,
                sourceGender: getStudioSourceGender(studioItem.id),
                customSemitones: semitonesOverride !== null ? semitonesOverride : undefined,
            });
            const voiceKey = targetVoice === VOICE_TYPES.BROTHER ? 'male' : 'female';
            const ok = await AudioManager.saveRecording(studioItem.id, result.blob, voiceKey);
            if (result.url) URL.revokeObjectURL(result.url);
            if (ok) {
                setStatusMessage(`Saved ${targetVoice === VOICE_TYPES.BROTHER ? "Brother's" : "Sister's"} voice.`);
                await loadInventory();
            } else {
                setStatusMessage("Failed to save voice to server.");
            }
        } catch (err) {
            console.error("Failed to save transformed voice:", err);
            setStatusMessage("Could not transform this clip (try re-recording in WAV if it's a legacy WebM file).");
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
            const origBlob = await AudioManager.getRecording(targetItem.id, null, { disableAlias: true });
            if (!origBlob) {
                alert("Please record the original audio first.");
                return;
            }
            const srcGender = getStudioSourceGender(targetItem.id);
            const brotherResult = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice: VOICE_TYPES.BROTHER,
                sourceGender: srcGender,
            });
            await AudioManager.saveRecording(targetItem.id, brotherResult.blob, 'male');
            if (brotherResult.url) URL.revokeObjectURL(brotherResult.url);

            const sisterResult = await VoiceTransformationService.transformVoice(origBlob, {
                targetVoice: VOICE_TYPES.SISTER,
                sourceGender: srcGender,
            });
            await AudioManager.saveRecording(targetItem.id, sisterResult.blob, 'female');
            if (sisterResult.url) URL.revokeObjectURL(sisterResult.url);

            setStatusMessage("Both Brother and Sister voice variants saved.");
            await loadInventory();
        } catch (err) {
            console.error("Failed to generate both voices:", err);
            setStatusMessage("Error generating voices — check if the original clip is a valid WAV recording.");
        } finally {
            setIsTransforming(false);
        }
    };

    const renderPrimaryControls = (item, { compact = false, isCustomOverride = false } = {}) => {
        const isRecordingThis = recordingId === item.id;
        const isMainRec = isRecordingThis && currentMode === 'main';
        const info = getItemInfo(item.id);
        const hasAny = info.original || info.male || info.female;

        return (
            <div className={`td-controls ${compact ? 'is-compact' : ''}`}>
                <div className="td-ctrl-group">
                    <div className="td-btn-row">
                        <button
                            type="button"
                            className="td-btn td-btn-play"
                            onClick={() => handleListen(item.id, 'main')}
                            disabled={!hasAny}
                            title={hasAny ? 'Play original recording' : 'Not recorded yet'}
                        >
                            <span className="material-symbols-outlined">play_arrow</span>
                            <span>Play</span>
                        </button>

                        {isMainRec ? (
                            <button type="button" className="td-btn td-btn-stop" onClick={handleStopRecord}>
                                <span className="material-symbols-outlined">stop</span>
                                <span>Stop</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="td-btn td-btn-record"
                                onClick={() => handleStartRecord(item.id, 'main')}
                            >
                                <span className="material-symbols-outlined">mic</span>
                                <span>{info.original ? 'Re-record' : 'Record'}</span>
                            </button>
                        )}

                        {info.original && (
                            <button
                                type="button"
                                className="td-icon-btn td-icon-delete"
                                onClick={() => handleDelete(item.id, 'main', null, isCustomOverride)}
                                title={isCustomOverride ? 'Delete override and revert to shared clip' : 'Delete original recording'}
                                aria-label="Delete recording"
                            >
                                <span className="material-symbols-outlined">delete_outline</span>
                            </button>
                        )}
                    </div>

                    {info.original && (
                        <div className="td-meta-pills">
                            {info.originalGender && (
                                <span className="td-meta-pill">
                                    Base: {info.originalGender === 'male' ? 'Brother' : 'Sister'}
                                </span>
                            )}
                            {info.format === 'webm' && (
                                <span
                                    className="td-meta-pill is-warn"
                                    title="Legacy WebM file saved as .wav — iOS Safari may struggle to play or transform it"
                                >
                                    Legacy WebM
                                </span>
                            )}
                            {info.format === 'wav' && (
                                <span className="td-meta-pill is-ok">PCM WAV</span>
                            )}
                        </div>
                    )}
                </div>

                <div className="td-voices-row">
                    <div className={`td-voice-pill ${info.male ? 'is-ready' : 'is-missing'}`}>
                        <span>Brother</span>
                        {info.male ? (
                            <>
                                <button
                                    type="button"
                                    className="td-tiny-btn"
                                    onClick={() => handleListen(item.id, 'main', 'male')}
                                    aria-label="Play Brother voice"
                                    title="Play Brother voice"
                                >
                                    <span className="material-symbols-outlined">volume_up</span>
                                </button>
                                <button
                                    type="button"
                                    className="td-tiny-btn is-del"
                                    onClick={() => handleDelete(item.id, 'main', 'male')}
                                    aria-label="Delete Brother voice"
                                    title="Delete Brother voice"
                                >
                                    <span className="material-symbols-outlined">close</span>
                                </button>
                            </>
                        ) : (
                            <span className="td-voice-missing">Missing</span>
                        )}
                    </div>

                    <div className={`td-voice-pill ${info.female ? 'is-ready' : 'is-missing'}`}>
                        <span>Sister</span>
                        {info.female ? (
                            <>
                                <button
                                    type="button"
                                    className="td-tiny-btn"
                                    onClick={() => handleListen(item.id, 'main', 'female')}
                                    aria-label="Play Sister voice"
                                    title="Play Sister voice"
                                >
                                    <span className="material-symbols-outlined">volume_up</span>
                                </button>
                                <button
                                    type="button"
                                    className="td-tiny-btn is-del"
                                    onClick={() => handleDelete(item.id, 'main', 'female')}
                                    aria-label="Delete Sister voice"
                                    title="Delete Sister voice"
                                >
                                    <span className="material-symbols-outlined">close</span>
                                </button>
                            </>
                        ) : (
                            <span className="td-voice-missing">Missing</span>
                        )}
                    </div>

                    {info.original && (
                        <button
                            type="button"
                            className="td-btn td-btn-studio"
                            onClick={() => openVoiceStudio(item)}
                        >
                            <span className="material-symbols-outlined">tune</span>
                            <span>Voice Studio</span>
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const renderExplanationControl = (item) => {
        const isExplRec = recordingId === item.id && currentMode === 'expl';
        const info = getItemInfo(item.id);

        return (
            <div className="td-expl-row">
                <div className="td-expl-info">
                    <span className="td-expl-label">
                        {info.expl ? 'Recorded explanation tip' : 'No explanation tip recorded'}
                    </span>
                    {info.expl && getItemInfo(`${item.id}_expl`).format === 'webm' && (
                        <span className="td-meta-pill is-warn">Legacy WebM</span>
                    )}
                </div>
                <div className="td-btn-row">
                    <button
                        type="button"
                        className="td-btn td-btn-play"
                        onClick={() => handleListen(item.id, 'expl')}
                        disabled={!info.expl}
                    >
                        <span className="material-symbols-outlined">play_arrow</span>
                        <span>Play</span>
                    </button>
                    {isExplRec ? (
                        <button type="button" className="td-btn td-btn-stop" onClick={handleStopRecord}>
                            <span className="material-symbols-outlined">stop</span>
                            <span>Stop</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="td-btn td-btn-secondary"
                            onClick={() => handleStartRecord(item.id, 'expl')}
                        >
                            <span className="material-symbols-outlined">mic</span>
                            <span>{info.expl ? 'Update' : 'Record tip'}</span>
                        </button>
                    )}
                    {info.expl && (
                        <button
                            type="button"
                            className="td-icon-btn td-icon-delete"
                            onClick={() => handleDelete(item.id, 'expl')}
                            aria-label="Delete explanation"
                        >
                            <span className="material-symbols-outlined">delete_outline</span>
                        </button>
                    )}
                </div>
            </div>
        );
    };

    const visibleSections = selectedSection === 'all'
        ? phrasesData.sections
        : phrasesData.sections.filter((s) => s.id === selectedSection);

    const progressPct = summaryStats.totalEssential > 0
        ? Math.round((summaryStats.recordedCount / summaryStats.totalEssential) * 100)
        : 0;

    return (
        <div className="td-page">
            {/* Shared inline DOM audio element for iOS Safari reliability */}
            <audio ref={playbackAudioRef} playsInline preload="auto" style={{ display: 'none' }} />

            <header className="td-header">
                <button type="button" className="td-back-btn" onClick={onBack}>
                    <span className="material-symbols-outlined">arrow_back</span>
                    <span>Back</span>
                </button>
                <div className="td-heading-block">
                    <h1>Teacher Audio &amp; Voice Manager</h1>
                    <p>
                        Record each essential phrase once. Optional breakdowns, explanations, and linked clips stay tucked away below.
                    </p>
                </div>
            </header>

            {/* Calm Essential Progress Summary */}
            <section className="td-summary-card" aria-label="Recording progress summary">
                <div className="td-summary-top">
                    <div>
                        <span className="td-eyebrow">Essential Core Recordings</span>
                        <h2 className="td-summary-title">
                            {isLoadingInventory ? 'Loading recordings…' : `${summaryStats.recordedCount} of ${summaryStats.totalEssential} Essential Clips Recorded`}
                        </h2>
                    </div>
                    <span className="td-summary-pct">{progressPct}%</span>
                </div>

                <div className="td-progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="td-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>

                <div className="td-summary-chips">
                    <span className="td-stat-chip">
                        <strong>{summaryStats.brotherCount}/{summaryStats.totalEssential}</strong> Brother ready
                    </span>
                    <span className="td-stat-chip">
                        <strong>{summaryStats.sisterCount}/{summaryStats.totalEssential}</strong> Sister ready
                    </span>
                    <span className="td-stat-chip is-muted">
                        {summaryStats.aliasCount} duplicates auto-reuse shared audio
                    </span>
                </div>

                {inventoryNotice && (
                    <div className="td-legacy-banner" role="alert">
                        <span className="material-symbols-outlined">cloud_off</span>
                        <div style={{ flex: 1 }}>
                            <strong>{inventoryNotice}</strong>
                            <p>Tap Refresh once the server is running to reload live recordings.</p>
                        </div>
                        <button type="button" className="td-btn td-btn-secondary" onClick={loadInventory}>
                            Refresh
                        </button>
                    </div>
                )}

                {summaryStats.legacyWebmIds.length > 0 && (
                    <div className="td-legacy-banner" role="note">
                        <span className="material-symbols-outlined">warning</span>
                        <div>
                            <strong>{summaryStats.legacyWebmIds.length} essential clip{summaryStats.legacyWebmIds.length === 1 ? '' : 's'} use legacy WebM format</strong>
                            <p>
                                Older recordings ({summaryStats.legacyWebmIds.join(', ')}) are WebM containers saved as <code>.wav</code>. iOS Safari may struggle with them — re-recording saves clean PCM WAV.
                            </p>
                        </div>
                    </div>
                )}
            </section>

            {/* Teacher Base Voice Identity */}
            <section className="td-identity-card">
                <span className="td-eyebrow">I am recording new clips as</span>
                <div className="td-segmented" role="radiogroup" aria-label="Teacher recording voice">
                    <button
                        type="button"
                        role="radio"
                        aria-checked={teacherGender === TEACHER_BASE_GENDERS.MALE}
                        className={`td-seg-btn ${teacherGender === TEACHER_BASE_GENDERS.MALE ? 'active' : ''}`}
                        onClick={() => handleGenderChange(TEACHER_BASE_GENDERS.MALE)}
                    >
                        Brother (Male)
                    </button>
                    <button
                        type="button"
                        role="radio"
                        aria-checked={teacherGender === TEACHER_BASE_GENDERS.FEMALE}
                        className={`td-seg-btn ${teacherGender === TEACHER_BASE_GENDERS.FEMALE ? 'active' : ''}`}
                        onClick={() => handleGenderChange(TEACHER_BASE_GENDERS.FEMALE)}
                    >
                        Sister (Female)
                    </button>
                </div>
                <p className="td-identity-hint">
                    Saved automatically with each new recording so Brother &amp; Sister variants never get mixed up.
                </p>
            </section>

            {/* Section Filter & Safe Auto-Generate */}
            <div className="td-toolbar">
                <label className="td-filter-field">
                    <span>Section</span>
                    <select
                        value={selectedSection}
                        onChange={(e) => setSelectedSection(e.target.value)}
                        className="td-select"
                    >
                        <option value="all">All Sections ({phrasesData.sections.length})</option>
                        {phrasesData.sections.map((s) => (
                            <option key={s.id} value={s.id}>{s.title}</option>
                        ))}
                    </select>
                </label>

                <button
                    type="button"
                    className="td-btn td-btn-primary td-batch-btn"
                    onClick={handleOpenBatchPreview}
                    disabled={isBatchProcessing || isLoadingInventory}
                >
                    <span className="material-symbols-outlined">auto_awesome</span>
                    <span>{isBatchProcessing ? 'Generating…' : 'Auto-Generate Missing Voices'}</span>
                </button>
            </div>

            {batchSummary && (
                <div className={`td-result-banner ${batchSummary.failed.length > 0 ? 'has-issues' : 'is-ok'}`}>
                    <div>
                        <strong>
                            Generated {batchSummary.created} missing voice clip{batchSummary.created === 1 ? '' : 's'}
                            {batchSummary.failed.length > 0 ? ` · ${batchSummary.failed.length} skipped due to error` : ''}
                        </strong>
                        {batchSummary.failed.length > 0 && (
                            <ul className="td-result-list">
                                {batchSummary.failed.map((f, idx) => (
                                    <li key={idx}><code>{f.id}</code>: {f.reason}</li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <button type="button" className="td-icon-btn" onClick={() => setBatchSummary(null)} aria-label="Dismiss summary">
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>
            )}

            {/* Collapsed Missing Images Gallery (Superadmin-only) */}
            {visualsLoaded && (
                <details className="td-card td-card-links td-missing-images-card">
                    <summary className="td-links-summary">
                        <div>
                            <span className="td-eyebrow">Visual Assets · Optional</span>
                            <h3>
                                {missingVisuals.length > 0
                                    ? `Missing Images (${missingVisuals.length})`
                                    : 'All Phrase Images Uploaded'}
                            </h3>
                        </div>
                        <span className="td-acc-right">
                            <span className={`td-acc-count ${missingVisuals.length === 0 ? 'has-some' : ''}`}>
                                {missingVisuals.length > 0 ? `${missingVisuals.length} missing` : 'Complete'}
                            </span>
                            <span className="material-symbols-outlined td-chevron">expand_more</span>
                        </span>
                    </summary>

                    <div className="td-links-body">
                        {missingVisuals.length === 0 ? (
                            <p className="td-links-hint">
                                Every visual referenced in your prayer sections is saved on disk in <code>public/assets/visuals/</code>.
                            </p>
                        ) : (
                            <>
                                <p className="td-links-hint">
                                    Drop any PNG, JPG, or WebP here. Each image is resized to a lightweight PNG (max 1024px) and saved straight to <code>public/assets/visuals/</code> so it appears everywhere — even offline.
                                </p>
                                <div className="td-missing-images-grid">
                                    {missingVisuals.map((entry) => (
                                        <div key={entry.filename} className="td-missing-image-tile">
                                            <div className="td-missing-image-meta">
                                                <span className="td-missing-image-sections">
                                                    {entry.sectionTitles.join(' · ')}
                                                </span>
                                                <span className="td-missing-image-used">
                                                    Used by {entry.phraseIds.length} phrase{entry.phraseIds.length === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <MissingImageDropBox
                                                targetPath={entry.path}
                                                filename={entry.filename}
                                                description={entry.description}
                                                onUploaded={() => {
                                                    setVisualFiles((prev) =>
                                                        prev.includes(entry.filename) ? prev : [...prev, entry.filename]
                                                    );
                                                }}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </details>
            )}

            {/* Sections List */}
            <div className="td-sections-stack">
                {visibleSections.map((section) => {
                    const spokenPhrases = section.phrases.filter((p) => !p.isInstructional);
                    const hiddenInstructional = section.phrases.filter((p) => p.isInstructional);
                    const linkTracks = buildSectionLinks(section);
                    const activeTrackKey = selectedLinkTrack[section.id] || linkTracks[0]?.key;
                    const activeTrack = linkTracks.find((t) => t.key === activeTrackKey) || linkTracks[0];
                    const totalLinkClips = linkTracks.reduce((sum, t) => sum + t.clips.length, 0);
                    const recordedLinkClips = linkTracks.reduce(
                        (sum, t) => sum + t.clips.filter((c) => {
                            const ci = getItemInfo(c.id);
                            return ci.original || ci.male || ci.female;
                        }).length,
                        0
                    );

                    return (
                        <section key={section.id} className="td-section-block">
                            <div className="td-section-heading">
                                <h2>{section.title}</h2>
                                {hiddenInstructional.length > 0 && (
                                    <span className="td-hidden-note">
                                        {hiddenInstructional.length} instructional card{hiddenInstructional.length === 1 ? '' : 's'} hidden
                                    </span>
                                )}
                            </div>

                            {spokenPhrases.map((phrase) => {
                                const canonicalId = phrase.audioId || null;
                                const canonicalPhrase = canonicalId ? PHRASE_LOOKUP[canonicalId] : null;
                                const info = getItemInfo(phrase.id);
                                const hasOwn = info.original || info.male || info.female;
                                const isAliasRow = Boolean(canonicalId);
                                const segments = phrase.segments || [];
                                const words = getPhraseWords(phrase);
                                const segRecorded = segments.filter((sg) => {
                                    const si = getItemInfo(sg.id);
                                    return si.original || si.male || si.female;
                                }).length;
                                const wordRecorded = words.filter((w) => {
                                    const wi = getItemInfo(w.id);
                                    return wi.original || wi.male || wi.female;
                                }).length;
                                const modeBadges = formatModeBadges(phrase);

                                // Compact Shared-Audio Row for Un-Overridden Duplicates
                                if (isAliasRow && !hasOwn) {
                                    const canonicalInfo = getItemInfo(canonicalId);
                                    const canonicalReady = canonicalInfo.original || canonicalInfo.male || canonicalInfo.female;
                                    return (
                                        <article key={phrase.id} className="td-card td-card-alias">
                                            <div className="td-alias-top">
                                                <div className="td-alias-text">
                                                    <div className="td-badge-row">
                                                        <span className="td-alias-pill">
                                                            <span className="material-symbols-outlined">link</span>
                                                            Reuses <code>{canonicalId}</code>
                                                        </span>
                                                        {modeBadges.map((b) => (
                                                            <span key={b.label} className={`td-mode-pill ${b.cls}`}>{b.label}</span>
                                                        ))}
                                                    </div>
                                                    <p className="td-arabic-sm" dir="rtl">{phrase.arabic}</p>
                                                    <p className="td-translit-sm">{phrase.transliteration}</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="td-btn td-btn-play"
                                                    onClick={() => handleListen(phrase.id, 'main', null, { allowAlias: true })}
                                                    disabled={!canonicalReady}
                                                    title={canonicalPhrase ? `Plays ${canonicalPhrase.sectionTitle} (${canonicalId})` : `Plays ${canonicalId}`}
                                                >
                                                    <span className="material-symbols-outlined">play_arrow</span>
                                                    <span>Play</span>
                                                </button>
                                            </div>

                                            <details className="td-accordion td-accordion-subtle">
                                                <summary className="td-accordion-summary">
                                                    <span>Record a custom version instead</span>
                                                    <span className="material-symbols-outlined td-chevron">expand_more</span>
                                                </summary>
                                                <div className="td-accordion-body">
                                                    {renderPrimaryControls(phrase, { compact: true, isCustomOverride: true })}
                                                </div>
                                            </details>
                                        </article>
                                    );
                                }

                                // Regular Essential Card (or Custom-Overridden Duplicate)
                                return (
                                    <article key={phrase.id} className="td-card">
                                        <div className="td-card-header">
                                            <div className="td-badge-row">
                                                {isAliasRow && (
                                                    <span className="td-alias-pill is-override">
                                                        Custom override (replaces <code>{canonicalId}</code>)
                                                    </span>
                                                )}
                                                {modeBadges.map((b) => (
                                                    <span key={b.label} className={`td-mode-pill ${b.cls}`}>{b.label}</span>
                                                ))}
                                                <code className="td-id-tag">{phrase.id}</code>
                                            </div>
                                            <h3 className="td-arabic" dir="rtl">{phrase.arabic}</h3>
                                            <p className="td-translit">{phrase.transliteration}</p>
                                        </div>

                                        {renderPrimaryControls(phrase, { isCustomOverride: isAliasRow })}

                                        {/* Collapsed Optional Extras */}
                                        <div className="td-accordions-group">
                                            {segments.length > 0 && (
                                                <details className="td-accordion">
                                                    <summary className="td-accordion-summary">
                                                        <span className="td-acc-title">Grouped Phrases</span>
                                                        <span className="td-acc-right">
                                                            <span className={`td-acc-count ${segRecorded > 0 ? 'has-some' : ''}`}>
                                                                {segRecorded}/{segments.length} recorded
                                                            </span>
                                                            <span className="material-symbols-outlined td-chevron">expand_more</span>
                                                        </span>
                                                    </summary>
                                                    <div className="td-accordion-body">
                                                        {segments.map((seg) => (
                                                            <div key={seg.id} className="td-sub-row">
                                                                <div className="td-sub-text">
                                                                    <span className="td-arabic-sm" dir="rtl">{seg.arabic}</span>
                                                                    <span className="td-translit-xs">{seg.transliteration}</span>
                                                                </div>
                                                                {renderPrimaryControls(seg, { compact: true })}
                                                                <details className="td-accordion td-accordion-nested">
                                                                    <summary className="td-accordion-summary">
                                                                        <span>Explanation tip</span>
                                                                        <span className={`td-acc-count ${getItemInfo(seg.id).expl ? 'has-some' : ''}`}>
                                                                            {getItemInfo(seg.id).expl ? 'Recorded' : 'Optional'}
                                                                        </span>
                                                                    </summary>
                                                                    <div className="td-accordion-body">
                                                                        {renderExplanationControl(seg)}
                                                                    </div>
                                                                </details>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </details>
                                            )}

                                            {words.length > 1 && (
                                                <details className="td-accordion">
                                                    <summary className="td-accordion-summary">
                                                        <span className="td-acc-title">Word-by-Word</span>
                                                        <span className="td-acc-right">
                                                            <span className={`td-acc-count ${wordRecorded > 0 ? 'has-some' : ''}`}>
                                                                {wordRecorded}/{words.length} recorded
                                                            </span>
                                                            <span className="material-symbols-outlined td-chevron">expand_more</span>
                                                        </span>
                                                    </summary>
                                                    <div className="td-accordion-body">
                                                        {words.map((w) => (
                                                            <div key={w.id} className="td-sub-row">
                                                                <div className="td-sub-text">
                                                                    <span className="td-arabic-sm" dir="rtl">{w.arabic}</span>
                                                                    {w.transliteration && (
                                                                        <span className="td-translit-xs">{w.transliteration}</span>
                                                                    )}
                                                                </div>
                                                                {renderPrimaryControls(w, { compact: true })}
                                                                {getItemInfo(w.id).expl && (
                                                                    <div className="td-expl-inline">
                                                                        {renderExplanationControl(w)}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </details>
                                            )}

                                            <details className="td-accordion">
                                                <summary className="td-accordion-summary">
                                                    <span className="td-acc-title">Explanation Audio</span>
                                                    <span className="td-acc-right">
                                                        <span className={`td-acc-count ${info.expl ? 'has-some' : ''}`}>
                                                            {info.expl ? 'Recorded' : 'Optional'}
                                                        </span>
                                                        <span className="material-symbols-outlined td-chevron">expand_more</span>
                                                    </span>
                                                </summary>
                                                <div className="td-accordion-body">
                                                    {renderExplanationControl(phrase)}
                                                </div>
                                            </details>
                                        </div>
                                    </article>
                                );
                            })}

                            {/* Mode-Accurate Linked & Milestone Clips Accordion */}
                            {linkTracks.length > 0 && activeTrack && (
                                <details className="td-card td-card-links">
                                    <summary className="td-links-summary">
                                        <div>
                                            <span className="td-eyebrow">Guided Repetition · Optional</span>
                                            <h3>Linked &amp; Milestone Clips</h3>
                                        </div>
                                        <span className="td-acc-right">
                                            <span className={`td-acc-count ${recordedLinkClips > 0 ? 'has-some' : ''}`}>
                                                {recordedLinkClips}/{totalLinkClips} recorded
                                            </span>
                                            <span className="material-symbols-outlined td-chevron">expand_more</span>
                                        </span>
                                    </summary>

                                    <div className="td-links-body">
                                        <p className="td-links-hint">
                                            Smooth zero-pause clips between phrases. Guided Repetition automatically chains single recordings if these are empty.
                                        </p>

                                        {linkTracks.length > 1 && (
                                            <div className="td-track-tabs" role="tablist" aria-label={`${section.title} prayer mode tracks`}>
                                                {linkTracks.map((track) => (
                                                    <button
                                                        key={track.key}
                                                        type="button"
                                                        role="tab"
                                                        aria-selected={track.key === activeTrack.key}
                                                        className={`td-track-tab ${track.key === activeTrack.key ? 'active' : ''}`}
                                                        onClick={() => setSelectedLinkTrack((prev) => ({ ...prev, [section.id]: track.key }))}
                                                    >
                                                        {track.label} ({track.clips.length})
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {activeTrack.clips.map((clip) => (
                                            <div key={clip.id} className="td-sub-row">
                                                <div className="td-sub-text">
                                                    <span className="td-link-badge">{clip.badge}</span>
                                                    <span className="td-translit-xs">{clip.transliteration}</span>
                                                </div>
                                                {renderPrimaryControls(clip, { compact: true })}
                                            </div>
                                        ))}
                                    </div>
                                </details>
                            )}
                        </section>
                    );
                })}
            </div>

            {/* ── AUTO-GENERATE PREVIEW & CONFIRM MODAL ─────────────────── */}
            {batchPreview && (
                <div className="td-modal-backdrop" onClick={() => setBatchPreview(null)}>
                    <div className="td-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="td-batch-title">
                        <div className="td-modal-header">
                            <div>
                                <span className="td-eyebrow">Safe Batch Preview</span>
                                <h3 id="td-batch-title">Auto-Generate Missing Voices</h3>
                            </div>
                            <button type="button" className="td-icon-btn" onClick={() => setBatchPreview(null)} aria-label="Close">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="td-modal-body">
                            <div className="td-preview-stats">
                                <div className="td-preview-stat">
                                    <strong>{batchPreview.maleToCreate}</strong>
                                    <span>Brother clips to create</span>
                                </div>
                                <div className="td-preview-stat">
                                    <strong>{batchPreview.femaleToCreate}</strong>
                                    <span>Sister clips to create</span>
                                </div>
                                <div className="td-preview-stat is-safe">
                                    <strong>0</strong>
                                    <span>Existing clips overwritten</span>
                                </div>
                            </div>

                            <p className="td-modal-note">
                                Protects all <strong>{batchPreview.existingProtected}</strong> existing voice clips and skips{' '}
                                <strong>{batchPreview.skippedAliases}</strong> shared-audio duplicate{batchPreview.skippedAliases === 1 ? '' : 's'} with no custom override.
                            </p>

                            {batchPreview.webmInQueue.length > 0 && (
                                <div className="td-legacy-banner">
                                    <span className="material-symbols-outlined">warning</span>
                                    <div>
                                        <strong>{batchPreview.webmInQueue.length} legacy WebM clip{batchPreview.webmInQueue.length === 1 ? '' : 's'} in queue</strong>
                                        <p>
                                            Each clip runs safely inside its own error handler — if any legacy file fails to decode, it will be skipped and reported cleanly.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {batchPreview.skippedAmbiguous.length > 0 && (
                                <div className="td-ambiguous-box">
                                    <strong>Skipped — source gender unknown ({batchPreview.skippedAmbiguous.length})</strong>
                                    <p>Open Voice Studio or re-record these so we never guess their pitch shift:</p>
                                    <ul>
                                        {batchPreview.skippedAmbiguous.map((item) => (
                                            <li key={item.id}><code>{item.id}</code> — {item.transliteration}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {batchPreview.totalToCreate === 0 && (
                                <p className="td-modal-empty">
                                    Nothing missing to generate right now! Every recorded clip with a known base voice already has both variants.
                                </p>
                            )}
                        </div>

                        <div className="td-modal-footer">
                            <button type="button" className="td-btn td-btn-secondary" onClick={() => setBatchPreview(null)}>
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="td-btn td-btn-primary"
                                onClick={handleExecuteBatch}
                                disabled={batchPreview.totalToCreate === 0}
                            >
                                Generate {batchPreview.totalToCreate} Clip{batchPreview.totalToCreate === 1 ? '' : 's'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── VOICE STUDIO MODAL ────────────────────────────────────── */}
            {studioItem && (
                <div className="td-modal-backdrop" onClick={closeVoiceStudio}>
                    <div className="td-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="td-studio-title">
                        <div className="td-modal-header">
                            <div>
                                <span className="td-eyebrow">Voice Transformation Studio</span>
                                <h3 id="td-studio-title" className="td-arabic-modal" dir="rtl">{studioItem.arabic}</h3>
                                <p className="td-translit-sm">{studioItem.transliteration}</p>
                            </div>
                            <button type="button" className="td-icon-btn" onClick={closeVoiceStudio} aria-label="Close">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="td-modal-body">
                            <div className="td-modal-note-box">
                                <span className="material-symbols-outlined">verified</span>
                                <p>
                                    Your exact Tajweed, Madd, stops, and timing stay intact — only pitch and vocal resonance shift. Base voice:{' '}
                                    <strong>{getStudioSourceGender(studioItem.id) === 'male' ? 'Brother (Male)' : 'Sister (Female)'}</strong>.
                                </p>
                            </div>

                            {statusMessage && (
                                <div className="td-status-banner">{statusMessage}</div>
                            )}

                            <div className="td-studio-cards">
                                <div className="td-studio-card">
                                    <div>
                                        <h4>Original Recording</h4>
                                        <span>{getItemInfo(studioItem.id).format === 'webm' ? 'Legacy WebM' : 'PCM WAV'}</span>
                                    </div>
                                    <button type="button" className="td-btn td-btn-play" onClick={() => handleListen(studioItem.id, 'main')}>
                                        <span className="material-symbols-outlined">play_arrow</span>
                                        <span>Listen</span>
                                    </button>
                                </div>

                                <div className={`td-studio-card ${getItemInfo(studioItem.id).male ? 'is-saved' : ''}`}>
                                    <div>
                                        <h4>Brother&apos;s Voice</h4>
                                        <span>{getItemInfo(studioItem.id).male ? 'Saved' : 'Not saved yet'}</span>
                                    </div>
                                    <div className="td-btn-row">
                                        <button
                                            type="button"
                                            className="td-btn td-btn-secondary"
                                            onClick={() => handlePreviewVoice(VOICE_TYPES.BROTHER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            Preview
                                        </button>
                                        <button
                                            type="button"
                                            className="td-btn td-btn-primary"
                                            onClick={() => handleSaveTransformedVoice(VOICE_TYPES.BROTHER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            Save
                                        </button>
                                    </div>
                                </div>

                                <div className={`td-studio-card ${getItemInfo(studioItem.id).female ? 'is-saved' : ''}`}>
                                    <div>
                                        <h4>Sister&apos;s Voice</h4>
                                        <span>{getItemInfo(studioItem.id).female ? 'Saved' : 'Not saved yet'}</span>
                                    </div>
                                    <div className="td-btn-row">
                                        <button
                                            type="button"
                                            className="td-btn td-btn-secondary"
                                            onClick={() => handlePreviewVoice(VOICE_TYPES.SISTER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            Preview
                                        </button>
                                        <button
                                            type="button"
                                            className="td-btn td-btn-primary"
                                            onClick={() => handleSaveTransformedVoice(VOICE_TYPES.SISTER, customSemitones)}
                                            disabled={isTransforming}
                                        >
                                            Save
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="td-btn td-btn-primary td-btn-full"
                                onClick={() => handleGenerateBothVoices()}
                                disabled={isTransforming}
                            >
                                Save Both Brother &amp; Sister Voices
                            </button>

                            <details className="td-accordion">
                                <summary className="td-accordion-summary">
                                    <span>Fine-tune pitch (optional)</span>
                                    <span className="material-symbols-outlined td-chevron">expand_more</span>
                                </summary>
                                <div className="td-accordion-body">
                                    <label className="td-range-label">
                                        Pitch shift:{' '}
                                        <strong>
                                            {customSemitones !== null
                                                ? `${customSemitones > 0 ? '+' : ''}${customSemitones} semitones`
                                                : 'Natural preset'}
                                        </strong>
                                    </label>
                                    <input
                                        type="range"
                                        min="-8"
                                        max="8"
                                        step="0.5"
                                        value={customSemitones !== null ? customSemitones : (getStudioSourceGender(studioItem.id) === 'male' ? 5 : -5)}
                                        onChange={(e) => setCustomSemitones(parseFloat(e.target.value))}
                                        className="td-range"
                                    />
                                    <button type="button" className="td-btn td-btn-secondary" onClick={() => setCustomSemitones(null)}>
                                        Reset preset
                                    </button>
                                </div>
                            </details>
                        </div>

                        <div className="td-modal-footer">
                            <button type="button" className="td-btn td-btn-primary" onClick={closeVoiceStudio}>Done</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TeacherDashboard;
