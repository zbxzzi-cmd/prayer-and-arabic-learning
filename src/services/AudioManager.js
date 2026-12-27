import VoiceTransformationService, { VOICE_TYPES } from './VoiceTransformationService';
import AuthService from './AuthService';
import phrasesData from '../data/phrases.json';

function normalizeVoice(voice) {
    if (!voice) return null;
    const v = String(voice).toLowerCase();
    if (v === 'brother' || v === 'male') return 'male';
    if (v === 'sister' || v === 'female') return 'female';
    return null;
}

// Build canonical shared-audio alias map from phrases.json (recitation only, never _expl)
const PHRASE_AUDIO_ALIAS_MAP = {};
for (const section of phrasesData.sections || []) {
    for (const phrase of section.phrases || []) {
        if (phrase?.id && phrase?.audioId && phrase.audioId !== phrase.id) {
            PHRASE_AUDIO_ALIAS_MAP[phrase.id] = phrase.audioId;
        }
    }
}

export function getCanonicalAudioId(phraseId) {
    if (!phraseId || String(phraseId).endsWith('_expl')) return null;
    return PHRASE_AUDIO_ALIAS_MAP[phraseId] || null;
}

function clearCachedMeta(phraseId) {
    try {
        for (const key of ['raw', 'male', 'female']) {
            localStorage.removeItem(`salat-audio-meta-${phraseId}-${key}`);
        }
    } catch {
        // Ignore storage errors
    }
}

async function checkSingleRecordingDetails(phraseId, voiceNorm = null) {
    const cacheKey = `salat-audio-meta-${phraseId}-${voiceNorm || 'raw'}`;

    try {
        const query = voiceNorm ? `?voice=${voiceNorm}` : '';
        const url = `/api/check-audio/${phraseId}${query}`;
        const response = await fetch(url);
        if (response.ok) {
            const data = await response.json();
            try {
                localStorage.setItem(cacheKey, JSON.stringify(data));
            } catch {
                // Ignore storage quota errors
            }
            return data;
        }
    } catch (err) {
        console.warn("Check details network fallback (offline/server unavailable):", err?.message || err);
    }

    // Offline / server-unreachable fallback: 1) cached metadata, 2) Cache API match on known filenames
    try {
        const cachedMetaRaw = localStorage.getItem(cacheKey);
        if (cachedMetaRaw) {
            const parsed = JSON.parse(cachedMetaRaw);
            if (parsed?.exists && parsed?.url) return parsed;
        }
    } catch {
        // Ignore malformed localStorage entry
    }

    const candidateUrls = voiceNorm
        ? [
            { url: `/custom_audio/rec_${phraseId}_${voiceNorm}.wav`, isFallback: false },
            { url: `/custom_audio/rec_${phraseId}.wav`, isFallback: true },
          ]
        : [
            { url: `/custom_audio/rec_${phraseId}.wav`, isFallback: false },
            { url: `/custom_audio/rec_${phraseId}_female.wav`, isFallback: true },
            { url: `/custom_audio/rec_${phraseId}_male.wav`, isFallback: true },
          ];

    if (typeof caches !== 'undefined') {
        for (const cand of candidateUrls) {
            try {
                const match = await caches.match(cand.url);
                if (match && match.ok) {
                    return {
                        exists: true,
                        url: cand.url,
                        isFallback: cand.isFallback,
                        availableVoices: {
                            original: cand.isFallback,
                            male: voiceNorm === 'male' && !cand.isFallback,
                            female: voiceNorm === 'female' && !cand.isFallback,
                        },
                    };
                }
            } catch {
                // Ignore Cache API errors
            }
        }
    }

    // Last offline/static-dist fallback: probe static/precached /custom_audio/* directly
    for (const cand of candidateUrls) {
        try {
            const probeRes = await fetch(cand.url, { method: 'HEAD' });
            const contentType = (probeRes.headers.get('content-type') || '').toLowerCase();
            if (probeRes.ok && !contentType.includes('text/html')) {
                return {
                    exists: true,
                    url: cand.url,
                    isFallback: cand.isFallback,
                    availableVoices: {
                        original: cand.isFallback,
                        male: voiceNorm === 'male' && !cand.isFallback,
                        female: voiceNorm === 'female' && !cand.isFallback,
                    },
                };
            }
        } catch {
            // Offline and not cached — continue checking next candidate
        }
    }

    return { exists: false, availableVoices: { original: false, male: false, female: false } };
}

const INVENTORY_CACHE_KEY = 'salat-audio-inventory-cache';

function parseLegacyInventoryFiles(files) {
    const items = {};
    for (const file of files || []) {
        const match = String(file || '').match(/^rec_(.+?)(?:_(male|female|expl))?\.[^.]+$/i);
        if (!match) continue;
        const baseId = match[1];
        const slot = match[2] ? match[2].toLowerCase() : 'original';
        if (!items[baseId]) {
            items[baseId] = {
                original: false,
                male: false,
                female: false,
                expl: false,
                originalGender: null,
                format: null,
                formats: {},
            };
        }
        items[baseId][slot] = true;
    }
    for (const info of Object.values(items)) {
        if (info.female && !info.male) info.originalGender = 'female';
        else if (info.male && !info.female) info.originalGender = 'male';
    }
    return items;
}

export const AudioManager = {
    getCanonicalAudioId,

    // Save to Backend (supports voice: 'male' | 'female' | null, options.originalGender)
    saveRecording: async (phraseId, audioBlob, voice = null, options = {}) => {
        try {
            if (!(audioBlob instanceof Blob)) {
                throw new Error("Invalid audio data");
            }

            const voiceNorm = normalizeVoice(voice);
            const filename = voiceNorm ? `rec_${phraseId}_${voiceNorm}.wav` : `rec_${phraseId}.wav`;

            const formData = new FormData();
            formData.append('audio', audioBlob, filename);
            if (!voiceNorm && options?.originalGender) {
                formData.append('originalGender', options.originalGender);
            }

            const token = AuthService.getToken();
            const response = await fetch('/api/save-audio', {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: formData
            });

            if (response.ok) {
                clearCachedMeta(phraseId);
                console.log(`Saved recording for ${phraseId} [voice: ${voiceNorm || 'original'}]`);
                return true;
            } else {
                console.error("Server save failed", await response.text());
                return false;
            }
        } catch (err) {
            console.error("Save failed (Backend):", err);
            return false;
        }
    },

    // Check recording info including available voices + canonical shared-audio alias fallback
    // (Own recording ALWAYS wins over alias — never mixes voices across own & canonical clips, and never aliases _expl)
    getRecordingDetails: async (phraseId, voice = null, options = {}) => {
        const voiceNorm = voice === null ? null : normalizeVoice(voice);
        const own = await checkSingleRecordingDetails(phraseId, voiceNorm);
        if (own?.exists) {
            return own;
        }

        if (!options?.disableAlias) {
            const aliasId = getCanonicalAudioId(phraseId);
            if (aliasId) {
                const aliased = await checkSingleRecordingDetails(aliasId, voiceNorm);
                if (aliased?.exists) {
                    return {
                        ...aliased,
                        isAliased: true,
                        resolvedFromId: aliasId,
                    };
                }
            }
        }

        return own;
    },

    // Get Audio Blob from Backend (with offline cache/fallback & canonical alias via getRecordingDetails)
    getRecording: async (phraseId, voice = null, options = {}) => {
        try {
            const data = await AudioManager.getRecordingDetails(phraseId, voice, options);
            if (data?.exists && data?.url) {
                const res = await fetch(data.url);
                if (res.ok) return await res.blob();
            }
            return null;
        } catch (err) {
            console.error("Get failed:", err);
            return null;
        }
    },

    // Check if recording exists for this exact phrase and voice (no alias)
    hasRecording: async (phraseId, voice = null) => {
        try {
            const voiceNorm = normalizeVoice(voice);
            const query = voiceNorm ? `?voice=${voiceNorm}` : '';
            const response = await fetch(`/api/check-audio/${phraseId}${query}`);
            const data = await response.json();
            return data.exists;
        } catch (err) {
            console.error("Check failed:", err);
            return false;
        }
    },

    // Check available voices for an exact phrase ID (no alias)
    checkVoices: async (phraseId) => {
        try {
            const response = await fetch(`/api/check-audio/${phraseId}`);
            const data = await response.json();
            return data.availableVoices || { original: false, male: false, female: false };
        } catch (err) {
            return { original: false, male: false, female: false };
        }
    },

    deleteRecording: async (phraseId, voice = null) => {
        const voiceNorm = normalizeVoice(voice);
        const filename = voiceNorm ? `rec_${phraseId}_${voiceNorm}.wav` : `rec_${phraseId}.wav`;
        const token = AuthService.getToken();
        await fetch(`/api/delete-audio/${filename}`, {
            method: 'DELETE',
            headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        clearCachedMeta(phraseId);
    },

    // EXPLANATION METHODS (never aliased across phrases)
    saveExplanation: async (phraseId, audioBlob) => {
        return await AudioManager.saveRecording(`${phraseId}_expl`, audioBlob);
    },

    getExplanation: async (phraseId) => {
        return await AudioManager.getRecording(`${phraseId}_expl`, null, { disableAlias: true });
    },

    hasExplanation: async (phraseId) => {
        return await AudioManager.hasRecording(`${phraseId}_expl`);
    },

    deleteExplanation: async (phraseId) => {
        await AudioManager.deleteRecording(`${phraseId}_expl`);
    },

    getAllRecordings: async () => {
        try {
            const res = await fetch('/api/list-audio');
            return await res.json();
        } catch {
            return [];
        }
    },

    // Single batched inventory call returning { items, files, error?, fromCache? }
    // Resilient to legacy array responses, stale restarts, and offline reloads.
    getDetailedInventory: async () => {
        try {
            const res = await fetch('/api/list-audio?detailed=1', { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                let payload = null;
                if (data && typeof data === 'object' && !Array.isArray(data) && data.items && typeof data.items === 'object') {
                    payload = {
                        items: data.items,
                        files: Array.isArray(data.files) ? data.files : [],
                    };
                } else if (Array.isArray(data)) {
                    payload = {
                        items: parseLegacyInventoryFiles(data),
                        files: data,
                    };
                }
                if (payload) {
                    try {
                        localStorage.setItem(INVENTORY_CACHE_KEY, JSON.stringify(payload));
                    } catch {
                        // Ignore storage quota errors
                    }
                    return { ...payload, error: false, fromCache: false };
                }
            }
        } catch {
            // Fall through to cached snapshot below
        }

        // Fallback to last known good snapshot so a transient restart/offline open never looks "all deleted"
        try {
            const cachedRaw = localStorage.getItem(INVENTORY_CACHE_KEY);
            if (cachedRaw) {
                const parsed = JSON.parse(cachedRaw);
                if (parsed?.items && typeof parsed.items === 'object' && Object.keys(parsed.items).length > 0) {
                    return {
                        items: parsed.items,
                        files: Array.isArray(parsed.files) ? parsed.files : [],
                        error: true,
                        fromCache: true,
                    };
                }
            }
        } catch {
            // Ignore malformed cache
        }

        return { items: {}, files: [], error: true, fromCache: false };
    },

    // Superadmin Golden Audio Test Suite helpers
    getDevSamplesStatus: async () => {
        try {
            const token = AuthService.getToken();
            const res = await fetch('/api/dev-samples', {
                headers: token ? { Authorization: `Bearer ${token}` } : {}
            });
            if (!res.ok) return {};
            return await res.json();
        } catch {
            return {};
        }
    },

    saveDevSample: async (slot, audioBlob) => {
        if (!(audioBlob instanceof Blob)) return null;
        const formData = new FormData();
        formData.append('audio', audioBlob, `${slot}.wav`);
        const token = AuthService.getToken();
        const res = await fetch(`/api/dev-samples/${slot}`, {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: formData
        });
        if (!res.ok) return null;
        return await res.json();
    },

    getDevSampleBlob: async (slot) => {
        const token = AuthService.getToken();
        const res = await fetch(`/api/dev-samples/${slot}/audio?t=${Date.now()}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (!res.ok) throw new Error(`Golden clip "${slot}" not found (HTTP ${res.status})`);
        return await res.blob();
    }
};
