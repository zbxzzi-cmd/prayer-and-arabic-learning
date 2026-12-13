/**
 * phraseBreakdown.js — Derives individual word-by-word items for any verse/phrase
 * and splits transliteration strings so doubled Shaddah consonants can be highlighted.
 */

export function getPhraseWords(phrase) {
  if (!phrase?.arabic) return [];
  if (Array.isArray(phrase.words) && phrase.words.length > 0) {
    return phrase.words;
  }

  const arabicWords = phrase.arabic.trim().split(/\s+/).filter(Boolean);
  const translitTokens = (phrase.transliteration || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return arabicWords.map((word, idx) => ({
    id: `${phrase.id}_w${idx + 1}`,
    ...(phrase?.needsWav2VecCrossCheck && /[ح]/.test(word) ? { needsWav2VecCrossCheck: true } : {}),
    arabic: word,
    transliteration:
      arabicWords.length === translitTokens.length ? translitTokens[idx] : '',
  }));
}

/**
 * Split a transliteration string into parts, flagging doubled Shaddah consonants
 * (e.g., ll, nn, yy, dd, mm, rr, ss, tt) so UI can highlight them cleanly.
 */
export function splitTranslitShaddah(text) {
  if (!text) return [];
  // Match doubled consonants (case-insensitive, excluding vowels a/e/i/o/u/y? Keep yy for Iyyaka!)
  const regex = /(ll|nn|yy|dd|mm|rr|ss|tt|zz|bb|hh)/gi;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), isShaddah: false });
    }
    parts.push({ text: match[0], isShaddah: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), isShaddah: false });
  }

  return parts;
}
