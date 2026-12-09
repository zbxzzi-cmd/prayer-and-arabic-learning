import ProgressService from './ProgressService.js';

const BASE_STORAGE_KEY = 'prayer_app_progress';

/**
 * Get user-scoped storage key for gamification state (hasanat, streak, avatars).
 * Uses the same user ID as ProgressService for consistency.
 */
function getStorageKey() {
    try {
        const raw = localStorage.getItem('salat_auth_user');
        if (raw) {
            const user = JSON.parse(raw);
            if (user && user.id) return `${BASE_STORAGE_KEY}_${user.id}`;
        }
    } catch { /* ignore */ }
    return BASE_STORAGE_KEY;
}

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
            const stored = localStorage.getItem(getStorageKey());
            return stored ? JSON.parse(stored) : DEFAULT_STATE;
        } catch {
            return DEFAULT_STATE;
        }
    },

    saveState: (state) => {
        localStorage.setItem(getStorageKey(), JSON.stringify(state));
        // Trigger event for UI updates
        window.dispatchEvent(new Event('progress-update'));
    },

    /**
     * Award Hasanat points from any activity.
     * @param {number} amount - points to award
     * @param {string} [source] - optional label for what triggered the award (e.g. 'learn', 'match')
     * @returns {number} new total
     */
    addHasanat: (amount, source = '') => {
        const state = ProgressionManager.getState();
        state.hasanat += amount;

        // Check for avatar unlocks
        if (state.hasanat >= 100 && !state.unlockedAvatars.includes('green_hijab')) {
            state.unlockedAvatars.push('green_hijab');
            // Fire event instead of alert() — will be consumed by ToastNotification in Phase 5
            window.dispatchEvent(new CustomEvent('toast-notification', {
                detail: { message: "Masha'Allah! You unlocked a new Avatar! 🧕", type: 'achievement' }
            }));
        }
        if (state.hasanat >= 300 && !state.unlockedAvatars.includes('floral_hijab')) {
            state.unlockedAvatars.push('floral_hijab');
            window.dispatchEvent(new CustomEvent('toast-notification', {
                detail: { message: "Takbir! You unlocked the Floral Avatar! 🌸", type: 'achievement' }
            }));
        }

        ProgressionManager.saveState(state);

        if (source) {
            console.log(`[ProgressionManager] +${amount} Hasanat from: ${source}`);
        }

        return state.hasanat;
    },

    /**
     * Award Hasanat and mark an activity complete in one call.
     * Convenience method combining gamification + progress tracking.
     * @param {number} amount
     * @param {string} sectionId
     * @param {string} activityType
     */
    completeActivity: (amount, sectionId, activityType) => {
        ProgressionManager.addHasanat(amount, activityType);
        ProgressService.markActivityComplete(sectionId, activityType);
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
    },

    // Re-export ProgressService for convenience
    progress: ProgressService,
};
