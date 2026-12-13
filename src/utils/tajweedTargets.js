/**
 * tajweedTargets.js — Deterministic Arabic-to-Tajweed-v2 phoneme target generator
 * and aligned Ja'fari prayer-validity mistake detector.
 *
 * Designed specifically around tajweed-v2's 42-token phoneme inventory:
 *   Consonants: ء ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي
 *   Vowels/Marks: َ (fatha) ُ (damma) ِ (kasra) ا (alif) ۦ (ya-madd) ۥ (waw-madd)
 */

const DIACRITIC_SET = new Set(['َ', 'ُ', 'ِ', 'ّ', 'ْ', 'ً', 'ٌ', 'ٍ', 'ٰ']);
const SHORT_VOWELS = new Set(['َ', 'ُ', 'ِ']);
const TANWEEN_MAP = {
  'ً': 'َ',
  'ٌ': 'ُ',
  'ٍ': 'ِ',
};
const SUN_LETTERS = new Set(['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ن', 'ل']);

const ALLAH_BASE_WORDS = new Set(['الله', 'اللهم', 'لله', 'بالله', 'تالله', 'والله', 'فالله']);

// Heavy/Tafkheem letters & confusion families
const CONFUSABLE_CONSONANTS = new Set([
  'ح', 'ه', 'خ',
  'ع', 'ء',
  'ظ', 'ذ', 'ز',
  'ض', 'د',
  'ص', 'س',
  'ط', 'ت',
  'ق', 'ك',
  'غ',
]);

function stripPunctuationAndRepeatSuffix(arabicText) {
  let clean = String(arabicText || '').trim();
  // Remove "... (سورة الفاتحة)" continuation placeholder if present
  const ellipsisIdx = clean.indexOf('...');
  if (ellipsisIdx > 0) {
    clean = clean.slice(0, ellipsisIdx).trim();
  }
  // Remove repetition tags like (×٣) or (x3)
  clean = clean.replace(/[（(]\s*[×xX]?\s*[\d٣]+\s*[)）]/g, '');
  // Remove general punctuation while preserving Arabic letters & combining marks
  clean = clean.replace(/[^\u0621-\u0652\u0670\s]/g, ' ');
  return clean.replace(/\s+/g, ' ').trim();
}

function stripDiacriticsOnly(word) {
  return String(word || '').replace(/[\u064B-\u0652\u0670]/g, '');
}

/**
 * Parse a single vowelled Arabic word into base letter + attached marks.
 * Note: handles common ordering variations between Shaddah (ّ) and vowels (َُِٰ).
 */
function parseArabicLetters(word) {
  const letters = [];
  for (const ch of word) {
    if (DIACRITIC_SET.has(ch)) {
      if (letters.length > 0) {
        const cur = letters[letters.length - 1];
        if (ch === 'ّ') cur.hasShaddah = true;
        else if (ch === 'ْ') cur.hasSukun = true;
        else if (ch === 'ٰ') cur.hasDaggerAlif = true;
        else if (TANWEEN_MAP[ch]) cur.tanween = ch;
        else if (SHORT_VOWELS.has(ch)) cur.vowel = ch;
      }
    } else {
      letters.push({
        base: ch,
        vowel: null,
        hasShaddah: false,
        hasSukun: false,
        hasDaggerAlif: false,
        tanween: null,
      });
    }
  }
  return letters;
}

/**
 * Normalize recognized tajweed-v2 text cleanly into single phoneme tokens.
 */
export function tokenizeTajweedText(text) {
  return [...String(text || '').replace(/\s+/g, '')];
}

/**
 * Convert a verified phrase.arabic string into structured tajweed-v2 target units
 * plus boundary/word annotations for all 6 prayer sections & breakdown segments.
 */
export function buildTajweedTarget(arabicText, phraseMeta = null) {
  const cleanedArabic = stripPunctuationAndRepeatSuffix(arabicText);
  const words = cleanedArabic.split(/\s+/).filter(Boolean);
  const phraseId = phraseMeta?.id || '';

  const units = [];
  const wordInfos = [];
  const sunBoundaries = [];
  const waslBoundaries = [];
  const shaddahHoldUnits = [];
  const maddLazimSpans = [];

  const secondAlayhimWordIdx = words.reduce(
    (found, w, idx) => (stripDiacriticsOnly(w) === 'عليهم' ? idx : found),
    -1
  );
  const firstAlayhimWordIdx = words.findIndex((w) => stripDiacriticsOnly(w) === 'عليهم');

  const pushUnit = (unit) => {
    const idx = units.length;
    units.push({ index: idx, ...unit });
    return idx;
  };

  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const word = words[wIdx];
    const nextWord = wIdx + 1 < words.length ? words[wIdx + 1] : null;
    const isFirstWord = wIdx === 0;
    const isLastWord = wIdx === words.length - 1;
    const letters = parseArabicLetters(word);
    const bare = stripDiacriticsOnly(word);
    const nextBare = nextWord ? stripDiacriticsOnly(nextWord) : '';

    const wordStartIdx = units.length;
    const isMaghdubWord = phraseId.includes('fatiha_7') && bare === 'المغضوب';
    const isUnstressedSecondAlayhim =
      phraseId.includes('fatiha_7') &&
      bare === 'عليهم' &&
      wIdx === secondAlayhimWordIdx &&
      secondAlayhimWordIdx !== firstAlayhimWordIdx;
    const isBismillahFirstWord = phraseId.includes('fatiha_1') && bare === 'بسم';

    // Detect "ال..." or "اللَّه..." connecting forms
    const startsWithBareAlif = letters[0]?.base === 'ا' && !letters[0]?.vowel;
    const startsWithFathaAlif = letters[0]?.base === 'ا' && letters[0]?.vowel === 'َ'; // e.g. اَللَّهُ
    const startsWithAlPrefix =
      (startsWithBareAlif || startsWithFathaAlif) && letters[1]?.base === 'ل';

    const nextStartsWithAl =
      nextWord &&
      (nextWord.startsWith('ال') || ALLAH_BASE_WORDS.has(nextBare)); // connects into silent Hamzat al-Wasl of next word

    // Special Quranic word: اللَّه / اللَّهُ / اللَّهِ / اللَّهَ (and لِلَّهِ, اللَّهُمَّ)
    if (ALLAH_BASE_WORDS.has(bare)) {
      let startIdx = 0;
      if (letters[0].base === 'ل' && letters[1]?.base === 'ل') {
        // لِلَّهِ -> single prefix لِ + doubled لل
        pushUnit({
          char: 'ل',
          kind: 'consonant',
          wordIdx: wIdx,
          wordArabic: word,
        });
        if (letters[0].vowel) {
          pushUnit({
            char: letters[0].vowel,
            kind: 'vowel',
            wordIdx: wIdx,
            wordArabic: word,
          });
        }
        startIdx = 1;
      } else if (letters[0].base === 'و' || letters[0].base === 'ب' || letters[0].base === 'ف' || letters[0].base === 'ت') {
        pushUnit({
          char: letters[0].base,
          kind: 'consonant',
          wordIdx: wIdx,
          wordArabic: word,
        });
        if (letters[0].vowel) {
          pushUnit({
            char: letters[0].vowel,
            kind: 'vowel',
            wordIdx: wIdx,
            wordArabic: word,
          });
        }
        // Check if second char is silent 'ا' of وَاللَّهُ
        if (letters[1]?.base === 'ا') {
          waslBoundaries.push({ wordIdx: wIdx, unitPos: units.length, wordArabic: word });
          startIdx = 2;
        } else {
          startIdx = 1;
        }
      } else if (letters[0].base === 'ا') {
        if (isFirstWord) {
          // Initial Takbir / Allahu As-Samad: pronounces ءَ
          pushUnit({ char: 'ء', kind: 'consonant', wordIdx: wIdx, wordArabic: word, optionalSoftHamza: true });
          pushUnit({ char: 'َ', kind: 'vowel', wordIdx: wIdx, wordArabic: word, optionalInitialVowel: true });
        } else {
          // Mid-phrase Allah: silent Hamzat al-Wasl
          waslBoundaries.push({ wordIdx: wIdx, unitPos: units.length, wordArabic: word });
        }
        startIdx = 1;
      }

      // Skip extra 'ا' if bare started with لل after لِ (startIdx already points at the shaddah لّ)
      // Emit doubled 'ل' + 'ل' for Allah's divine Lam-Shaddah
      const lam1Idx = pushUnit({
        char: 'ل',
        kind: 'consonant',
        wordIdx: wIdx,
        wordArabic: word,
      });
      const lam2Idx = pushUnit({
        char: 'ل',
        kind: 'consonant',
        wordIdx: wIdx,
        wordArabic: word,
        isShaddahHold: true,
        shaddahLeadIdx: lam1Idx,
      });
      shaddahHoldUnits.push({ wordIdx: wIdx, wordArabic: word, char: 'ل', firstIdx: lam1Idx, holdIdx: lam2Idx });

      // Allah long vowel: َ ا (with optional second ا)
      pushUnit({ char: 'َ', kind: 'vowel', wordIdx: wIdx, wordArabic: word });
      pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word, optionalMadd: false });
      pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });

      // Find the ه letter after the Lams
      const haPos = letters.findIndex((l, idx) => idx >= startIdx && l.base === 'ه');
      if (haPos !== -1) {
        const ha = letters[haPos];
        pushUnit({ char: 'ه', kind: 'consonant', wordIdx: wIdx, wordArabic: word });
        if (ha.vowel) {
          const isFinalLetter = haPos === letters.length - 1 && isLastWord;
          pushUnit({
            char: ha.vowel,
            kind: 'vowel',
            wordIdx: wIdx,
            wordArabic: word,
            optional: isFinalLetter, // waqf at end of phrase
          });
        }
        // Suffix letters for اللَّهُمَّ
        for (let k = haPos + 1; k < letters.length; k++) {
          const suf = letters[k];
          const sufIsLast = k === letters.length - 1 && isLastWord;
          const cIdx = pushUnit({ char: suf.base, kind: 'consonant', wordIdx: wIdx, wordArabic: word });
          if (suf.hasShaddah) {
            const hIdx = pushUnit({
              char: suf.base,
              kind: 'consonant',
              wordIdx: wIdx,
              wordArabic: word,
              isShaddahHold: true,
              shaddahLeadIdx: cIdx,
            });
            shaddahHoldUnits.push({ wordIdx: wIdx, wordArabic: word, char: suf.base, firstIdx: cIdx, holdIdx: hIdx });
          }
          if (suf.vowel) {
            pushUnit({ char: suf.vowel, kind: 'vowel', wordIdx: wIdx, wordArabic: word, optional: sufIsLast });
          }
        }
      }

      wordInfos.push({ wordIdx: wIdx, word, bare, startIdx: wordStartIdx, endIdx: units.length - 1 });
      continue;
    }

    // Standard word processing
    for (let i = 0; i < letters.length; i++) {
      const lt = letters[i];
      const nextLt = i + 1 < letters.length ? letters[i + 1] : null;
      const prevLt = i > 0 ? letters[i - 1] : null;
      const isFinalLetterOfPhrase = isLastWord && i === letters.length - 1;
      const isSecondToLastAlifVowel = false;

      // 1. Definite article "ال" at index 0
      if (i === 0 && startsWithAlPrefix && letters.length > 2) {
        // Special case: الَّذِينَ / الَّتِي — the SINGLE 'ل' has Shaddah ّ (it IS the Sun letter, so do NOT skip index 1!)
        const lamItselfIsShaddah = letters[1]?.base === 'ل' && letters[1]?.hasShaddah;
        const afterAl = letters[2];
        const isSun = !lamItselfIsShaddah && afterAl && (SUN_LETTERS.has(afterAl.base) || afterAl.hasShaddah);

        if (isFirstWord) {
          // Opening Al- starts with ءَ (unless Sun letter still drops ل!)
          pushUnit({ char: 'ء', kind: 'consonant', wordIdx: wIdx, wordArabic: word });
          pushUnit({ char: 'َ', kind: 'vowel', wordIdx: wIdx, wordArabic: word });
        } else {
          // Mid-phrase connecting Alif is ALWAYS silent (Hamzat al-Wasl)
          waslBoundaries.push({ wordIdx: wIdx, unitPos: units.length, wordArabic: word });
        }

        if (lamItselfIsShaddah) {
          // Skip ONLY the connecting Alif (index 0) and let standard loop emit doubled لّ at i=1
          continue;
        }

        if (isSun) {
          // Sun-letter 'ل' MUST stay silent (even at start of a standalone breakdown segment)
          sunBoundaries.push({
            wordIdx: wIdx,
            unitPos: units.length,
            wordArabic: word,
            sunLetter: afterAl.base,
            isPhraseStart: isFirstWord,
          });
          // Skip index 1 ('ل') completely!
          i = 1;
          continue;
        } else {
          // Moon-letter 'ل' is pronounced clearly
          pushUnit({ char: 'ل', kind: 'consonant', wordIdx: wIdx, wordArabic: word });
          i = 1;
          continue;
        }
      }

      // 2. Hamzah forms (أ إ آ ء)
      if (lt.base === 'آ') {
        // Long Madda Alif -> ءَ ا ا
        pushUnit({ char: 'ء', kind: 'consonant', wordIdx: wIdx, wordArabic: word });
        pushUnit({ char: 'َ', kind: 'vowel', wordIdx: wIdx, wordArabic: word });
        pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word });
        pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });
        continue;
      }

      if (lt.base === 'أ' || lt.base === 'إ' || lt.base === 'ء') {
        // Inside Al-A'la (الْأَعْلَىٰ) etc., 'أ' is pronounced ءَ
        pushUnit({ char: 'ء', kind: 'consonant', wordIdx: wIdx, wordArabic: word });
        if (lt.vowel) {
          pushUnit({ char: lt.vowel, kind: 'vowel', wordIdx: wIdx, wordArabic: word, optional: isFinalLetterOfPhrase });
        }
        continue;
      }

      // 3. Long Alif / Alif Maqsurah (ا / ى) when preceded by vowel / as silent spelling letter
      if (lt.base === 'ا' || lt.base === 'ى') {
        // Case A: Bare connecting Alif after prefix (e.g. وَالْحَمْدُ / وَالَّذِينَ / بِسْمِ -> no ا in word, except وَالْحَمْدُ has ا after و!)
        if (
          lt.base === 'ا' &&
          !lt.vowel &&
          prevLt &&
          ['و', 'ب', 'ف', 'ك'].includes(prevLt.base) &&
          i === 1 &&
          nextLt?.base === 'ل'
        ) {
          // Silent connecting Hamzat al-Wasl (وَالْحَمْدُ / وَالضَّالِّينَ / وَلَا الضَّالِّينَ)
          waslBoundaries.push({ wordIdx: wIdx, unitPos: units.length, wordArabic: word });
          const afterAl = letters[i + 2];
          if (afterAl && (SUN_LETTERS.has(afterAl.base) || afterAl.hasShaddah)) {
            sunBoundaries.push({
              wordIdx: wIdx,
              unitPos: units.length,
              wordArabic: word,
              sunLetter: afterAl.base,
              isPhraseStart: false,
            });
            i = i + 1; // Skip silent 'ل' too!
          }
          continue;
        }

        // Case B: Initial Alif at index 0 of a verb/noun (اهْدِنَا -> ءِ or ءَ / اسْتِغْفَار)
        if (i === 0 && lt.base === 'ا' && !lt.vowel) {
          if (isFirstWord) {
            pushUnit({ char: 'ء', kind: 'consonant', wordIdx: wIdx, wordArabic: word });
            pushUnit({ char: 'ِ', kind: 'vowel', wordIdx: wIdx, wordArabic: word });
          } else {
            waslBoundaries.push({ wordIdx: wIdx, unitPos: units.length, wordArabic: word });
          }
          continue;
        }

        // Case C: Trailing Alif in "وَلَا" followed immediately by Hamzat al-Wasl ("الضَّالِّينَ") -> shortened to fatha in Waṣl
        if (isLastWord === false && i === letters.length - 1 && nextStartsWithAl && lt.base === 'ا') {
          // e.g., وَلَا الضَّالِّينَ or اهْدِنَا الصِّرَاطَ -> connecting vowel is short fatha, NOT doubled ا ا
          continue;
        }

        // Case D: Silent Alif after Fathatan (كُفُوًا)
        if (prevLt?.tanween === 'ً' && i === letters.length - 1) {
          continue;
        }

        // Case E: Standard Madd Alif / Alif Maqsurah (after Fatha)
        if (prevLt?.vowel === 'َ' || !lt.vowel) {
          // Check binding Madd Lazim (e.g. الضَّالِّينَ: 'ا' followed by Shaddah consonant)
          if (nextLt && nextLt.hasShaddah) {
            const maddStart = units.length;
            pushUnit({ char: 'ا', kind: 'madd_lazim', wordIdx: wIdx, wordArabic: word });
            pushUnit({ char: 'ا', kind: 'madd_lazim', wordIdx: wIdx, wordArabic: word });
            pushUnit({ char: 'ا', kind: 'madd_lazim', wordIdx: wIdx, wordArabic: word, optional: true });
            maddLazimSpans.push({
              wordIdx: wIdx,
              wordArabic: word,
              startIdx: maddStart,
              endIdx: units.length - 1,
            });
          } else {
            // Normal Madd: usually 'ا' + optional second 'ا' (or 'اا' like tajweed-v2 loves!)
            pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word });
            pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });
          }
          continue;
        }
      }

      // 4. Long Yaa Madd (ي after Kasra without its own vowel/tanween/shaddah) vs consonant ي
      const isYaaMadd =
        lt.base === 'ي' &&
        !lt.hasShaddah &&
        !lt.vowel &&
        !lt.tanween &&
        !lt.hasSukun &&
        prevLt?.vowel === 'ِ';

      if (isYaaMadd) {
        pushUnit({ char: 'ۦ', kind: 'madd', wordIdx: wIdx, wordArabic: word });
        pushUnit({ char: 'ۦ', kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });
        continue;
      }

      // 5. Long Waw Madd (و after Damma without its own vowel/tanween/shaddah) vs consonant و
      const isWawMadd =
        lt.base === 'و' &&
        !lt.hasShaddah &&
        !lt.vowel &&
        !lt.tanween &&
        !lt.hasSukun &&
        prevLt?.vowel === 'ُ';

      if (isWawMadd) {
        pushUnit({ char: 'ۥ', kind: 'madd', wordIdx: wIdx, wordArabic: word });
        pushUnit({ char: 'ۥ', kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });
        continue;
      }

      // 6. Standard Consonant (including Shaddah & Optional Cross-Word Idgham / Clusters)
      let actualConsonant = lt.base;
      let isFinalTaMarbutah = false;
      if (lt.base === 'ة') {
        actualConsonant = isLastWord ? 'ه' : 'ت';
        isFinalTaMarbutah = isLastWord;
      }

      // Detect optional cross-word Idgham in Al-Ikhlas (يَكُن لَّهُ):
      // 'ن' at end of 'يَكُن' before 'لَّهُ' may be spoken as 'ن' (plain) or assimilated into 'ل' (Idgham)
      const isOptionalCrossWordIdghamNun =
        phraseId.includes('ikhlas_4') &&
        bare === 'يكن' &&
        i === letters.length - 1 &&
        lt.base === 'ن' &&
        nextBare === 'له';

      const isDualConsonantTargetMaghdubDhad = isMaghdubWord && lt.base === 'ض';
      const isMaghdubGhayn = isMaghdubWord && lt.base === 'غ';

      const cIdx = pushUnit({
        char: actualConsonant,
        kind: 'consonant',
        wordIdx: wIdx,
        wordArabic: word,
        optional: isOptionalCrossWordIdghamNun,
        allowFinalTaAlso: isFinalTaMarbutah,
        isMaghdubCluster: isDualConsonantTargetMaghdubDhad || isMaghdubGhayn,
        clusterRole: isDualConsonantTargetMaghdubDhad ? 'ض' : isMaghdubGhayn ? 'غ' : null,
      });

      // Shaddah doubling (ّ) -> emit second identical consonant
      if (lt.hasShaddah) {
        const isSunAssimilatedLetter = sunBoundaries.some(
          (sb) => sb.wordIdx === wIdx && sb.sunLetter === actualConsonant
        );
        const isOptionalIdghamShaddah =
          phraseId.includes('ikhlas_4') && bare === 'له' && i === 0;

        // tajweed-v2 sometimes fuses long-consonant Sun letters if rushed unless clean;
        // explicit mid-word shaddahs (إِيَّاكَ, رَبِّي, الضَّالِّينَ, الَّذِينَ, صَلِّ, مُحَمَّدٍ) MUST hold doubled!
        const holdIdx = pushUnit({
          char: actualConsonant,
          kind: 'consonant',
          wordIdx: wIdx,
          wordArabic: word,
          optional: isOptionalIdghamShaddah || isSunAssimilatedLetter,
          isShaddahHold: !isOptionalIdghamShaddah && !isSunAssimilatedLetter,
          shaddahLeadIdx: cIdx,
        });
        if (!isOptionalIdghamShaddah && !isSunAssimilatedLetter) {
          shaddahHoldUnits.push({
            wordIdx: wIdx,
            wordArabic: word,
            char: actualConsonant,
            firstIdx: cIdx,
            holdIdx,
          });
        }
      }

      // 7. Vowels, Tanween & Dagger Alif after consonant
      if (lt.vowel) {
        // Unstressed linking exceptions explicitly confirmed in diagnostics:
        //  (a) بِسْمِ اللَّهِ: tajweed-v2 outputs بِسمِ or بِسمَ when blending into اللَّهِ
        //  (b) second عَلَيْهِمْ in fatiha_7: tajweed-v2 outputs هِ or هَ before وَلَا
        const allowFathaOrKasra =
          (isBismillahFirstWord && lt.base === 'م' && lt.vowel === 'ِ') ||
          (isUnstressedSecondAlayhim && lt.base === 'ه' && lt.vowel === 'ِ');

        pushUnit({
          char: lt.vowel,
          kind: 'vowel',
          wordIdx: wIdx,
          wordArabic: word,
          optional: isFinalLetterOfPhrase, // natural waqf at very end of phrase
          allowAltVowels: allowFathaOrKasra ? ['َ', 'ِ'] : null,
        });

        // Optional Madd Silah (لَهُ / لَهُۥ, بِحَمْدِهِ / بِحَمْدِهِۦ) & pre-wa/ya glides (نَعْبُدُ وَ, الْعَظِيمِ وَ)
        const isOptionalSilah =
          lt.base === 'ه' &&
          !isFinalLetterOfPhrase &&
          (lt.vowel === 'ُ' || lt.vowel === 'ِ') &&
          !nextLt;
        const isOptionalFlowGlide =
          !lt.hasSukun &&
          !isFinalLetterOfPhrase &&
          !nextLt &&
          nextWord &&
          (nextBare.startsWith('و') || nextBare.startsWith('ي')) &&
          (lt.vowel === 'ُ' || lt.vowel === 'ِ');

        if ((isOptionalSilah || isOptionalFlowGlide) && (lt.vowel === 'ُ' || lt.vowel === 'ِ')) {
          const glideChar = lt.vowel === 'ِ' ? 'ۦ' : 'ۥ';
          pushUnit({ char: glideChar, kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });
          pushUnit({ char: glideChar, kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });
        }
      } else if (lt.tanween) {
        const baseTanweenVowel = TANWEEN_MAP[lt.tanween];
        if (isFinalLetterOfPhrase) {
          // Final tanween (أَحَدٌ / مُحَمَّدٍ): waqf drops BOTH vowel & ن, OR literal recitation keeps both!
          pushUnit({ char: baseTanweenVowel, kind: 'vowel', wordIdx: wIdx, wordArabic: word, optional: true });
          pushUnit({ char: 'ن', kind: 'consonant', wordIdx: wIdx, wordArabic: word, optional: true });
        } else {
          // Mid-phrase tanween (كُفُوًا أَحَدٌ -> كُفُوَن, مُحَمَّدٍ وَآلِ -> ن or Idgham و)
          pushUnit({ char: baseTanweenVowel, kind: 'vowel', wordIdx: wIdx, wordArabic: word });
          const nextStartsWithWaw = nextBare.startsWith('و');
          pushUnit({
            char: 'ن',
            kind: 'consonant',
            wordIdx: wIdx,
            wordArabic: word,
            optional: nextStartsWithWaw,
            allowAlso: nextStartsWithWaw ? ['و'] : lt.tanween === 'ً' ? ['ا'] : null,
          });
        }
      }

      if (lt.hasDaggerAlif) {
        // e.g. الرَّحْمَٰنِ / إلَٰهَ / عَلَىٰ / الْأَعْلَىٰ
        if (!lt.vowel && !(lt.base === 'ى')) {
          pushUnit({ char: 'َ', kind: 'vowel', wordIdx: wIdx, wordArabic: word });
        } else if (lt.base === 'ى' && prevLt && !prevLt.vowel) {
          pushUnit({ char: 'َ', kind: 'vowel', wordIdx: wIdx, wordArabic: word });
        }
        pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word });
        pushUnit({ char: 'ا', kind: 'madd', wordIdx: wIdx, wordArabic: word, optional: true });
      }
    }

    wordInfos.push({ wordIdx: wIdx, word, bare, startIdx: wordStartIdx, endIdx: units.length - 1 });
  }

  const canonicalText = units
    .filter((u) => !u.optional || u.isMaghdubCluster || u.isDisplayIncluded)
    .map((u) => u.char)
    .join('');

  return {
    cleanedArabic,
    words,
    wordInfos,
    units,
    canonicalText,
    sunBoundaries,
    waslBoundaries,
    shaddahHoldUnits,
    maddLazimSpans,
  };
}

function isUnitMatchedByChar(unit, actualChar) {
  if (!actualChar) return false;
  if (unit.char === actualChar) return true;
  if (unit.allowAltVowels && unit.allowAltVowels.includes(actualChar)) return true;
  if (unit.allowAlso && unit.allowAlso.includes(actualChar)) return true;
  if (unit.allowFinalTaAlso && actualChar === 'ت') return true;
  if (unit.isMaghdubCluster) {
    if (unit.clusterRole === 'ض' && ['ط', 'د', 'ذ'].includes(actualChar)) return true;
    if (unit.clusterRole === 'غ' && actualChar === 'خ') return true;
  }
  return false;
}

function pairSubstitutionCost(unit, actualChar) {
  if (isUnitMatchedByChar(unit, actualChar)) return 0;

  // Slightly higher penalty for swapping distinct vowels or critical consonants
  if (unit.kind === 'vowel' && SHORT_VOWELS.has(actualChar)) return 1.25;
  if (unit.kind === 'consonant' && CONFUSABLE_CONSONANTS.has(unit.char)) return 1.4;
  return 1.0;
}

/**
 * Aligns actual recognized tajweed-v2 tokens against our deterministic target units,
 * returning overall accuracy plus every exact Ja'fari prayer-validity mistake detected.
 */
export function evaluateTajweedRecognized(recognizedText, targetMeta, opts = {}) {
  const actualTokens = tokenizeTajweedText(recognizedText);
  const units = targetMeta?.units || [];
  const n = units.length;
  const m = actualTokens.length;

  if (n === 0 || m === 0) {
    return {
      accuracy: 0,
      detectedMistakes: [],
      mistakeDetails: [],
      alignmentSummary: '',
    };
  }

  // DP edit-distance alignment with optional-unit awareness
  const dp = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  const parent = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  // parent codes: 1 = diag (match/sub), 2 = up (skip target / deletion), 3 = left (extra actual / insertion)

  for (let i = 1; i <= n; i++) {
    const skipCost = units[i - 1].optional ? 0.05 : 1.0;
    dp[i][0] = dp[i - 1][0] + skipCost;
    parent[i][0] = 2;
  }
  for (let j = 1; j <= m; j++) {
    const tok = actualTokens[j - 1];
    // Harmless vowel lengthening repeat at j>0 (e.g. extra ا/ۦ/ۥ) is cheap; extra consonant/ء/ل costs full 1.0
    const insCost = ['ا', 'ۦ', 'ۥ'].includes(tok) && actualTokens[j - 2] === tok ? 0.1 : 1.0;
    dp[0][j] = dp[0][j - 1] + insCost;
    parent[0][j] = 3;
  }

  for (let i = 1; i <= n; i++) {
    const unit = units[i - 1];
    const skipCost = unit.optional ? 0.05 : unit.kind === 'vowel' ? 0.9 : 1.0;

    for (let j = 1; j <= m; j++) {
      const actual = actualTokens[j - 1];
      const subCost = pairSubstitutionCost(unit, actual);

      const isMaddRepeat =
        ['ا', 'ۦ', 'ۥ'].includes(actual) &&
        j >= 2 &&
        actualTokens[j - 2] === actual;
      const insCost = isMaddRepeat ? 0.08 : 1.0;

      const diag = dp[i - 1][j - 1] + subCost;
      const up = dp[i - 1][j] + skipCost;
      const left = dp[i][j - 1] + insCost;

      if (diag <= up && diag <= left) {
        dp[i][j] = diag;
        parent[i][j] = 1;
      } else if (up <= left) {
        dp[i][j] = up;
        parent[i][j] = 2;
      } else {
        dp[i][j] = left;
        parent[i][j] = 3;
      }
    }
  }

  // Backtrack exact alignment trace
  const unitAlignment = new Array(n).fill(null); // for each target index i -> { actual, matched, jIdx } or null if deleted
  const insertionsByUnitPos = new Map(); // pos i (0..n) -> array of inserted chars before unit i

  let ci = n;
  let cj = m;
  while (ci > 0 || cj > 0) {
    const dir = parent[ci][cj];
    if (dir === 1) {
      const uIdx = ci - 1;
      const actual = actualTokens[cj - 1];
      unitAlignment[uIdx] = {
        actual,
        matched: isUnitMatchedByChar(units[uIdx], actual),
        jIdx: cj - 1,
      };
      ci--;
      cj--;
    } else if (dir === 2) {
      ci--;
    } else {
      const char = actualTokens[cj - 1];
      if (!insertionsByUnitPos.has(ci)) insertionsByUnitPos.set(ci, []);
      insertionsByUnitPos.get(ci).unshift(char);
      cj--;
    }
  }

  const mistakes = new Set();
  const mistakeDetails = [];
  const addMistake = (code, info) => {
    mistakes.add(code);
    mistakeDetails.push({ code, ...info });
  };

  // ── Check 1: Sun Letters ('Al-') & Mid-Phrase Hamzat al-Wasl Breaks ──
  for (const sb of targetMeta.sunBoundaries || []) {
    const insHere = insertionsByUnitPos.get(sb.unitPos) || [];
    const insNext = insertionsByUnitPos.get(sb.unitPos + 1) || [];
    const nearWindow = [...insHere, ...insNext];

    // Check if 'ل' was inserted OR substituted onto one of the Sun-letter consonants
    const firstSunUnit = unitAlignment[sb.unitPos];
    const secondSunUnit = unitAlignment[sb.unitPos + 1];
    const lamSubstituted =
      firstSunUnit?.actual === 'ل' || secondSunUnit?.actual === 'ل';

    if (nearWindow.includes('ل') || lamSubstituted) {
      addMistake('sun_letter_al', {
        word: sb.wordArabic,
        expected: `${sb.sunLetter}${sb.sunLetter}`,
        actual: `ل${sb.sunLetter}`,
      });
    }
  }

  for (const wb of targetMeta.waslBoundaries || []) {
    const insHere = insertionsByUnitPos.get(wb.unitPos) || [];
    const insBefore = insertionsByUnitPos.get(Math.max(0, wb.unitPos - 1)) || [];
    const firstAligned = unitAlignment[wb.unitPos]?.actual;
    // Also check if preceding vowel absorbed an artificial 'ء' glottal break
    if (
      insHere.includes('ء') ||
      insBefore.includes('ء') ||
      firstAligned === 'ء'
    ) {
      addMistake('wasl_break', {
        word: wb.wordArabic,
        expected: 'smooth connection',
        actual: 'ء break',
      });
    }
  }

  // ── Check 2: Binding Madd Lazim (الضَّالِّينَ) & Essential Long Vowels ──
  for (const ml of targetMeta.maddLazimSpans || []) {
    let alifCount = 0;
    for (let u = ml.startIdx; u <= ml.endIdx; u++) {
      if (unitAlignment[u]?.actual === 'ا') alifCount++;
    }
    const insStart = insertionsByUnitPos.get(ml.startIdx) || [];
    const insEnd = insertionsByUnitPos.get(ml.endIdx + 1) || [];
    alifCount += [...insStart, ...insEnd].filter((c) => c === 'ا').length;

    // Binding Madd Lazim must stretch well past short Fatha (Clean=2, WrongHarakat=3, Rushed=0)
    if (alifCount < 2) {
      addMistake('short_madd', {
        word: ml.wordArabic,
        expected: 'ا ا (long Madd)',
        actual: `${alifCount} vowel beats`,
      });
    }
  }

  // ── Check 3: Dropped Explicit Shaddah (doubled consonant collapsed to single) ──
  // Count how many times sh.char appeared across [firstIdx .. holdIdx] + adjacent insertions,
  // because DP can align a single spoken 'ي' to EITHER firstIdx or holdIdx!
  for (const sh of targetMeta.shaddahHoldUnits || []) {
    const firstMatched = unitAlignment[sh.firstIdx]?.actual === sh.char ? 1 : 0;
    const holdMatched = unitAlignment[sh.holdIdx]?.actual === sh.char ? 1 : 0;
    const insBefore = (insertionsByUnitPos.get(sh.firstIdx) || []).filter((c) => c === sh.char).length;
    const insMid = (insertionsByUnitPos.get(sh.holdIdx) || []).filter((c) => c === sh.char).length;
    const insAfter = (insertionsByUnitPos.get(sh.holdIdx + 1) || []).filter((c) => c === sh.char).length;

    const totalSpokenCopies = firstMatched + holdMatched + insBefore + insMid + insAfter;
    if (totalSpokenCopies === 1) {
      addMistake('dropped_shaddah', {
        word: sh.wordArabic,
        expected: `${sh.char}${sh.char}`,
        actual: sh.char,
      });
    }
  }

  // ── Check 4: Mid-Word / Mid-Phrase Short Vowels (Harakat) & Major Consonants ──
  for (let i = 0; i < n; i++) {
    const unit = units[i];
    const aligned = unitAlignment[i];

    // Check Short Vowel Harakat swap (e.g., أَنْعَمْتَ -> أَنْعَمْتُ, سُبْحَانَ -> سَبحَانَ)
    if (unit.kind === 'vowel' && !unit.optional) {
      if (aligned && !aligned.matched && SHORT_VOWELS.has(aligned.actual)) {
        addMistake('wrong_harakat', {
          word: unit.wordArabic,
          expected: unit.char,
          actual: aligned.actual,
        });
      }
      continue;
    }

    // Check Major Makharij Consonant swaps / omissions
    if (unit.kind === 'consonant' && !unit.optional && !unit.isShaddahHold) {
      const actual = aligned?.actual || null;
      if (aligned && isUnitMatchedByChar(unit, actual)) continue;

      if (unit.char === 'ح') {
        if (actual && ['ه', 'خ', 'ع', 'ڇ'].includes(actual)) {
          addMistake('ha_confusion', { word: unit.wordArabic, expected: 'ح', actual });
        } else if (!actual) {
          // Check nearby insertion for 'ه'/'ڇ' when CTC shifted a char boundary (e.g. صبڇهان)
          const nearby = [
            ...(insertionsByUnitPos.get(i) || []),
            ...(insertionsByUnitPos.get(i + 1) || []),
          ];
          const badH = nearby.find((c) => ['ه', 'ڇ'].includes(c));
          if (badH) {
            addMistake('ha_confusion', { word: unit.wordArabic, expected: 'ح', actual: badH });
          }
        }
      } else if (unit.char === 'ع') {
        if (actual === 'ء' || actual === 'ا' || actual === 'ه' || actual === null) {
          addMistake('ayn_confusion', { word: unit.wordArabic, expected: 'ع', actual: actual || '(skipped)' });
        }
      } else if (unit.char === 'ق' && actual === 'ك') {
        addMistake('qaf_kaf', { word: unit.wordArabic, expected: 'ق', actual: 'ك' });
      } else if (unit.char === 'ص' && (actual === 'س' || actual === 'ث')) {
        addMistake('sad_sin', { word: unit.wordArabic, expected: 'ص', actual });
      } else if (unit.char === 'ض' && !unit.isMaghdubCluster && ['د', 'ذ', 'ط', 'ت'].includes(actual)) {
        addMistake('dad_dal', { word: unit.wordArabic, expected: 'ض', actual });
      } else if (unit.char === 'ط' && actual === 'ت') {
        addMistake('ta_ta', { word: unit.wordArabic, expected: 'ط', actual: 'ت' });
      } else if (unit.char === 'ظ' && actual && ['ذ', 'ز', 'د', 'ب', 'ض'].includes(actual)) {
        addMistake('za_confusion', { word: unit.wordArabic, expected: 'ظ', actual });
      } else if (unit.char === 'غ' && !unit.isMaghdubCluster && ['خ', 'ك', 'ق'].includes(actual)) {
        addMistake('ghayn_confusion', { word: unit.wordArabic, expected: 'غ', actual });
      } else if (unit.char === 'غ' && unit.isMaghdubCluster && ['ك', 'ق'].includes(actual)) {
        addMistake('ghayn_confusion', { word: unit.wordArabic, expected: 'غ', actual });
      }
    }
  }

  // Normalize accuracy over required target length so optional Madd/Waqf never skew score
  const requiredCount = Math.max(
    1,
    units.filter((u) => !u.optional).length
  );
  const rawCost = dp[n][m];
  // Do not double-penalize small harmless trailing tokens (up to 1.5 cost forgiven on clean takes)
  const effectiveDist = Math.max(0, rawCost);
  const accuracy = Math.max(0, Math.min(100, Math.round((1 - effectiveDist / Math.max(requiredCount, m * 0.85, 1)) * 100)));

  return {
    accuracy,
    rawCost: Number(rawCost.toFixed(2)),
    requiredCount,
    detectedMistakes: Array.from(mistakes),
    mistakeDetails,
    recognizedTokens: actualTokens,
  };
}
