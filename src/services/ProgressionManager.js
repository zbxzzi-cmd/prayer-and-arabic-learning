const STORAGE_KEY = 'prayer_app_progress';

const DEFAULT_STATE = {
    hasanat: 0,
    streak: 0,
    lastLogin: null,
    unlockedAvatars: ['default'],
    currentAvatar: 'default'
};

export const ProgressionManager = {
    getState: () => {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            return stored ? JSON.parse(stored) : DEFAULT_STATE;
        } catch {
            return DEFAULT_STATE;
        }
    },

    saveState: (state) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        // Trigger event for UI updates
        window.dispatchEvent(new Event('progress-update'));
    },

    addHasanat: (amount) => {
        const state = ProgressionManager.getState();
        state.hasanat += amount;

        // Check for unlocks
        if (state.hasanat >= 100 && !state.unlockedAvatars.includes('green_hijab')) {
            state.unlockedAvatars.push('green_hijab');
            alert("Masha'Allah! You unlocked a new Avatar!");
        }
        if (state.hasanat >= 300 && !state.unlockedAvatars.includes('floral_hijab')) {
            state.unlockedAvatars.push('floral_hijab');
            alert("Takbir! You unlocked the Floral Avatar!");
        }

        ProgressionManager.saveState(state);
        return state.hasanat;
    },

    checkStreak: () => {
        const state = ProgressionManager.getState();
        const today = new Date().toDateString();

        if (state.lastLogin !== today) {
            if (state.lastLogin) {
                const last = new Date(state.lastLogin);
                const diff = (new Date() - last) / (1000 * 60 * 60 * 24);
                if (diff <= 2) {
                    state.streak += 1;
                } else {
                    state.streak = 1; // Reset if missed more than 1 day
                }
            } else {
                state.streak = 1;
            }
            state.lastLogin = today;
            ProgressionManager.saveState(state);
        }
        return state.streak;
    },

    setAvatar: (avatarId) => {
        const state = ProgressionManager.getState();
        if (state.unlockedAvatars.includes(avatarId)) {
            state.currentAvatar = avatarId;
            ProgressionManager.saveState(state);
        }
    }
};
