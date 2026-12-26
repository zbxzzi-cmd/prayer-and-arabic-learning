/**
 * ProgressService — Persistent progress tracking for the Salat Journey App.
 *
 * Tracks per-section, per-activity completion and individual phrase progress.
 * All state is persisted to localStorage, scoped by user ID when logged in.
 * Guest users share a single 'guest' namespace.
 *
 * Activities per section: pronunciation, meanings, guided_memorization (3 total)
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

const ACTIVITY_TYPES = ['pronunciation', 'meanings', 'guided_memorization'];

function normalizeActivityType(type) {
  return type;
}

const DEFAULT_STATE = {
  sections: {},      // { [sectionId]: { completedActivities: [], completedPhrases: [] } }
  level2Rounds: {},  // { [sectionId]: ['round_1', 'round_2', ...] }
  level2Mastery: [], // sectionIds that completed ALL Level 2 rounds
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
        const copy = JSON.parse(JSON.stringify(parsed));
        if (!Array.isArray(copy.level2Mastery)) {
          copy.level2Mastery = [];
        }
        if (!copy.level2Rounds || typeof copy.level2Rounds !== 'object') {
          copy.level2Rounds = {};
        }
        return copy;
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
 * Mark a section's Level 2 (Find the Piece / Word Mastery) as mastered.
 * Returns true ONLY on the first mastery for that section (idempotent even under StrictMode),
 * so callers award one-time bonus Hasanat strictly once.
 * Does NOT alter ACTIVITY_TYPES (stays strictly 3 steps).
 * @param {string} sectionId
 * @returns {boolean}
 */
function markLevel2Mastered(sectionId) {
  if (!sectionId) return false;
  const state = getState();
  if (!Array.isArray(state.level2Mastery)) {
    state.level2Mastery = [];
  }
  if (state.level2Mastery.includes(sectionId)) {
    return false;
  }
  state.level2Mastery.push(sectionId);
  saveState(state);
  return true;
}

/**
 * Return true if the learner has encountered a phrase in an earlier section via
 * completedPhrases, completed 'meanings' or 'guided_memorization', or at least
 * one completed Level 2 round in that section.
 * @param {string} sectionId
 * @param {string} phraseId
 * @returns {boolean}
 */
function hasEncounteredPhrase(sectionId, phraseId) {
  if (!sectionId) return false;
  const state = getState();
  const section = state.sections[sectionId];
  if (section) {
    if (phraseId && Array.isArray(section.completedPhrases) && section.completedPhrases.includes(phraseId)) {
      return true;
    }
    if (
      Array.isArray(section.completedActivities) &&
      (section.completedActivities.includes('meanings') ||
        section.completedActivities.includes('guided_memorization'))
    ) {
      return true;
    }
  }
  const rounds = state.level2Rounds?.[sectionId];
  return Array.isArray(rounds) && rounds.length > 0;
}

/**
 * Check whether a section's Level 2 (Word Mastery) badge has been earned.
 * Guards against stale pre-round entries AND cross-mode bleed:
 * - When requiredRounds is an array of exact round IDs, ALL of those IDs must be completed.
 * - When requiredRounds is a positive number, completedRounds >= requiredRounds.
 * @param {string} sectionId
 * @param {string[]|number|null} [requiredRounds]
 * @returns {boolean}
 */
function isLevel2Mastered(sectionId, requiredRounds = null) {
  if (!sectionId) return false;
  const state = getState();
  const rounds = Array.isArray(state.level2Rounds?.[sectionId])
    ? state.level2Rounds[sectionId]
    : [];
  if (rounds.length === 0) return false;
  if (Array.isArray(requiredRounds)) {
    return requiredRounds.length > 0 && requiredRounds.every(id => rounds.includes(id));
  }
  if (typeof requiredRounds === 'number' && requiredRounds > 0) {
    return rounds.length >= requiredRounds && Array.isArray(state.level2Mastery) && state.level2Mastery.includes(sectionId);
  }
  return Array.isArray(state.level2Mastery) && state.level2Mastery.includes(sectionId);
}

/**
 * Reconcile a stale level2Mastery entry when a section has fewer completed rounds
 * than required (e.g., saved from the earlier single-quiz prototype).
 * @param {string} sectionId
 * @param {string[]|number} requiredRounds
 * @returns {boolean} true if the section is genuinely mastered for the active mode
 */
function reconcileLevel2Mastery(sectionId, requiredRounds) {
  if (!sectionId) return false;
  const state = getState();
  const rounds = Array.isArray(state.level2Rounds?.[sectionId])
    ? state.level2Rounds[sectionId]
    : [];
  if (!Array.isArray(state.level2Mastery)) state.level2Mastery = [];

  if (Array.isArray(requiredRounds)) {
    if (requiredRounds.length === 0) return false;
    const isMasteredForMode = requiredRounds.every(id => rounds.includes(id));
    const isCurrentlyMastered = state.level2Mastery.includes(sectionId);
    // Clean up legacy pre-round empty entry, or add if newly satisfied for this mode.
    // Never remove mastery earned in another prayer mode.
    if (isCurrentlyMastered && rounds.length === 0) {
      state.level2Mastery = state.level2Mastery.filter(id => id !== sectionId);
      saveState(state);
    } else if (!isCurrentlyMastered && isMasteredForMode) {
      state.level2Mastery.push(sectionId);
      saveState(state);
    }
    return isMasteredForMode;
  }

  if (typeof requiredRounds !== 'number' || requiredRounds <= 0) return false;
  const shouldBeMastered = rounds.length >= requiredRounds;
  const isCurrentlyMastered = state.level2Mastery.includes(sectionId);

  if (isCurrentlyMastered && !shouldBeMastered) {
    state.level2Mastery = state.level2Mastery.filter(id => id !== sectionId);
    saveState(state);
  } else if (!isCurrentlyMastered && shouldBeMastered) {
    state.level2Mastery.push(sectionId);
    saveState(state);
  }

  return shouldBeMastered;
}

/**
 * Get completed Level 2 round IDs for a section.
 * @param {string} sectionId
 * @returns {string[]}
 */
function getCompletedLevel2Rounds(sectionId) {
  if (!sectionId) return [];
  const state = getState();
  const rounds = state.level2Rounds?.[sectionId];
  return Array.isArray(rounds) ? [...rounds] : [];
}

/**
 * Mark a specific Level 2 mastery round complete (idempotent even under StrictMode).
 * Accepts either an array of exact round IDs for the active mode (prevents Simple Mode
 * rounds from marking Full Mode complete) or a numeric totalRounds.
 * @param {string} sectionId
 * @param {string} roundId
 * @param {string[]|number} totalRoundsOrIds
 * @returns {{ isFirstRoundCompletion: boolean, isFirstSectionMastery: boolean }}
 */
function markLevel2RoundComplete(sectionId, roundId, totalRoundsOrIds) {
  if (!sectionId || !roundId) {
    return { isFirstRoundCompletion: false, isFirstSectionMastery: false };
  }
  const state = getState();
  if (!state.level2Rounds || typeof state.level2Rounds !== 'object') {
    state.level2Rounds = {};
  }
  if (!Array.isArray(state.level2Rounds[sectionId])) {
    state.level2Rounds[sectionId] = [];
  }
  if (!Array.isArray(state.level2Mastery)) {
    state.level2Mastery = [];
  }

  let isFirstRoundCompletion = false;
  if (!state.level2Rounds[sectionId].includes(roundId)) {
    state.level2Rounds[sectionId].push(roundId);
    isFirstRoundCompletion = true;
  }

  const completedList = state.level2Rounds[sectionId];
  const allRequiredDone = Array.isArray(totalRoundsOrIds)
    ? totalRoundsOrIds.length > 0 && totalRoundsOrIds.every(id => completedList.includes(id))
    : totalRoundsOrIds > 0 && completedList.length >= totalRoundsOrIds;

  let isFirstSectionMastery = false;
  if (allRequiredDone && !state.level2Mastery.includes(sectionId)) {
    state.level2Mastery.push(sectionId);
    isFirstSectionMastery = true;
  }

  if (isFirstRoundCompletion || isFirstSectionMastery) {
    saveState(state);
  }

  return { isFirstRoundCompletion, isFirstSectionMastery };
}

/**
 * Reset progress for a specific section.
 * @param {string} sectionId
 */
function resetSection(sectionId) {
  const state = getState();
  let changed = false;
  if (state.sections[sectionId]) {
    state.sections[sectionId] = { completedActivities: [], completedPhrases: [] };
    changed = true;
  }
  if (state.level2Rounds && state.level2Rounds[sectionId]) {
    delete state.level2Rounds[sectionId];
    changed = true;
  }
  if (Array.isArray(state.level2Mastery) && state.level2Mastery.includes(sectionId)) {
    state.level2Mastery = state.level2Mastery.filter(id => id !== sectionId);
    changed = true;
  }
  if (changed) saveState(state);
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
  hasEncounteredPhrase,
  getOverallProgress,
  markLevel2Mastered,
  isLevel2Mastered,
  reconcileLevel2Mastery,
  getCompletedLevel2Rounds,
  markLevel2RoundComplete,
  resetSection,
  resetAll,
  ACTIVITY_TYPES,
};

export default ProgressService;
