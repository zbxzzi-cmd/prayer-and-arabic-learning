/**
 * PrayerModeService — Manages Simple (Wajib-Only) vs Full (Wajib + Mustahab) learning modes.
 *
 * Simple Mode (Wajib-Only):
 *   - Teaches the absolute minimum required acts according to Shia Ithna Ashari fiqh.
 *   - Rukoo: "Subhanallah" (x3) (no Salawat)
 *   - Sujood: "Subhanallah" (x3) (no Salawat, simple sitting)
 *   - Rak'ah 3 & 4: Surah Al-Fatiha once (or Tasbeehat 1x)
 *
 * Full Mode (Wajib + Mustahab):
 *   - Complete recommended recitation with all Sunnah/Mustahab extensions.
 *   - Rukoo: "Subhana Rabbiyal Adheem wa bihamdih" + Salawat
 *   - Sujood: "Subhana Rabbiyal A'la wa bihamdih" + Salawat + Istighfar
 *   - Rak'ah 3 & 4: Tasbeehat Al-Arba'ah (x3 recommended)
 */

const STORAGE_KEY_MODE = 'salat-prayer-mode';
const STORAGE_KEY_RAK3 = 'salat-rak3-option';

export const PRAYER_MODES = {
  SIMPLE: 'simple', // Wajib-Only (Minimum)
  FULL: 'full'      // Wajib + Mustahab (Complete)
};

export const RAK3_OPTIONS = {
  FATIHA: 'fatiha',          // Surat Al-Fatiha once
  TASBIHAT_1X: 'tasbihat_1x', // 4 Tasbeehat once
  TASBIHAT_3X: 'tasbihat_3x'  // 4 Tasbeehat three times (recommended)
};

function getMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_MODE);
    if (saved === PRAYER_MODES.SIMPLE || saved === PRAYER_MODES.FULL) {
      return saved;
    }
  } catch (e) {
    console.warn('[PrayerModeService] Failed to read mode:', e);
  }
  return PRAYER_MODES.FULL; // Default to full so students see complete prayer by default
}

function setMode(mode) {
  if (mode !== PRAYER_MODES.SIMPLE && mode !== PRAYER_MODES.FULL) return;
  try {
    localStorage.setItem(STORAGE_KEY_MODE, mode);
    window.dispatchEvent(new CustomEvent('prayer-mode-change', { detail: { mode } }));
    window.dispatchEvent(new Event('progress-update'));
  } catch (e) {
    console.warn('[PrayerModeService] Failed to save mode:', e);
  }
}

function getRak3Option() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_RAK3);
    if (saved && Object.values(RAK3_OPTIONS).includes(saved)) {
      return saved;
    }
  } catch (e) {
    console.warn('[PrayerModeService] Failed to read rak3 option:', e);
  }
  return RAK3_OPTIONS.TASBIHAT_3X;
}

function setRak3Option(option) {
  if (!Object.values(RAK3_OPTIONS).includes(option)) return;
  try {
    localStorage.setItem(STORAGE_KEY_RAK3, option);
    window.dispatchEvent(new CustomEvent('prayer-mode-change', { detail: { rak3Option: option } }));
  } catch (e) {
    console.warn('[PrayerModeService] Failed to save rak3 option:', e);
  }
}

/**
 * Filter a section's phrases based on the active prayer mode and Rak'ah 3 & 4 preferences.
 * @param {Array} phrases
 * @param {string} [mode] - 'simple' or 'full'. If omitted, uses getMode().
 * @param {string} [rak3Option] - 'fatiha', 'tasbihat_1x', or 'tasbihat_3x'. If omitted, uses getRak3Option().
 * @returns {Array} filtered phrases
 */
function filterPhrases(phrases, mode = null, rak3Option = null) {
  if (!phrases || !Array.isArray(phrases)) return [];
  const activeMode = mode || getMode();
  const activeRak3 = rak3Option || getRak3Option();

  return phrases.filter(phrase => {
    // Handle Rak'ah 3 & 4 specific choices
    if (phrase.id && phrase.id.startsWith('tasbihat_')) {
      if (activeRak3 === RAK3_OPTIONS.FATIHA) {
        if (phrase.id === 'tasbihat_fatiha') return true;
        if (phrase.id === 'tasbihat_istighfar') return activeMode === PRAYER_MODES.FULL;
        return false;
      }
      if (activeRak3 === RAK3_OPTIONS.TASBIHAT_1X) {
        if (phrase.id === 'tasbihat_1x') return true;
        if (phrase.id === 'tasbihat_istighfar') return activeMode === PRAYER_MODES.FULL;
        return false;
      }
      if (activeRak3 === RAK3_OPTIONS.TASBIHAT_3X) {
        if (phrase.id === 'tasbihat_1x' || phrase.id === 'tasbihat_3x') return true;
        if (phrase.id === 'tasbihat_istighfar') return activeMode === PRAYER_MODES.FULL;
        return false;
      }
    }

    // If phrase explicitly belongs to simple mode only
    if (phrase.mode === 'simple') {
      return activeMode === PRAYER_MODES.SIMPLE;
    }
    // If phrase explicitly belongs to full mode only (e.g. Salawat, Mustahab Tasbeeh)
    if (phrase.mode === 'full') {
      return activeMode === PRAYER_MODES.FULL;
    }
    // If category is mustahab and we are in simple mode, omit it
    if (phrase.category === 'mustahab' && activeMode === PRAYER_MODES.SIMPLE) {
      return false;
    }
    // Default: visible in both modes (wajib or all)
    return true;
  });
}

/**
 * Get phrases for a specific section respecting prayer mode and preferences.
 * @param {Object} section
 * @param {string} [mode]
 * @param {string} [rak3Option]
 * @returns {Array}
 */
function getPhrasesForSection(section, mode = null, rak3Option = null) {
  if (!section || !section.phrases) return [];
  return filterPhrases(section.phrases, mode, rak3Option);
}

function isWajib(phrase) {
  return phrase?.category === 'wajib';
}

function isMustahab(phrase) {
  return phrase?.category === 'mustahab';
}

const PrayerModeService = {
  PRAYER_MODES,
  RAK3_OPTIONS,
  getMode,
  setMode,
  getRak3Option,
  setRak3Option,
  filterPhrases,
  getPhrasesForSection,
  isWajib,
  isMustahab
};

export default PrayerModeService;
