/**
 * guidedLinks.js — Pure shared helper for Guided Repetition continuous clip IDs.
 *
 * Keeps GuidedRepetition.jsx and TeacherDashboard.jsx 100% in sync while:
 *  - Respecting Simple vs. Full Mode (no impossible cross-mode links)
 *  - Excluding instructional cards (tasbihat_fatiha, tasbihat_3x)
 *  - Namespacing Simple Mode clips so ruku/sujood Simple & Full tracks never collide
 */

import PrayerModeService, { PRAYER_MODES, RAK3_OPTIONS } from '../services/PrayerModeService.js';

function getSpokenPhrases(section, mode, rak3Option) {
  return PrayerModeService.getPhrasesForSection(section, mode, rak3Option).filter(
    (p) => !p?.isInstructional
  );
}

function getTrackPrefix(section, mode = PRAYER_MODES.FULL) {
  const sectionId = section?.id || 'section';
  if (mode === PRAYER_MODES.SIMPLE) {
    const fullIds = getSpokenPhrases(section, PRAYER_MODES.FULL, RAK3_OPTIONS.TASBIHAT_3X)
      .map((p) => p.id)
      .join('|');
    const simpleIds = getSpokenPhrases(section, PRAYER_MODES.SIMPLE, RAK3_OPTIONS.TASBIHAT_3X)
      .map((p) => p.id)
      .join('|');
    if (simpleIds && simpleIds !== fullIds) {
      return `${sectionId}_simple`;
    }
  }
  return sectionId;
}

/**
 * Pure ID builder for a given ordered phrase list & section prefix.
 */
export function buildLinkClipDefs(section, phrases, mode = PRAYER_MODES.FULL) {
  const spoken = (phrases || []).filter((p) => !p?.isInstructional);
  const prefix = getTrackPrefix(section, mode);
  const clips = [];

  for (let i = 1; i < spoken.length; i++) {
    clips.push({
      id: `${prefix}_link_${i}_${i + 1}`,
      type: 'link',
      badge: `Link ${i} → ${i + 1}`,
      arabic: `${spoken[i - 1].arabic}   ←   ${spoken[i].arabic}`,
      transliteration: `${spoken[i - 1].transliteration} → ${spoken[i].transliteration}`,
      phrases: [spoken[i - 1], spoken[i]],
      sectionTitle: section?.title || '',
    });
  }

  if (spoken.length > 3) {
    clips.push({
      id: `${prefix}_milestone_1_3`,
      type: 'milestone',
      badge: 'Milestone 1–3',
      arabic: spoken.slice(0, 3).map((p) => p.arabic).join('  '),
      transliteration: spoken.slice(0, 3).map((p) => p.transliteration).join(' → '),
      phrases: spoken.slice(0, 3),
      sectionTitle: section?.title || '',
    });
  }

  if (spoken.length >= 3) {
    clips.push({
      id: `${prefix}_full`,
      type: 'full',
      badge: 'Final Full Run',
      arabic: `${section?.title || ''} (Full)`,
      transliteration: `Continuous recitation of all ${spoken.length} phrases`,
      phrases: [...spoken],
      sectionTitle: section?.title || '',
    });
  }

  return clips;
}

/**
 * Build audioId lookup maps for GuidedRepetition.jsx's playlist without changing
 * any playback/state/timer behavior.
 */
export function getGuidedStepAudioIds(section, mode = PRAYER_MODES.FULL) {
  const prefix = getTrackPrefix(section, mode);
  return {
    link: (i) => `${prefix}_link_${i}_${i + 1}`,
    milestone: () => `${prefix}_milestone_1_3`,
    full: () => `${prefix}_full`,
  };
}

/**
 * Return distinct valid prayer-mode link tracks for a section (for Teacher Dashboard).
 * Deduplicates tracks that produce the exact same spoken sequence.
 */
export function buildSectionLinks(section, mode = null, rak3Option = null) {
  if (mode !== null) {
    const phrases = getSpokenPhrases(section, mode, rak3Option);
    return buildLinkClipDefs(section, phrases, mode);
  }

  const candidates =
    section?.id === 'tasbihat'
      ? [
          { key: 'tasbihat_1x', label: 'Tasbeehat 1×', mode: PRAYER_MODES.FULL, rak3Option: RAK3_OPTIONS.TASBIHAT_1X },
        ]
      : [
          { key: 'full', label: 'Full Mode', mode: PRAYER_MODES.FULL, rak3Option: RAK3_OPTIONS.TASBIHAT_3X },
          { key: 'simple', label: 'Simple Mode', mode: PRAYER_MODES.SIMPLE, rak3Option: RAK3_OPTIONS.TASBIHAT_3X },
        ];

  const seenSignatures = new Set();
  const tracks = [];

  for (const cand of candidates) {
    const spoken = getSpokenPhrases(section, cand.mode, cand.rak3Option);
    const clips = buildLinkClipDefs(section, spoken, cand.mode);
    if (clips.length === 0) continue;
    const signature = clips.map((c) => c.id).join('|');
    if (seenSignatures.has(signature)) continue;
    seenSignatures.add(signature);
    tracks.push({
      key: cand.key,
      label: cand.label,
      mode: cand.mode,
      rak3Option: cand.rak3Option,
      clips,
    });
  }

  return tracks;
}
