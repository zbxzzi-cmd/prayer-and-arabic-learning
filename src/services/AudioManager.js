
export const AudioManager = {
    // Save to Backend
    saveRecording: async (phraseId, audioBlob) => {
        try {
            if (!(audioBlob instanceof Blob)) {
                throw new Error("Invalid audio data");
            }

            const formData = new FormData();
            // Use .wav or .webm based on recorder settings, but let's assume .wav for now or handle extensions
            // We'll append a timestamp or just overwrite. The requirement is one file per ID (permanent).
            // Filename: rec_{id}.wav
            const filename = `rec_${phraseId}.wav`;
            formData.append('audio', audioBlob, filename);

            const response = await fetch('/api/save-audio', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                console.log(`Saved recording for ${phraseId} to disk`);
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

    // Get URL from Backend
    getRecording: async (phraseId) => {
        try {
            const response = await fetch(`/api/check-audio/${phraseId}`);
            const data = await response.json();

            if (data.exists && data.url) {
                // Since we are proxying, /api/... is proxy, but the file is static in /custom_audio
                // Wait, if I serve static files from express, I need to know the path.
                // In server.js: app.use(express.static('public'))? 
                // Or just use the URL returned. The URL returned by server is `/custom_audio/filename`.
                // In Vite dev, `public` folder is served at root.
                // So `/custom_audio/filename` should work directly from Vite dev server.
                return fetch(data.url).then(r => r.blob());
                // Wait, existing consumers expect a Blob?
                // TeacherDashboard calls: const blob = await AudioManager.getRecording(id);
                // Then: URL.createObjectURL(blob).
                // So yes, returning a fetch(url).blob() works.
            }
            return null;
        } catch (err) {
            console.error("Get failed:", err);
            return null;
        }
    },

    // Check if exists
    hasRecording: async (phraseId) => {
        try {
            const response = await fetch(`/api/check-audio/${phraseId}`);
            const data = await response.json();
            return data.exists;
        } catch (err) {
            console.error("Check failed:", err);
            return false;
        }
    },

    deleteRecording: async (phraseId) => {
        // We need the filename to delete. 
        // We can optimize this by making delete take ID and server finds file.
        // But for now, let's assume rec_{id}.wav
        // The server needs to find it. I'll make a server endpoint that takes ID or Filename.
        // My server endpoint was /api/delete-audio/:filename.
        // Let's assume standard name:
        const filename = `rec_${phraseId}.wav`;
        await fetch(`/api/delete-audio/${filename}`, { method: 'DELETE' });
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
        // Fetch from API
        try {
            const res = await fetch('/api/list-audio');
            return await res.json();
        } catch (e) {
            return [];
        }
    }
};
