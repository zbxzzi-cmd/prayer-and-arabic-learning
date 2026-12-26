/**
 * chunkQuizUtils.js — Shared pure helpers for spoken meaning-chunks,
 * strict "Seen before" recognition, dynamic verse-grouped mastery rounds,
 * deduplication, and adaptive round-first choice generation.
 *
 * Used by ChunkBreakdownSheet, Level2Mastery, and FindThePieceGame.
 */

export const WORD_KEY_LABELS = {
  allah: 'Allah',
  rahman: 'RaHmaan',
  rahim: 'RaHeem',
  rabb: 'Rabb',
  yawm: 'Yawm',
  iyyaka: 'Iyyaka',
  sirat: 'Sirat',
};

export function getWordKeyLabel(wordKey) {
  if (!wordKey) return '';
  return WORD_KEY_LABELS[wordKey] || (wordKey.charAt(0).toUpperCase() + wordKey.slice(1));
}

export function sectionHasChunks(phrases) {
  if (!Array.isArray(phrases)) return false;
  return phrases.some(p => Array.isArray(p.chunks) && p.chunks.length > 0);
}

export function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeMeaning(str) {
  return (str || '').trim().toLowerCase();
}

function chunkPairKey(chunk) {
  return `${(chunk?.arabic || '').trim()}||${normalizeMeaning(chunk?.meaning)}`;
}

/**
 * Return a Set of wordKeys that appeared in a STRICTLY EARLIER, DIFFERENT phrase
 * that the learner has already encountered (either in ProgressService or earlier
 * in the current session). Never matches a phrase against itself or later verses.
 */
export function getSeenWordKeys(allPhrases, currentPhraseId, completedPhraseIds = [], sessionSeenPhraseIds = []) {
  const seen = new Set();
  if (!Array.isArray(allPhrases) || !currentPhraseId) return seen;

  const currentIndex = allPhrases.findIndex(p => p.id === currentPhraseId);
  if (currentIndex <= 0) return seen;

  const encounteredIds = new Set([
    ...(Array.isArray(completedPhraseIds) ? completedPhraseIds : []),
    ...(Array.isArray(sessionSeenPhraseIds) ? sessionSeenPhraseIds : []),
  ]);

  for (let i = 0; i < currentIndex; i++) {
    const phrase = allPhrases[i];
    if (!phrase || phrase.id === currentPhraseId) continue;
    if (!encounteredIds.has(phrase.id)) continue;
    if (!Array.isArray(phrase.chunks)) continue;

    phrase.chunks.forEach(chunk => {
      if (chunk.wordKey) seen.add(chunk.wordKey);
    });
  }

  return seen;
}

/**
 * Flatten chunks across phrases with full verse context metadata
 * and deduplicate identical (arabic, meaning) pairs.
 */
export function dedupeChunkPool(phrases) {
  const seenKeys = new Set();
  const pool = [];
  if (!Array.isArray(phrases)) return pool;

  phrases.forEach((phrase, pIdx) => {
    if (!Array.isArray(phrase.chunks)) return;
    phrase.chunks.forEach((chunk, cIdx) => {
      const pairKey = chunkPairKey(chunk);
      if (seenKeys.has(pairKey)) return;
      seenKeys.add(pairKey);
      pool.push({
        id: `${phrase.id}_c${cIdx}`,
        phraseId: phrase.id,
        verseNumber: pIdx + 1,
        verseLabel: `Verse ${pIdx + 1}`,
        verseTranslit: phrase.transliteration || '',
        verseTranslation: phrase.translation || '',
        verseArabic: phrase.arabic || '',
        arabic: chunk.arabic,
        transliteration: chunk.transliteration,
        meaning: chunk.meaning,
        wordKey: chunk.wordKey || null,
        note: chunk.note || null,
        audio: chunk.audio || null,
      });
    });
  });

  return pool;
}

/**
 * Dynamically group consecutive verses into bite-sized mastery rounds
 * of ~5–8 unique (arabic, meaning) chunks.
 *
 * For Surah Al-Fatiha (21 unique chunks across 1:1–1:7):
 *   Round 1: Verses 1–2 (7 chunks; notes that Verse 3 repeats 1:1's ar-RaHmaan & ar-RaHeem)
 *   Round 2: Verses 4–5 (7 chunks)
 *   Round 3: Verses 6–7 (7 chunks)
 */
export function buildMasteryRounds(phrases, targetSize = 7) {
  if (!Array.isArray(phrases) || phrases.length === 0) return [];

  const seenPairs = new Map(); // pairKey -> { verseNumber, transliteration }
  const verseGroups = [];

  phrases.forEach((phrase, pIdx) => {
    if (!Array.isArray(phrase.chunks) || phrase.chunks.length === 0) return;
    const verseNumber = pIdx + 1;
    const uniqueChunks = [];
    const repeatedChunks = [];

    phrase.chunks.forEach((chunk, cIdx) => {
      const key = chunkPairKey(chunk);
      if (seenPairs.has(key)) {
        repeatedChunks.push({
          ...chunk,
          firstVerseNumber: seenPairs.get(key).verseNumber,
        });
        return;
      }
      seenPairs.set(key, { verseNumber, transliteration: chunk.transliteration });
      uniqueChunks.push({
        id: `${phrase.id}_c${cIdx}`,
        phraseId: phrase.id,
        verseNumber,
        verseLabel: `Verse ${verseNumber}`,
        verseTranslit: phrase.transliteration || '',
        verseTranslation: phrase.translation || '',
        verseArabic: phrase.arabic || '',
        arabic: chunk.arabic,
        transliteration: chunk.transliteration,
        meaning: chunk.meaning,
        wordKey: chunk.wordKey || null,
        note: chunk.note || null,
        audio: chunk.audio || null,
      });
    });

    if (uniqueChunks.length > 0) {
      verseGroups.push({
        phrase,
        verseNumber,
        verseLabel: `Verse ${verseNumber}`,
        uniqueChunks,
        repeatNotes: [],
      });
    } else if (repeatedChunks.length > 0 && verseGroups.length > 0) {
      // Attach a calm note to the round containing the repeated first verse (e.g., Verse 3 repeats Verse 1)
      const firstRef = repeatedChunks[0].firstVerseNumber;
      const targetGroup = verseGroups.find(g => g.verseNumber === firstRef) || verseGroups[verseGroups.length - 1];
      const names = repeatedChunks.map(c => c.transliteration).join(' & ');
      targetGroup.repeatNotes.push(
        `Verse ${verseNumber} repeats ${names} from Verse ${firstRef}`
      );
    }
  });

  const rounds = [];
  let currentGroups = [];
  let currentCount = 0;

  const flushRound = () => {
    if (currentGroups.length === 0) return;
    const roundIdx = rounds.length + 1;
    const firstVerse = currentGroups[0].verseNumber;
    const lastVerse = currentGroups[currentGroups.length - 1].verseNumber;
    const verseRange = firstVerse === lastVerse
      ? `Verse ${firstVerse}`
      : `Verses ${firstVerse}–${lastVerse}`;
    const items = currentGroups.flatMap(g => g.uniqueChunks);
    const repeatNotes = currentGroups.flatMap(g => g.repeatNotes);
    rounds.push({
      id: `round_${roundIdx}`,
      roundNumber: roundIdx,
      title: `Round ${roundIdx}`,
      verseRange,
      verseGroups: currentGroups,
      items,
      repeatNotes,
    });
    currentGroups = [];
    currentCount = 0;
  };

  verseGroups.forEach(group => {
    const projected = currentCount + group.uniqueChunks.length;
    if (currentGroups.length > 0 && projected > targetSize + 1) {
      flushRound();
    }
    currentGroups.push(group);
    currentCount += group.uniqueChunks.length;
    if (currentCount >= targetSize) {
      flushRound();
    }
  });

  flushRound();
  return rounds;
}

/**
 * Build a balanced mixed practice question queue (default max 10) for Play tab.
 * Shuffles the FULL deduplicated pool first so replays cover all verses evenly,
 * and avoids quizzing two chunks with the same wordKey in the same round when possible.
 */
export function buildLevel2Questions(phrases, maxQuestions = 10) {
  const fullPool = shuffleArray(dedupeChunkPool(phrases));
  const selected = [];
  const usedWordKeys = new Set();
  const deferred = [];

  for (const item of fullPool) {
    if (selected.length >= maxQuestions) break;
    if (item.wordKey && usedWordKeys.has(item.wordKey)) {
      deferred.push(item);
      continue;
    }
    selected.push(item);
    if (item.wordKey) usedWordKeys.add(item.wordKey);
  }

  for (const item of deferred) {
    if (selected.length >= maxQuestions) break;
    const sameWordAlready = item.wordKey && selected.some(s => s.wordKey === item.wordKey);
    if (!sameWordAlready) {
      selected.push(item);
    }
  }

  return {
    questions: selected,
    pool: fullPool,
  };
}

/**
 * Build 2–4 adaptive answer choices for a single target chunk.
 * Draws distractors from primaryPool FIRST (e.g., that round's own 7 chunks),
 * and only falls back to fallbackPool if primaryPool lacks enough distinct options.
 * Never includes two choices sharing the same wordKey, arabic, or meaning
 * — protecting BOTH Meaning -> Arabic and Arabic -> Meaning directions equally.
 */
export function buildAdaptiveChoices(target, primaryPool, maxChoices = 4, fallbackPool = []) {
  if (!target) return [];

  const targetMeaning = normalizeMeaning(target.meaning);
  const targetArabic = (target.arabic || '').trim();
  const usedWordKeys = new Set(target.wordKey ? [target.wordKey] : []);
  const usedMeanings = new Set([targetMeaning]);
  const usedArabic = new Set([targetArabic]);

  const distractors = [];

  const tryPickFrom = (source) => {
    if (!Array.isArray(source)) return;
    const shuffled = shuffleArray(source);
    for (const candidate of shuffled) {
      if (distractors.length >= maxChoices - 1) break;
      const candMeaning = normalizeMeaning(candidate.meaning);
      const candArabic = (candidate.arabic || '').trim();

      if (candArabic === targetArabic) continue;
      if (usedArabic.has(candArabic)) continue;
      if (usedMeanings.has(candMeaning)) continue;
      if (candidate.wordKey && usedWordKeys.has(candidate.wordKey)) continue;

      distractors.push(candidate);
      usedArabic.add(candArabic);
      usedMeanings.add(candMeaning);
      if (candidate.wordKey) usedWordKeys.add(candidate.wordKey);
    }
  };

  tryPickFrom(primaryPool);
  if (distractors.length < maxChoices - 1 && Array.isArray(fallbackPool) && fallbackPool.length > 0) {
    tryPickFrom(fallbackPool);
  }

  return shuffleArray([target, ...distractors]);
}
