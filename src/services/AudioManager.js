import VoiceTransformationService, { VOICE_TYPES } from './VoiceTransformationService';
import AuthService from './AuthService';

function normalizeVoice(voice) {
    if (!voice) return null;
    const v = String(voice).toLowerCase();
    if (v === 'brother' || v === 'male') return 'male';
    if (v === 'sister' || v === 'female') return 'female';
    return null;
}

export const AudioManager = {
    // Save to Backend (supports voice: 'male' | 'female' | null)
    saveRecording: async (phraseId, audioBlob, voice = null) => {
        try {
            if (!(audioBlob instanceof Blob)) {
                throw new Error("Invalid audio data");
            }

            const voiceNorm = normalizeVoice(voice);
            const filename = voiceNorm ? `rec_${phraseId}_${voiceNorm}.wav` : `rec_${phraseId}.wav`;

            const formData = new FormData();
            formData.append('audio', audioBlob, filename);

            const token = AuthService.getToken();
            const response = await fetch('/api/save-audio', {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: formData
            });

            if (response.ok) {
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

    // Check recording info including available voices (with offline Cache/localStorage fallback)
    getRecordingDetails: async (phraseId, voice = null) => {
        const voiceNorm = voice === null ? null : normalizeVoice(voice);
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
    },

    // Get Audio Blob from Backend (with offline cache/fallback via getRecordingDetails)
    getRecording: async (phraseId, voice = null) => {
        try {
            const data = await AudioManager.getRecordingDetails(phraseId, voice);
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

    // Check if recording exists for this phrase and voice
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

    // Check available voices for a phrase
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
    },

    // EXPLANATION METHODS
    saveExplanation: async (phraseId, audioBlob) => {
        return await AudioManager.saveRecording(`${phraseId}_expl`, audioBlob);
    },

    getExplanation: async (phraseId) => {
        return await AudioManager.getRecording(`${phraseId}_expl`);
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
        } catch (e) {
            return [];
        }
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
