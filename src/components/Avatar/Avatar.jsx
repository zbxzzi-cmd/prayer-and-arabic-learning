import React from 'react';
import {
  SKIN_TONES,
  EYE_COLORS,
  HIJAB_COLORS,
  HAIR_COLORS,
  getDefaultAvatarConfig
} from '../../services/AvatarService';

/**
 * Avatar — Dynamic SVG illustration component for customizable Brother & Sister avatars.
 */
const Avatar = ({ config, size = 64, className = '', style = {} }) => {
  // Normalize config
  let c = config;
  if (!c || typeof c !== 'object') {
    if (typeof c === 'string' && (c.includes('female') || c.includes('hijab'))) {
      c = getDefaultAvatarConfig('female');
    } else {
      c = getDefaultAvatarConfig('male');
    }
  }

  const gender = c.gender === 'female' ? 'female' : 'male';
  const skin = SKIN_TONES.find(s => s.id === c.skinTone) || SKIN_TONES[1];
  const eyes = EYE_COLORS.find(e => e.id === c.eyeColor) || EYE_COLORS[0];
  const hijabCol = HIJAB_COLORS.find(h => h.id === c.hijabColor) || HIJAB_COLORS[0];
  const hairCol = HAIR_COLORS.find(h => h.id === c.hairColor) || HAIR_COLORS[0];

  const glasses = c.glasses || 'none';
  const hijabStyle = c.hijabStyle || 'classic_wrap';
  const hairStyle = c.hairStyle || 'short_crop';
  const beardStyle = c.beardStyle || (gender === 'male' ? 'trimmed' : 'none');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`custom-avatar-svg ${className}`}
      style={{ display: 'inline-block', borderRadius: '50%', ...style }}
      aria-label={`${gender === 'male' ? 'Brother' : 'Sister'} Avatar`}
    >
      <defs>
        {/* Soft background glow */}
        <radialGradient id="bgGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#F1F5F9" stopOpacity="0" />
        </radialGradient>

        {/* Drop shadow for layers */}
        <filter id="softShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#000000" floodOpacity="0.12" />
        </filter>
      </defs>

      {/* Background circle */}
      <circle cx="50" cy="50" r="49" fill={gender === 'female' ? '#ECFDF5' : '#F0F9FF'} stroke="#E2E8F0" strokeWidth="2" />
      <circle cx="50" cy="50" r="49" fill="url(#bgGlow)" />

      {/* ── 1. BODY / SHOULDERS ──────────────────────────────────────── */}
      {gender === 'female' ? (
        // Sister Abaya / Dress
        <path
          d="M20 98 C20 80 32 74 50 74 C68 74 80 80 80 98 Z"
          fill={hijabCol.accent}
          filter="url(#softShadow)"
        />
      ) : (
        // Brother Thobe / Kurta
        <path
          d="M20 98 C20 80 32 74 50 74 C68 74 80 80 80 98 Z"
          fill="#334155"
          filter="url(#softShadow)"
        />
      )}

      {/* Neck */}
      <rect x="44" y="62" width="12" height="15" fill={skin.shadow} rx="4" />

      {/* ── 2. HEAD BASE ──────────────────────────────────────────────── */}
      {/* Face oval */}
      <ellipse cx="50" cy="50" rx="20" ry="24" fill={skin.hex} filter="url(#softShadow)" />

      {/* Ears (shown for brothers or under wraps) */}
      {gender === 'male' && hairStyle !== 'keffiyeh' && (
        <>
          <circle cx="29" cy="51" r="4.5" fill={skin.hex} />
          <circle cx="71" cy="51" r="4.5" fill={skin.hex} />
        </>
      )}

      {/* ── 3. BROTHER HAIR / HEADWEAR (Behind Face / Top) ───────────── */}
      {gender === 'male' && (
        <>
          {hairStyle === 'short_crop' && (
            <path
              d="M30 46 C29 32 37 24 50 24 C63 24 71 32 70 46 C67 33 60 29 50 29 C40 29 33 33 30 46 Z"
              fill={hairCol.hex}
            />
          )}

          {hairStyle === 'wavy_fade' && (
            <path
              d="M29 44 C28 28 36 21 50 21 C64 21 72 28 71 44 C67 29 58 26 50 26 C42 26 33 29 29 44 Z"
              fill={hairCol.hex}
            />
          )}

          {hairStyle === 'kufi_white' && (
            <path
              d="M29 46 C28 30 36 24 50 24 C64 24 72 30 71 46 C67 38 60 36 50 36 C40 36 33 38 29 46 Z"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
          )}

          {hairStyle === 'kufi_pattern' && (
            <g>
              <path
                d="M29 46 C28 30 36 24 50 24 C64 24 72 30 71 46 C67 38 60 36 50 36 C40 36 33 38 29 46 Z"
                fill="#047857"
              />
              <path d="M36 37 L50 33 L64 37" stroke="#FDE047" strokeWidth="1.5" fill="none" />
            </g>
          )}

          {hairStyle === 'keffiyeh' && (
            <g filter="url(#softShadow)">
              {/* Shemagh drape */}
              <path
                d="M24 88 C22 55 24 30 50 23 C76 30 78 55 76 88 L70 88 C68 62 66 38 50 33 C34 38 32 62 30 88 Z"
                fill="#F8FAFC"
                stroke="#DC2626"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
              {/* Agal rope */}
              <ellipse cx="50" cy="33" rx="20" ry="4" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
            </g>
          )}
        </>
      )}

      {/* ── 4. SISTER HIJAB ──────────────────────────────────────────── */}
      {gender === 'female' && (
        <g filter="url(#softShadow)">
          {hijabStyle === 'classic_wrap' && (
            <>
              {/* Outer Hood & Drapes */}
              <path
                d="M22 88 C18 60 22 26 50 24 C78 26 82 60 78 88 C70 80 62 76 50 76 C38 76 30 80 22 88 Z"
                fill={hijabCol.hex}
              />
              {/* Face Opening frame */}
              <path
                d="M32 46 C32 34 40 32 50 32 C60 32 68 34 68 46 C68 62 60 67 50 67 C40 67 32 62 32 46 Z"
                fill="none"
                stroke={hijabCol.accent}
                strokeWidth="3.5"
              />
              {/* Fold highlight */}
              <path d="M50 67 C47 72 45 76 43 85" stroke={hijabCol.accent} strokeWidth="2" fill="none" />
            </>
          )}

          {hijabStyle === 'draped_shawl' && (
            <>
              <path
                d="M20 92 C16 58 20 25 50 23 C80 25 84 58 80 92 C72 82 64 78 50 78 C36 78 28 82 20 92 Z"
                fill={hijabCol.hex}
              />
              <path
                d="M30 46 C30 33 39 31 50 31 C61 31 70 33 70 46 C70 63 61 68 50 68 C39 68 30 63 30 46 Z"
                fill="none"
                stroke={hijabCol.accent}
                strokeWidth="4"
              />
              {/* Crossed drape shawl */}
              <path d="M30 76 Q50 86 76 74" fill="none" stroke={hijabCol.accent} strokeWidth="3" />
            </>
          )}

          {hijabStyle === 'modern_turban' && (
            <>
              <path
                d="M29 44 C28 26 37 22 50 22 C63 22 72 26 71 44 C67 30 58 28 50 28 C42 28 33 30 29 44 Z"
                fill={hijabCol.hex}
              />
              <circle cx="50" cy="27" r="4.5" fill={hijabCol.accent} />
              <path d="M42 29 Q50 34 58 29" stroke={hijabCol.accent} strokeWidth="2" fill="none" />
            </>
          )}
        </g>
      )}

      {/* ── 5. FACIAL FEATURES ───────────────────────────────────────── */}
      {/* Eyebrows */}
      <path
        d="M38 43 Q43 41 47 43"
        stroke={hairCol.hex}
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M53 43 Q57 41 62 43"
        stroke={hairCol.hex}
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />

      {/* Eyes */}
      {/* Left eye */}
      <ellipse cx="42.5" cy="48" rx="3.5" ry="3.5" fill="#FFFFFF" />
      <circle cx="42.5" cy="48" r="2.2" fill={eyes.hex} />
      <circle cx="42.5" cy="48" r="1.1" fill="#09090B" />
      <circle cx="41.7" cy="47.2" r="0.6" fill="#FFFFFF" />

      {/* Right eye */}
      <ellipse cx="57.5" cy="48" rx="3.5" ry="3.5" fill="#FFFFFF" />
      <circle cx="57.5" cy="48" r="2.2" fill={eyes.hex} />
      <circle cx="57.5" cy="48" r="1.1" fill="#09090B" />
      <circle cx="56.7" cy="47.2" r="0.6" fill="#FFFFFF" />

      {/* Eyelashes for sisters */}
      {gender === 'female' && (
        <>
          <path d="M39 46 Q43 44 46 46" stroke="#1E293B" strokeWidth="1" fill="none" />
          <path d="M54 46 Q57 44 61 46" stroke="#1E293B" strokeWidth="1" fill="none" />
        </>
      )}

      {/* Nose */}
      <path d="M50 49 L49 54 L52 54" stroke={skin.shadow} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* Gentle peaceful smile */}
      <path d="M46 60 Q50 63 54 60" stroke="#991B1B" strokeWidth="1.6" strokeLinecap="round" fill="none" />

      {/* Soft cheek blush for sisters */}
      {gender === 'female' && (
        <>
          <ellipse cx="37" cy="54" rx="3" ry="1.8" fill="#F43F5E" opacity="0.25" />
          <ellipse cx="63" cy="54" rx="3" ry="1.8" fill="#F43F5E" opacity="0.25" />
        </>
      )}

      {/* ── 6. BROTHER BEARD / FACIAL HAIR ───────────────────────────── */}
      {gender === 'male' && beardStyle !== 'none' && (
        <g fill={hairCol.hex}>
          {beardStyle === 'stubble' && (
            <path
              d="M39 57 C39 67 44 71 50 71 C56 71 61 67 61 57 C61 60 58 64 50 64 C42 64 39 60 39 57 Z"
              fill={hairCol.hex}
              opacity="0.35"
            />
          )}

          {beardStyle === 'trimmed' && (
            <path
              d="M37 54 C37 68 43 72 50 72 C57 72 63 68 63 54 C60 63 56 66 50 66 C44 66 40 63 37 54 Z"
              filter="url(#softShadow)"
            />
          )}

          {beardStyle === 'sunnah_full' && (
            <path
              d="M36 53 C34 72 42 78 50 78 C58 78 66 72 64 53 C61 65 57 68 50 68 C43 68 39 65 36 53 Z"
              filter="url(#softShadow)"
            />
          )}

          {beardStyle === 'goatee' && (
            <path
              d="M46 58 C46 68 48 71 50 71 C52 71 54 68 54 58 C53 62 51 63 50 63 C49 63 47 62 46 58 Z"
              filter="url(#softShadow)"
            />
          )}
        </g>
      )}

      {/* ── 7. GLASSES ───────────────────────────────────────────────── */}
      {glasses === 'round_wire' && (
        <g stroke="#94A3B8" strokeWidth="1.5" fill="none">
          <circle cx="42.5" cy="48" r="6" />
          <circle cx="57.5" cy="48" r="6" />
          <line x1="48.5" y1="48" x2="51.5" y2="48" />
          <line x1="36.5" y1="47" x2="31" y2="46" />
          <line x1="63.5" y1="47" x2="69" y2="46" />
        </g>
      )}

      {glasses === 'rectangle_black' && (
        <g stroke="#0F172A" strokeWidth="1.8" fill="rgba(255, 255, 255, 0.15)">
          <rect x="36" y="43" width="13" height="10" rx="2" />
          <rect x="51" y="43" width="13" height="10" rx="2" />
          <line x1="49" y1="48" x2="51" y2="48" strokeWidth="2" />
          <line x1="36" y1="46" x2="31" y2="45" strokeWidth="1.5" />
          <line x1="64" y1="46" x2="69" y2="45" strokeWidth="1.5" />
        </g>
      )}

      {glasses === 'stylish_gold' && (
        <g stroke="#D97706" strokeWidth="1.5" fill="rgba(254, 240, 138, 0.12)">
          <path d="M36 45 C38 42 47 42 49 45 L48 53 C45 54 39 54 37 53 Z" />
          <path d="M51 45 C53 42 62 42 64 45 L63 53 C61 54 55 54 52 53 Z" />
          <line x1="49" y1="46" x2="51" y2="46" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
};

export default Avatar;
