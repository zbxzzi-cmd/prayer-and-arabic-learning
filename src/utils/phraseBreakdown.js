/**
 * phraseBreakdown.js — Derives individual word-by-word items for any verse/phrase
 * and splits transliteration strings so doubled Shaddah consonants can be highlighted.
 */

const ARABIC_LETTER_REGEX = /[\u0621-\u064A\u0671]/;

export function getPhraseWords(phrase) {
  if (!phrase?.arabic || phrase?.isInstructional) return [];
  if (Array.isArray(phrase.words) && phrase.words.length > 0) {
    return phrase.words;
  }

  const arabicWords = phrase.arabic.trim().split(/\s+/).filter(Boolean);
  const translitTokens = (phrase.transliteration || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const items = [];
  arabicWords.forEach((word, idx) => {
    // Skip junk non-word tokens (e.g. "...", "(×٣)") WITHOUT shifting _w* indices on recorded phrases
    if (!ARABIC_LETTER_REGEX.test(word)) return;
    items.push({
      id: `${phrase.id}_w${idx + 1}`,
      ...(phrase?.needsWav2VecCrossCheck && /[ح]/.test(word) ? { needsWav2VecCrossCheck: true } : {}),
      arabic: word,
      transliteration:
        arabicWords.length === translitTokens.length ? translitTokens[idx] : '',
    });
  });

  return items;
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
