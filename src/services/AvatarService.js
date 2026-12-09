/**
 * AvatarService — Personalization engine for customizable Brother & Sister avatars.
 *
 * Provides palettes for skin tones, eye colors, hijab colors/styles for sisters,
 * hair/beard/headwear for brothers, glasses, and default configurations.
 */

export const SKIN_TONES = [
  { id: 'fair', label: 'Fair', hex: '#FDE0D2', shadow: '#E8C0B0' },
  { id: 'light', label: 'Light', hex: '#F5C6A5', shadow: '#DEA780' },
  { id: 'medium', label: 'Medium / Olive', hex: '#D89F77', shadow: '#BE8156' },
  { id: 'tan', label: 'Tan', hex: '#B8784E', shadow: '#995B32' },
  { id: 'deep', label: 'Caramel / Deep', hex: '#875134', shadow: '#6B3A21' },
  { id: 'dark', label: 'Espresso / Dark', hex: '#543220', shadow: '#3B1F12' }
];

export const EYE_COLORS = [
  { id: 'dark_brown', label: 'Dark Brown', hex: '#3B2314' },
  { id: 'black', label: 'Black', hex: '#1C1917' },
  { id: 'hazel', label: 'Hazel', hex: '#634A29' },
  { id: 'green', label: 'Olive Green', hex: '#2B5738' },
  { id: 'blue', label: 'Deep Blue', hex: '#254B77' }
];

export const GLASSES_STYLES = [
  { id: 'none', label: 'None' },
  { id: 'round_wire', label: 'Classic Round Wire' },
  { id: 'rectangle_black', label: 'Modern Black Rectangle' },
  { id: 'stylish_gold', label: 'Golden Accents' }
];

// ── Sister Specific Options ──────────────────────────────────────────
export const HIJAB_STYLES = [
  { id: 'classic_wrap', label: 'Classic Wrap' },
  { id: 'draped_shawl', label: 'Draped Shawl' },
  { id: 'modern_turban', label: 'Modern Turban' }
];

export const HIJAB_COLORS = [
  { id: 'emerald', label: 'Emerald Green', hex: '#047857', accent: '#065F46' },
  { id: 'navy', label: 'Midnight Navy', hex: '#1E3A8A', accent: '#172554' },
  { id: 'rose', label: 'Dusty Rose', hex: '#BE185D', accent: '#9D174D' },
  { id: 'pearl', label: 'Pearl White', hex: '#F1F5F9', accent: '#E2E8F0' },
  { id: 'slate', label: 'Slate Gray', hex: '#475569', accent: '#334155' },
  { id: 'terracotta', label: 'Terracotta', hex: '#C2410C', accent: '#9A3412' },
  { id: 'plum', label: 'Royal Plum', hex: '#6B21A8', accent: '#581C87' },
  { id: 'onyx', label: 'Onyx Black', hex: '#18181B', accent: '#09090B' }
];

// ── Brother Specific Options ─────────────────────────────────────────
export const HAIR_STYLES = [
  { id: 'short_crop', label: 'Short Crop' },
  { id: 'wavy_fade', label: 'Wavy Fade' },
  { id: 'kufi_white', label: 'White Prayer Cap (Kufi)' },
  { id: 'kufi_pattern', label: 'Green Embroidered Kufi' },
  { id: 'keffiyeh', label: 'Traditional Shemagh / Keffiyeh' }
];

export const HAIR_COLORS = [
  { id: 'black', label: 'Jet Black', hex: '#171717' },
  { id: 'dark_brown', label: 'Dark Brown', hex: '#3B2314' },
  { id: 'chestnut', label: 'Chestnut', hex: '#5C3826' },
  { id: 'salt_pepper', label: 'Salt & Pepper', hex: '#64748B' }
];

export const BEARD_STYLES = [
  { id: 'clean', label: 'Clean Shaven' },
  { id: 'stubble', label: 'Light Stubble' },
  { id: 'trimmed', label: 'Neatly Trimmed' },
  { id: 'sunnah_full', label: 'Sunnah Full Beard' },
  { id: 'goatee', label: 'Goatee' }
];

// Default configurations
export function getDefaultAvatarConfig(gender = 'male') {
  if (gender === 'female') {
    return {
      gender: 'female',
      skinTone: 'light',
      eyeColor: 'dark_brown',
      glasses: 'none',
      hijabStyle: 'classic_wrap',
      hijabColor: 'emerald',
      expression: 'peaceful'
    };
  }

  return {
    gender: 'male',
    skinTone: 'medium',
    eyeColor: 'dark_brown',
    glasses: 'none',
    hairStyle: 'short_crop',
    hairColor: 'black',
    beardStyle: 'trimmed',
    expression: 'peaceful'
  };
}

const AvatarService = {
  SKIN_TONES,
  EYE_COLORS,
  GLASSES_STYLES,
  HIJAB_STYLES,
  HIJAB_COLORS,
  HAIR_STYLES,
  HAIR_COLORS,
  BEARD_STYLES,
  getDefaultAvatarConfig
};

export default AvatarService;
