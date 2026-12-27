/**
 * chunkQuizUtils.js — Shared pure helpers for spoken meaning-chunks,
 * strict "Seen before" recognition, dynamic verse-grouped mastery rounds,
 * deduplication, and adaptive round-first choice generation.
 *
 * Used by ChunkBreakdownSheet, Level2Mastery, and FindThePieceGame.
 */

export const WORD_KEY_LABELS = {
  allah: 'Allah',
  akbar: 'Akbar',
  rahman: 'RaHmaan',
  rahim: 'RaHeem',
  rabb: 'Rabb',
  hamd: 'Hamd',
  yawm: 'Yawm',
  iyyaka: 'Iyyaka',
  sirat: 'Sirat',
  ahad: 'AHad',
  samad: 'Sawmudd',
  subhan: 'SubHaan',
  muhammad: 'Muhammad',
  aal: 'Aali Muhammad',
  salawat: 'Salawat',
  istighfar: 'Istighfar',
  tawbah: 'Tawbah',
  ashhadu: 'Ash-hadu',
  salam: 'Salam',
  rahmah: 'RaHmah',
  barakah: 'Barakah',
};

export function getWordKeyLabel(wordKey) {
  if (!wordKey) return '';
  return WORD_KEY_LABELS[wordKey] || (wordKey.charAt(0).toUpperCase() + wordKey.slice(1));
}

export function sectionHasChunks(phrases) {
  if (!Array.isArray(phrases)) return false;
  return phrases.some(p => Array.isArray(p.chunks) && p.chunks.length > 0);
}

/**
 * Returns true only when a section's active-mode phrases have at least minUnique
 * deduplicated chunks (prevents showing a bloated Level 2 flow for 2-word sections like Takbir).
 */
export function sectionHasMasteryChunks(phrases, minUnique = 3) {
  if (!Array.isArray(phrases)) return false;
  return dedupeChunkPool(phrases).length >= minUnique;
}

/**
 * Isolate Simple Mode round IDs from Full Mode round IDs for sections whose
 * phrase lists differ by mode, while keeping Fatiha/Ikhlas/Full Mode IDs
 * ('round_1', 'round_2', ...) 100% backward compatible.
 */
export function getLevel2RoundIdPrefix(sectionId, mode) {
  if (
    (sectionId === 'ruku' ||
      sectionId === 'sujood' ||
      sectionId === 'tashahhud' ||
      sectionId === 'tasbihat' ||
      sectionId === 'tasleem') &&
    mode === 'simple'
  ) {
    return 'simple_';
  }
  return '';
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

function wordKeyMeaningKey(chunk) {
  if (!chunk?.wordKey) return null;
  return `${chunk.wordKey}||${normalizeMeaning(chunk?.meaning)}`;
}

/**
 * Return a Set of wordKeys that appeared in a STRICTLY EARLIER, DIFFERENT phrase
 * that the learner has already encountered — either earlier in the current section
 * OR in a strictly earlier prayer section (by curriculum order when crossSectionContext
 * is provided). Never matches a phrase against itself or future verses/sections.
 */
export function getSeenWordKeys(
  allPhrases,
  currentPhraseId,
  completedPhraseIds = [],
  sessionSeenPhraseIds = [],
  crossSectionContext = null
) {
  const seen = new Set();
  if (!Array.isArray(allPhrases) || !currentPhraseId) return seen;

  // 1. Cross-section lookup: strictly earlier prayer sections in curriculum order
  if (
    crossSectionContext &&
    Array.isArray(crossSectionContext.sections) &&
    crossSectionContext.currentSectionId &&
    typeof crossSectionContext.getSectionPhrases === 'function' &&
    typeof crossSectionContext.isEarlierPhraseEncountered === 'function'
  ) {
    const currentSecIdx = crossSectionContext.sections.findIndex(
      s => s.id === crossSectionContext.currentSectionId
    );
    if (currentSecIdx > 0) {
      for (let s = 0; s < currentSecIdx; s++) {
        const earlierSection = crossSectionContext.sections[s];
        if (!earlierSection) continue;
        const activeEarlierPhrases = crossSectionContext.getSectionPhrases(earlierSection) || [];
        for (const phrase of activeEarlierPhrases) {
          if (!phrase || phrase.id === currentPhraseId) continue;
          if (!crossSectionContext.isEarlierPhraseEncountered(earlierSection.id, phrase.id)) continue;
          if (!Array.isArray(phrase.chunks)) continue;
          phrase.chunks.forEach(chunk => {
            if (chunk.wordKey) seen.add(chunk.wordKey);
          });
        }
      }
    }
  }

  // 2. Same-section lookup: strictly earlier phrases in the current section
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
 * and deduplicate identical (arabic, meaning) pairs AND identical (wordKey, meaning)
 * pairs (e.g., Allahi + Allahu both meaning "Allah").
 */
export function dedupeChunkPool(phrases) {
  const seenKeys = new Set();
  const seenWordMeanings = new Set();
  const pool = [];
  if (!Array.isArray(phrases)) return pool;

  phrases.forEach((phrase, pIdx) => {
    if (!Array.isArray(phrase.chunks)) return;
    phrase.chunks.forEach((chunk, cIdx) => {
      const pairKey = chunkPairKey(chunk);
      const wkKey = wordKeyMeaningKey(chunk);
      if (seenKeys.has(pairKey)) return;
      if (wkKey && seenWordMeanings.has(wkKey)) return;
      seenKeys.add(pairKey);
      if (wkKey) seenWordMeanings.add(wkKey);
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
 * of ~5–8 unique quiz chunks.
 *
 * Guardrail: displayChunks ALWAYS keeps every word in the verse so
 * Review-in-Context displays complete verses; uniqueChunks deduplicates
 * only the quiz question list (by (arabic, meaning) AND (wordKey, meaning)).
 *
 * Optional idPrefix isolates Simple vs. Full Mode round IDs (default '' preserves
 * existing Surah Al-Fatiha 'round_1', 'round_2', 'round_3' IDs).
 */
export function buildMasteryRounds(phrases, targetSize = 7, idPrefix = '') {
  if (!Array.isArray(phrases) || phrases.length === 0) return [];

  const seenPairs = new Map(); // pairKey -> { verseNumber, transliteration }
  const seenWordMeanings = new Map(); // wordKey||meaning -> { verseNumber, transliteration }
  const verseGroups = [];

  phrases.forEach((phrase, pIdx) => {
    if (!Array.isArray(phrase.chunks) || phrase.chunks.length === 0) return;
    const verseNumber = pIdx + 1;
    const displayChunks = [];
    const uniqueChunks = [];
    const repeatedChunks = [];

    phrase.chunks.forEach((chunk, cIdx) => {
      const enriched = {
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
      };
      displayChunks.push(enriched);

      const key = chunkPairKey(chunk);
      const wkKey = wordKeyMeaningKey(chunk);
      if (seenPairs.has(key)) {
        repeatedChunks.push({
          ...chunk,
          firstVerseNumber: seenPairs.get(key).verseNumber,
        });
        return;
      }
      if (wkKey && seenWordMeanings.has(wkKey)) {
        repeatedChunks.push({
          ...chunk,
          firstVerseNumber: seenWordMeanings.get(wkKey).verseNumber,
        });
        return;
      }
      seenPairs.set(key, { verseNumber, transliteration: chunk.transliteration });
      if (wkKey) {
        seenWordMeanings.set(wkKey, { verseNumber, transliteration: chunk.transliteration });
      }
      uniqueChunks.push(enriched);
    });

    if (uniqueChunks.length > 0) {
      verseGroups.push({
        phrase,
        verseNumber,
        verseLabel: `Verse ${verseNumber}`,
        displayChunks,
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
      id: `${idPrefix}round_${roundIdx}`,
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
