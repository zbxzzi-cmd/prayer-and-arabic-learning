/**
 * ProgressService — Persistent progress tracking for the Salat Journey App.
 *
 * Tracks per-section, per-activity completion and individual phrase progress.
 * All state is persisted to localStorage, scoped by user ID when logged in.
 * Guest users share a single 'guest' namespace.
 *
 * Activities per section: learn, flashcard, match, visual, repetition (5 total)
 */

const BASE_STORAGE_KEY = 'salat-journey-progress';

/**
 * Get the current user's storage key prefix.
 * Returns 'guest' when no user is logged in, otherwise the user's ID.
 */
function getUserPrefix() {
  try {
    const raw = localStorage.getItem('salat_auth_user');
    if (raw) {
      const user = JSON.parse(raw);
      if (user && user.id) return user.id;
    }
  } catch { /* ignore */ }
  return 'guest';
}

/**
 * Get the full localStorage key for the current user (or guest).
 */
function getStorageKey() {
  const prefix = getUserPrefix();
  return prefix === 'guest' ? BASE_STORAGE_KEY : `${BASE_STORAGE_KEY}_${prefix}`;
}

const ACTIVITY_TYPES = ['learn', 'flashcard', 'match', 'visual', 'repetition'];

const ACTIVITY_ALIASES = {
  learn: 'learn',
  flashcard: 'flashcard',
  flashcards: 'flashcard',
  match: 'match',
  match_game: 'match',
  visual: 'visual',
  visual_match: 'visual',
  repetition: 'repetition',
  guided_repetition: 'repetition',
};

function normalizeActivityType(type) {
  return ACTIVITY_ALIASES[type] || type;
}

const DEFAULT_STATE = {
  sections: {},   // { [sectionId]: { completedActivities: [], completedPhrases: [] } }
  version: 1,
};

/**
 * Load progress state from localStorage.
 * Returns a deep copy to prevent accidental mutation.
 */
function getState() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      // Ensure structure integrity
      if (parsed && parsed.sections && typeof parsed.sections === 'object') {
        return JSON.parse(JSON.stringify(parsed));
      }
    }
  } catch (e) {
    console.warn('[ProgressService] Failed to read progress from localStorage:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

/**
 * Save progress state to localStorage and dispatch a global event.
 */
function saveState(state) {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(state));
    window.dispatchEvent(new Event('progress-update'));
  } catch (e) {
    console.warn('[ProgressService] Failed to save progress to localStorage:', e);
  }
}

/**
 * Ensure a section entry exists in the state.
 */
function ensureSection(state, sectionId) {
  if (!state.sections[sectionId]) {
    state.sections[sectionId] = {
      completedActivities: [],
      completedPhrases: [],
    };
  }
  return state;
}

// ── Public API ──────────────────────────────────────────────────────

/**
 * Mark an activity as complete for a given section.
 * @param {string} sectionId - e.g. 'takbir', 'fatiha', 'ikhlas'
 * @param {string} activityType - one of: 'learn', 'flashcard', 'match', 'visual', 'repetition'
 */
function markActivityComplete(sectionId, activityType) {
  const normType = normalizeActivityType(activityType);
  if (!ACTIVITY_TYPES.includes(normType)) {
    console.warn(`[ProgressService] Unknown activity type: ${activityType}`);
    return;
  }
  const state = getState();
  ensureSection(state, sectionId);

  if (!state.sections[sectionId].completedActivities.includes(normType)) {
    state.sections[sectionId].completedActivities.push(normType);
    saveState(state);
  }
}

/**
 * Check if a specific activity is completed for a section.
 * @param {string} sectionId
 * @param {string} activityType
 * @returns {boolean}
 */
function isActivityComplete(sectionId, activityType) {
  const normType = normalizeActivityType(activityType);
  const state = getState();
  const section = state.sections[sectionId];
  if (!section) return false;
  return section.completedActivities.includes(normType);
}

/**
 * Mark a specific phrase as practiced/completed within a section.
 * @param {string} sectionId
 * @param {string} phraseId - e.g. 'fatiha_1', 'ikhlas_3'
 */
function markPhraseComplete(sectionId, phraseId) {
  const state = getState();
  ensureSection(state, sectionId);

  if (!state.sections[sectionId].completedPhrases.includes(phraseId)) {
    state.sections[sectionId].completedPhrases.push(phraseId);
    saveState(state);
  }
}

/**
 * Check if all 5 activities are complete for a section.
 * @param {string} sectionId
 * @returns {boolean}
 */
function isSectionComplete(sectionId) {
  const state = getState();
  const section = state.sections[sectionId];
  if (!section) return false;
  return ACTIVITY_TYPES.every(type => section.completedActivities.includes(type));
}

/**
 * Get progress details for a specific section.
 * @param {string} sectionId
 * @returns {{ completed: string[], total: number, percentage: number }}
 */
function getSectionProgress(sectionId) {
  const state = getState();
  const section = state.sections[sectionId];
  const completed = section ? section.completedActivities : [];
  const total = ACTIVITY_TYPES.length;
  return {
    completed,
    total,
    percentage: Math.round((completed.length / total) * 100),
  };
}

/**
 * Get completed phrase IDs for a section.
 * @param {string} sectionId
 * @returns {string[]}
 */
function getCompletedPhraseIds(sectionId) {
  const state = getState();
  const section = state.sections[sectionId];
  return section ? [...section.completedPhrases] : [];
}

/**
 * Get overall progress across all sections.
 * @param {string[]} allSectionIds - array of all section IDs in the app
 * @returns {{ completedSections: number, totalSections: number, percentage: number, totalActivitiesCompleted: number }}
 */
function getOverallProgress(allSectionIds) {
  const completedSections = allSectionIds.filter(id => isSectionComplete(id)).length;
  const totalSections = allSectionIds.length;

  let totalActivitiesCompleted = 0;
  allSectionIds.forEach(id => {
    totalActivitiesCompleted += getSectionProgress(id).completed.length;
  });

  const totalPossible = totalSections * ACTIVITY_TYPES.length;

  return {
    completedSections,
    totalSections,
    percentage: totalPossible > 0 ? Math.round((totalActivitiesCompleted / totalPossible) * 100) : 0,
    totalActivitiesCompleted,
  };
}

/**
 * Reset progress for a specific section.
 * @param {string} sectionId
 */
function resetSection(sectionId) {
  const state = getState();
  if (state.sections[sectionId]) {
    state.sections[sectionId] = { completedActivities: [], completedPhrases: [] };
    saveState(state);
  }
}

/**
 * Reset all progress.
 */
function resetAll() {
  saveState(JSON.parse(JSON.stringify(DEFAULT_STATE)));
}

const ProgressService = {
  markActivityComplete,
  markPhraseComplete,
  isSectionComplete,
  isActivityComplete,
  getSectionProgress,
  getCompletedPhraseIds,
  getOverallProgress,
  resetSection,
  resetAll,
  ACTIVITY_TYPES,
};

export default ProgressService;
