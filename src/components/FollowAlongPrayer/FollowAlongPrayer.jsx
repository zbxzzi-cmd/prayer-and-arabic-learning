import React, { useState, useEffect, useRef, useMemo } from 'react';
import phrasesData from '../../data/phrases.json';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService from '../../services/VoiceTransformationService';
import { ProgressionManager } from '../../services/ProgressionManager';
import PrayerModeService, { PRAYER_MODES, RAK3_OPTIONS } from '../../services/PrayerModeService';
import AuthService from '../../services/AuthService';
import { listServerVisuals, uploadVisualImage, deleteVisualImage } from '../../utils/imageUpload';
import TransliterationKeyGuide from './TransliterationKeyGuide';
import PrayerPickerSheet, { DAILY_PRAYERS } from './PrayerPickerSheet';
import Rak3ChoiceSheet from './Rak3ChoiceSheet';
import { splitTranslitShaddah } from '../../utils/phraseBreakdown';
import './FollowAlongPrayer.css';

function renderShaddahText(text) {
  return splitTranslitShaddah(text).map((part, idx) =>
    part.isShaddah ? (
      <span key={idx} className="shaddah-highlight" title="Shaddah (ّ) — hold/stress twice as long">
        {part.text}
      </span>
    ) : (
      <React.Fragment key={idx}>{part.text}</React.Fragment>
    )
  );
}

const POSTURE_IMAGE_STORAGE_KEY = 'salat_posture_images';
const DISPLAY_PREFS_STORAGE_KEY = 'salat_follow_display_prefs';
const DISPLAY_FONT_PREVIEW_KEY = 'salat_preview_display_font';
const RAK3_PROMPTED_KEY = 'salat_rak3_prompted_v1';

const COURTYARD_LEAF_MAP = {
  emerald: 'olive%20tree%20leaves.png',
  pastel: 'date%20leaves.png',
  lavender: 'figs%20tree%20leaves.png',
  rosewood: 'pomegranete%20leaves.png',
};

const isBackgroundDark = () => {
  try {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim();
    const hex = bg.replace('#', '');
    if (hex.length !== 6) return false;
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const lum = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    return lum < 0.35;
  } catch {
    return false;
  }
};

const getCourtyardLeafUrl = (themeId) => {
  if (isBackgroundDark()) return null;
  const file = COURTYARD_LEAF_MAP[themeId] || COURTYARD_LEAF_MAP.pastel;
  return `${import.meta.env.BASE_URL}courtyard-leaves/${file}`;
};

const DEFAULT_DISPLAY_PREFS = {
  arabic: { visible: true, scale: 1.0 },
  translit: { visible: true, scale: 1.0 },
  translation: { visible: true, scale: 1.0 },
  readingOrder: 'arabic_first', // 'arabic_first' | 'translit_first'
};

function loadDisplayPrefs() {
  try {
    const raw = localStorage.getItem(DISPLAY_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_DISPLAY_PREFS;
    const parsed = JSON.parse(raw);
    return {
      arabic: { ...DEFAULT_DISPLAY_PREFS.arabic, ...(parsed.arabic || {}) },
      translit: { ...DEFAULT_DISPLAY_PREFS.translit, ...(parsed.translit || {}) },
      translation: { ...DEFAULT_DISPLAY_PREFS.translation, ...(parsed.translation || {}) },
      readingOrder: parsed.readingOrder === 'translit_first' ? 'translit_first' : 'arabic_first',
    };
  } catch {
    return DEFAULT_DISPLAY_PREFS;
  }
}

function loadPostureImages() {
  try {
    const raw = localStorage.getItem(POSTURE_IMAGE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getSectionPhrases(sectionId) {
  const sec = phrasesData.sections.find(s => s.id === sectionId);
  return sec ? sec.phrases : [];
}

function buildPrayerSteps(rakaatCount, prayerMode = null, rak3Option = RAK3_OPTIONS.TASBIHAT_3X) {
  const steps = [];
  const takbir = getSectionPhrases('takbir');
  const fatiha = getSectionPhrases('fatiha');
  const ikhlas = getSectionPhrases('ikhlas');
  const ruku = getSectionPhrases('ruku');
  const sujood = getSectionPhrases('sujood');
  const tasbihat = getSectionPhrases('tasbihat');
  const tashahhudSec = phrasesData.sections.find(s => s.id === 'tashahhud');
  const tasleemSec = phrasesData.sections.find(s => s.id === 'tasleem');
  const tashahhudPhrases = tashahhudSec
    ? PrayerModeService.getPhrasesForSection(tashahhudSec, prayerMode)
    : [];
  const tasleemPhrases = tasleemSec
    ? PrayerModeService.getPhrasesForSection(tasleemSec, prayerMode)
    : [];

  // Niyyah
  steps.push({
    id: 'niyyah',
    rakaat: 1,
    posture: 'niyyah',
    postureLabel: 'Standing',
    title: 'Make Your Intention (Niyyah)',
    arabic: 'نَوَيْتُ أَنْ أُصَلِّيَ قُرْبَةً إِلَى اللَّهِ تَعَالَى',
    transliteration: "Nawaytu an usalliya qurbatan ilallahi ta'ala",
    translation: 'I intend to pray seeking nearness to Allah the Exalted.',
    phraseId: null,
  });

  // Takbiratul Ihram
  if (takbir[0]) {
    steps.push({
      id: 'takbir_ihram',
      rakaat: 1,
      posture: 'takbir',
      postureLabel: 'Standing · Raise Hands to Ears',
      title: 'Takbiratul Ihram',
      arabic: takbir[0].arabic,
      transliteration: takbir[0].transliteration,
      translation: takbir[0].translation,
      phraseId: takbir[0].id,
      audio: takbir[0].audio,
    });
  }

  const takbirAudio = takbir[0]?.audio || null;
  const takbirPhraseId = takbir[0]?.id || null;

  const makeTakbir = (id, rakaat, label, posture = 'takbir', movementCue = null) => ({
    id,
    rakaat,
    posture,
    postureLabel: `Rik'a ${rakaat} · ${label}`,
    title: 'Allahu Akbar',
    arabic: 'اَللَّهُ أَكْبَر',
    transliteration: 'Ullahu Akbar',
    translation: 'Allah is Greater than anything we can imagine',
    movementCue,
    phraseId: takbirPhraseId,
    audio: takbirAudio,
    isBriefTransition: true,
  });

  for (let r = 1; r <= rakaatCount; r++) {
    if (r <= 2) {
      fatiha.forEach((p, idx) => {
        steps.push({
          id: `r${r}_fatiha_${idx}`,
          rakaat: r,
          posture: 'standing',
          postureLabel: `Rik'a ${r} · Standing (Qiyam)`,
          subGroup: 'Surah Al-Fatiha',
          title: idx === 0 ? 'Surah Al-Fatiha' : null,
          arabic: p.arabic,
          transliteration: p.transliteration,
          translation: p.translation,
          phraseId: p.id,
          audio: p.audio,
        });
      });

      ikhlas.forEach((p, idx) => {
        steps.push({
          id: `r${r}_ikhlas_${idx}`,
          rakaat: r,
          posture: 'standing',
          postureLabel: `Rik'a ${r} · Standing (Qiyam)`,
          subGroup: 'Surah Al-Ikhlas',
          title: idx === 0 ? 'Surah Al-Ikhlas' : null,
          arabic: p.arabic,
          transliteration: p.transliteration,
          translation: p.translation,
          phraseId: p.id,
          audio: p.audio,
        });
      });

      if (r === 2) {
        steps.push({
          id: 'r2_qunut',
          rakaat: 2,
          posture: 'qunut',
          postureLabel: "Rik'a 2 · Raise Palms",
          title: 'Qunut Supplication',
          arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
          transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina adhaban-nar',
          translation: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
          phraseId: null,
        });
      }
    } else {
      if (rak3Option === RAK3_OPTIONS.FATIHA) {
        fatiha.forEach((p, idx) => {
          steps.push({
            id: `r${r}_fatiha_${idx}`,
            rakaat: r,
            posture: 'standing',
            postureLabel: `Rik'a ${r} · Standing (Qiyam)`,
            title: idx === 0 ? 'Surah Al-Fatiha' : null,
            subtitle: idx === 0 ? 'Recited quietly (in a whisper)' : null,
            showRak3Switcher: idx === 0,
            arabic: p.arabic,
            transliteration: p.transliteration,
            translation: p.translation,
            phraseId: p.id,
            audio: p.audio,
          });
        });
      } else {
        const tasbih1x = tasbihat.find(p => p.id === 'tasbihat_1x') || {
          id: 'tasbihat_1x',
          arabic: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَٰهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ',
          transliteration: 'SubHaanallahi wal-Hamdu lillahi wa la ilaha illallahu wallahu Akbar',
          translation: 'Glory be to Allah, all praise is due to Allah, there is no god but Allah, and Allah is the Greatest',
        };

        if (rak3Option === RAK3_OPTIONS.TASBIHAT_1X) {
          steps.push({
            id: `r${r}_tasbihat_1x`,
            rakaat: r,
            posture: 'standing',
            postureLabel: `Rik'a ${r} · Standing (Qiyam)`,
            title: 'Tasbihat al-Arba3a (1×)',
            subtitle: 'Recited quietly (in a whisper)',
            showRak3Switcher: true,
            arabic: tasbih1x.arabic,
            transliteration: tasbih1x.transliteration,
            translation: tasbih1x.translation,
            phraseId: 'tasbihat_1x',
            audio: tasbih1x.audio || null,
          });
        } else {
          for (let rep = 1; rep <= 3; rep++) {
            const repLabel = rep === 1 ? '1st' : rep === 2 ? '2nd' : '3rd';
            steps.push({
              id: `r${r}_tasbihat_3x_${rep}`,
              rakaat: r,
              posture: 'standing',
              postureLabel: `Rik'a ${r} · Standing (Qiyam)`,
              title: rep === 1 ? 'Tasbihat al-Arba3a (3×)' : null,
              subtitle: rep === 1 ? 'Recited quietly (in a whisper)' : null,
              showRak3Switcher: rep === 1,
              repTag: repLabel,
              arabic: tasbih1x.arabic,
              transliteration: tasbih1x.transliteration,
              translation: tasbih1x.translation,
              phraseId: 'tasbihat_1x',
              audio: tasbih1x.audio || null,
            });
          }
        }
      }
    }

    // Allahu Akbar before Ruku
    steps.push(makeTakbir(`r${r}_takbir_ruku`, r, 'Transition to Ruku'));

    // Ruku
    const rukuPhrase = ruku[0] || {
      arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ وَبِحَمْدِهِ',
      transliteration: 'Subhana rabbiyal-adheemi wa bihamdih',
      translation: 'Glory be to my Lord, the Great, and praise be to Him.',
    };
    steps.push({
      id: `r${r}_ruku`,
      rakaat: r,
      posture: 'ruku',
      postureLabel: `Rik'a ${r} · Bowing (Ruku)`,
      title: 'Ruku Dhikr',
      arabic: rukuPhrase.arabic,
      transliteration: rukuPhrase.transliteration,
      translation: rukuPhrase.translation,
      phraseId: rukuPhrase.id || null,
      audio: rukuPhrase.audio,
    });

    // Standing after Ruku
    steps.push({
      id: `r${r}_standing_after_ruku`,
      rakaat: r,
      posture: 'standing_after_ruku',
      postureLabel: `Rik'a ${r} · Standing After Ruku`,
      title: 'Rise from Ruku',
      arabic: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ',
      transliteration: "Sami'Allahu liman hamidah",
      translation: 'Allah hears the one who praises Him.',
      phraseId: null,
    });

    // Allahu Akbar before Sujood 1
    steps.push(makeTakbir(`r${r}_takbir_sujood1`, r, 'Transition to First Sujood'));

    // Sujood 1
    const sujoodPhrase = sujood[0] || {
      arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَى وَبِحَمْدِهِ',
      transliteration: "Subhana rabbiyal-a'la wa bihamdih",
      translation: 'Glory be to my Lord, the Most High, and praise be to Him.',
    };
    steps.push({
      id: `r${r}_sujood1`,
      rakaat: r,
      posture: 'sujood',
      postureLabel: `Rik'a ${r} · Prostration (Sujood)`,
      title: 'First Sujood',
      arabic: sujoodPhrase.arabic,
      transliteration: sujoodPhrase.transliteration,
      translation: sujoodPhrase.translation,
      phraseId: sujoodPhrase.id || null,
      audio: sujoodPhrase.audio,
    });

    // Sitting between Sujood
    steps.push({
      id: `r${r}_sitting_between_sujood`,
      rakaat: r,
      posture: 'sitting_between_sujood',
      postureLabel: `Rik'a ${r} · Seated Between Sujood`,
      title: 'Seeking Forgiveness (Jalsa)',
      arabic: 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ',
      transliteration: 'Astaghfirullaha rabbi wa atubu ilayh',
      translation: 'I seek forgiveness from Allah my Lord and turn to Him in repentance.',
      phraseId: null,
    });

    // Allahu Akbar before Sujood 2 (seated)
    steps.push(makeTakbir(`r${r}_takbir_sujood2`, r, 'Transition to Second Sujood', 'closing_takbir'));

    // Sujood 2
    steps.push({
      id: `r${r}_sujood2`,
      rakaat: r,
      posture: 'sujood',
      postureLabel: `Rik'a ${r} · Prostration (Sujood)`,
      title: 'Second Sujood',
      arabic: sujoodPhrase.arabic,
      transliteration: sujoodPhrase.transliteration,
      translation: sujoodPhrase.translation,
      phraseId: sujoodPhrase.id || null,
      audio: sujoodPhrase.audio,
    });

    // Tashahhud after Raka'at 2 or final Raka'at (sourced from phrases.json for active mode)
    if (r === 2 || r === rakaatCount) {
      if (tashahhudPhrases.length > 0) {
        tashahhudPhrases.forEach((p, idx) => {
          steps.push({
            id: `r${r}_tashahhud_${p.id}`,
            rakaat: r,
            posture: 'sitting',
            postureLabel: `Rik'a ${r} · Seated`,
            title: idx === 0 ? 'Tashahhud' : null,
            arabic: p.arabic,
            transliteration: p.transliteration,
            translation: p.translation,
            phraseId: p.id,
            audio: p.audio,
          });
        });
      } else {
        steps.push({
          id: `r${r}_tashahhud`,
          rakaat: r,
          posture: 'sitting',
          postureLabel: `Rik'a ${r} · Seated`,
          title: 'Tashahhud',
          arabic: 'أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّدٍ',
          transliteration: 'Ash-hadu an la ilaha illal-lawhu waHdahu la shareeka lah, wa ash-hadu anna MuHammadan 3abduhu wa rasooluh, Allahumma salli 3ala MuHammadin wa Aali MuHammad',
          translation: 'I bear witness that there is no god but Allah alone without partner, and I bear witness that Muhammad is His servant and Messenger. O Allah, send blessings upon Muhammad and the family of Muhammad.',
          phraseId: null,
        });
      }
    }

    // Tasleem (Salam) ONLY at the end of the final Raka'at (sourced from phrases.json for active mode)
    if (r === rakaatCount) {
      if (tasleemPhrases.length > 0) {
        tasleemPhrases.forEach((p, idx) => {
          const isClosingTakbir = p.id === 'tasleem_takbir_3x';
          steps.push({
            id: `r${r}_tasleem_${p.id}`,
            rakaat: r,
            posture: isClosingTakbir ? 'closing_takbir' : 'salam',
            postureLabel: isClosingTakbir
              ? 'After Tasleem · Seated'
              : `Rik'a ${r} · Seated`,
            title: isClosingTakbir
              ? 'Closing Takbir (Optional 3×)'
              : idx === 0
                ? 'Tasleem (Concluding Prayer)'
                : null,
            arabic: p.arabic,
            transliteration: p.transliteration,
            translation: p.translation,
            phraseId: p.id,
            audio: p.audio,
          });
        });
      } else {
        steps.push({
          id: `r${r}_salam`,
          rakaat: r,
          posture: 'salam',
          postureLabel: `Rik'a ${r} · Seated`,
          title: 'Tasleem (Concluding Prayer)',
          arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
          transliteration: 'As-salamu 3alaykum wa raHmatul-lawhi wa barakatuh',
          translation: 'Peace be upon you all, and the mercy of Allah and His blessings.',
          phraseId: null,
        });
      }
    } else {
      const isSimple = prayerMode === PRAYER_MODES.SIMPLE;
      // Seated Takbir after Second Sujood
      steps.push(
        makeTakbir(
          `r${r}_takbir_rise`,
          r,
          'Seated After Second Sujood',
          'closing_takbir',
          isSimple ? `Now rise to stand for Rik'a ${r + 1}` : null
        )
      );

      // Dedicated Rising Dhikr step in Full Mode
      if (!isSimple) {
        steps.push({
          id: `r${r}_rising_bi_hawlillah`,
          rakaat: r,
          posture: 'rising_from_sujood',
          postureLabel: `Rik'a ${r} · Rising for Rik'a ${r + 1}`,
          title: 'Dhikr While Rising (Optional)',
          arabic: 'بِحَوْلِ اللَّهِ وَقُوَّتِهِ أَقُومُ وَأَقْعُدُ',
          transliteration: 'Bi-Hawlil-lahi wa quwwatihi aqoomu wa aq3ud',
          translation: 'With the power and strength of Allah, I stand and I sit',
          phraseId: 'rising_bi_hawlillah',
          audio: null,
        });
      }
    }
  }

  return steps;
}

// Group consecutive Scroll Guide steps that share a posture (and aren't brief Takbir transitions)
function buildScrollGroups(steps) {
  const groups = [];
  for (let i = 0; i < steps.length; i++) {
    const step = { ...steps[i], globalIndex: i };

    if (step.isBriefTransition) {
      groups.push({
        type: 'transition_bar',
        key: step.id,
        step,
      });
      continue;
    }

    const prev = groups[groups.length - 1];
    if (
      prev &&
      prev.type === 'posture_card' &&
      prev.rakaat === step.rakaat &&
      prev.posture === step.posture
    ) {
      prev.items.push(step);
    } else {
      groups.push({
        type: 'posture_card',
        key: `card_${step.id}`,
        rakaat: step.rakaat,
        posture: step.posture,
        postureLabel: step.postureLabel,
        title: step.subGroup ? null : step.title,
        subtitle: step.subtitle || null,
        hasRak3Switcher: Boolean(step.showRak3Switcher),
        items: [step],
      });
    }
  }
  return groups;
}

/* ── Thin Monochrome SVG Line Icons ── */
const BackArrowIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

const ChevronDownIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const PrevStepIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 6v12M18 6l-8 6 8 6V6Z" />
  </svg>
);

const NextStepIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 6v12M6 6l8 6-8 6V6Z" />
  </svg>
);

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7.5 5.6c0-.8.9-1.3 1.6-.9l10 6.4c.6.4.6 1.4 0 1.8l-10 6.4c-.7.4-1.6-.1-1.6-.9V5.6Z" />
  </svg>
);

const PauseIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6.5" y="5" width="3.8" height="14" rx="1.4" />
    <rect x="13.7" y="5" width="3.8" height="14" rx="1.4" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5 9.5 17 19 7.5" />
  </svg>
);

const PhotoPlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="14" rx="2.5" />
    <circle cx="9" cy="10.5" r="1.4" />
    <path d="m6.5 16.5 4.2-4.2 3 3 2.3-2.3 2.5 3.5M18 3v4M16 5h4" />
  </svg>
);

const EditIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
  </svg>
);

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
);

const CompletionEmblemIcon = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="24" cy="24" r="19" opacity="0.24" />
    <path d="M29.5 15.5A9.5 9.5 0 1 0 33 29.8 7.5 7.5 0 0 1 29.5 15.5Z" />
    <path d="M31.5 16.5v3M30 18h3" />
  </svg>
);

const PostureImageDropBox = ({ posture, imageSrc, isSuperAdmin, onUpload, onRemove, variant = 'scroll' }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setErrorMsg('Please drop a valid image file.');
      return;
    }
    setErrorMsg('');
    setIsUploading(true);
    try {
      await onUpload(posture, file);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save posture photo.');
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  // Non-superadmin users never see empty upload boxes
  if (!imageSrc && !isSuperAdmin) {
    return null;
  }

  return (
    <div
      className={`posture-dropbox posture-dropbox--${variant} ${isDragging ? 'dragging' : ''} ${imageSrc ? 'has-image' : ''} ${isUploading ? 'is-uploading' : ''}`}
      onDragOver={(e) => {
        if (!isSuperAdmin) return;
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        if (!isSuperAdmin) return;
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        handleFile(file);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!imageSrc && isSuperAdmin && !isUploading) inputRef.current?.click();
      }}
    >
      {isSuperAdmin && (
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      )}
      {imageSrc ? (
        <div className="posture-image-wrap">
          <img src={imageSrc} alt={`${posture.replace(/_/g, ' ')} posture`} />
          {isSuperAdmin && (
            <div className="posture-image-actions">
              <button
                type="button"
                className="posture-img-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
                aria-label="Replace posture image"
              >
                <EditIcon />
              </button>
              <button
                type="button"
                className="posture-img-btn danger"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(posture);
                }}
                aria-label="Remove posture image"
              >
                <TrashIcon />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="posture-dropbox-empty">
          <PhotoPlusIcon />
          <span>
            {isUploading
              ? 'Saving PNG…'
              : `Drop or tap to add ${posture.replace(/_/g, ' ')} posture`}
          </span>
          {errorMsg && <span className="posture-upload-error">{errorMsg}</span>}
        </div>
      )}
    </div>
  );
};

const FollowAlongPrayer = ({ onBack, initialPrayer = DAILY_PRAYERS[0] }) => {
  const [selectedPrayer, setSelectedPrayer] = useState(() => initialPrayer || DAILY_PRAYERS[0]);
  const [viewMode, setViewMode] = useState('scroll'); // 'scroll' (karaoke) | 'focus' (single card)
  const [stepIndex, setStepIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [postureImages, setPostureImages] = useState(() => loadPostureImages());
  const [diskPostureUrls, setDiskPostureUrls] = useState({});
  const [displayPrefs, setDisplayPrefs] = useState(() => loadDisplayPrefs());
  const [prayerMode, setPrayerMode] = useState(() => PrayerModeService.getMode());
  const [rak3Option, setRak3Option] = useState(() => PrayerModeService.getRak3Option());
  const [isRak3SheetOpen, setIsRak3SheetOpen] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());
  const [openPopover, setOpenPopover] = useState(null); // null | 'aa' | 'key'
  const [isPrayerPickerOpen, setIsPrayerPickerOpen] = useState(false);
  const [previewDisplayFont, setPreviewDisplayFont] = useState(() => {
    try {
      return localStorage.getItem(DISPLAY_FONT_PREVIEW_KEY) || 'newsreader';
    } catch {
      return 'newsreader';
    }
  });
  const [activeThemeId, setActiveThemeId] = useState(() => localStorage.getItem('app-theme') || 'emerald');
  const [courtyardLeafUrl, setCourtyardLeafUrl] = useState(() =>
    getCourtyardLeafUrl(localStorage.getItem('app-theme') || 'emerald')
  );
  const [isDarkTheme, setIsDarkTheme] = useState(() => isBackgroundDark());

  const topChromeRef = useRef(null);

  useEffect(() => {
    const modeHandler = () => {
      setPrayerMode(PrayerModeService.getMode());
      setRak3Option(PrayerModeService.getRak3Option());
    };
    const authHandler = () => setIsSuperAdmin(AuthService.isSuperAdmin());
    const themeHandler = (e) => {
      const nextId = e?.detail?.themeId || localStorage.getItem('app-theme') || 'emerald';
      setActiveThemeId(nextId);
      setIsDarkTheme(isBackgroundDark());
      setCourtyardLeafUrl(getCourtyardLeafUrl(nextId));
    };
    window.addEventListener('prayer-mode-change', modeHandler);
    window.addEventListener('auth-state-change', authHandler);
    window.addEventListener('app-theme-change', themeHandler);
    return () => {
      window.removeEventListener('prayer-mode-change', modeHandler);
      window.removeEventListener('auth-state-change', authHandler);
      window.removeEventListener('app-theme-change', themeHandler);
    };
  }, []);

  // Re-evaluate dark theme detection if activeThemeId changes
  useEffect(() => {
    setIsDarkTheme(isBackgroundDark());
    setCourtyardLeafUrl(getCourtyardLeafUrl(activeThemeId));
  }, [activeThemeId]);

  // Apply temporary Superadmin-only display serif comparison (--font-display)
  useEffect(() => {
    if (!isSuperAdmin) {
      document.documentElement.style.removeProperty('--font-display');
      return;
    }
    const fontStack = previewDisplayFont === 'cormorant'
      ? "'Cormorant Garamond', Georgia, serif"
      : "'Newsreader', Georgia, serif";
    document.documentElement.style.setProperty('--font-display', fontStack);
    return () => {
      document.documentElement.style.removeProperty('--font-display');
    };
  }, [isSuperAdmin, previewDisplayFont]);

  const handleSelectPreviewFont = (fontId) => {
    setPreviewDisplayFont(fontId);
    try {
      localStorage.setItem(DISPLAY_FONT_PREVIEW_KEY, fontId);
    } catch {
      // Ignore
    }
  };

  // Dismiss Aa / ع popovers on outside tap or Escape
  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (e) => {
      if (topChromeRef.current && !topChromeRef.current.contains(e.target)) {
        setOpenPopover(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openPopover]);

  // Load saved posture PNGs from disk (public/assets/postures/), falling back to localStorage
  useEffect(() => {
    let active = true;
    const syncPostures = async () => {
      const { postures } = await listServerVisuals();
      if (!active) return;
      const map = {};
      for (const file of postures) {
        const key = file.replace(/\.png$/i, '');
        map[key] = `/assets/postures/${file}`;
      }
      setDiskPostureUrls(prev => ({
        ...map,
        ...Object.fromEntries(Object.entries(prev).filter(([k, v]) => map[k] && String(v).includes('?t='))),
      }));
    };
    syncPostures();

    const onVisualUpdate = (e) => {
      if (e.detail?.target !== 'postures' || !e.detail?.filename) return;
      const key = e.detail.filename.replace(/\.png$/i, '');
      setDiskPostureUrls(prev => {
        const next = { ...prev };
        if (e.detail.url) next[key] = e.detail.url;
        else delete next[key];
        return next;
      });
    };
    window.addEventListener('visual-image-updated', onVisualUpdate);
    return () => {
      active = false;
      window.removeEventListener('visual-image-updated', onVisualUpdate);
    };
  }, []);

  const updateDisplayPref = (key, updater) => {
    setDisplayPrefs(prev => {
      const next = { ...prev, [key]: updater(prev[key]) };
      try {
        localStorage.setItem(DISPLAY_PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const setReadingOrder = (order) => {
    setDisplayPrefs(prev => {
      const next = { ...prev, readingOrder: order };
      try {
        localStorage.setItem(DISPLAY_PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const togglePrefVisible = (key) => {
    updateDisplayPref(key, cur => ({ ...cur, visible: !cur.visible }));
  };

  const adjustPrefScale = (key, delta) => {
    updateDisplayPref(key, cur => ({
      ...cur,
      scale: Math.min(1.8, Math.max(0.7, Math.round((cur.scale + delta) * 100) / 100)),
    }));
  };

  const maxVisibleScale = Math.max(
    displayPrefs.arabic.visible ? displayPrefs.arabic.scale : 0,
    displayPrefs.translit.visible ? displayPrefs.translit.scale : 0,
    displayPrefs.translation.visible ? displayPrefs.translation.scale : 0
  );

  const getLineStyle = (key, baseRem) => {
    const pref = displayPrefs[key];
    const isFocus = pref.visible && pref.scale >= maxVisibleScale;
    return {
      fontSize: `${(baseRem * pref.scale).toFixed(2)}rem`,
      color: key === 'arabic'
        ? 'var(--color-on-surface, #1b1c1a)'
        : isFocus
          ? 'var(--color-primary)'
          : 'var(--color-on-surface-variant, #3f4946)',
      fontWeight: key === 'arabic' ? 400 : isFocus ? 500 : 400,
    };
  };

  const audioRef = useRef(new Audio());
  const timerRef = useRef(null);
  const stepRefs = useRef([]);

  // Show one-time Rak'ah 3 & 4 choice sheet on first 3- or 4-rak'ah prayer
  useEffect(() => {
    if (selectedPrayer.rakaat < 3) return;
    try {
      if (localStorage.getItem(RAK3_PROMPTED_KEY) === '1') return;
    } catch {
      return;
    }
    setIsRak3SheetOpen(true);
  }, [selectedPrayer.rakaat]);

  const handleSelectRak3 = (opt) => {
    setRak3Option(opt);
    PrayerModeService.setRak3Option(opt);
  };

  const handleConfirmRak3Sheet = (opt) => {
    handleSelectRak3(opt);
    try {
      localStorage.setItem(RAK3_PROMPTED_KEY, '1');
    } catch {
      // Ignore
    }
    setIsRak3SheetOpen(false);
  };

  const handleCloseRak3Sheet = () => {
    try {
      if (localStorage.getItem(RAK3_PROMPTED_KEY) !== '1') {
        const fallback =
          prayerMode === PRAYER_MODES.SIMPLE
            ? RAK3_OPTIONS.TASBIHAT_1X
            : RAK3_OPTIONS.TASBIHAT_3X;
        handleSelectRak3(fallback);
        localStorage.setItem(RAK3_PROMPTED_KEY, '1');
      }
    } catch {
      // Ignore
    }
    setIsRak3SheetOpen(false);
  };

  const steps = useMemo(
    () => buildPrayerSteps(selectedPrayer.rakaat, prayerMode, rak3Option),
    [selectedPrayer.rakaat, prayerMode, rak3Option]
  );

  // Keep stepIndex inside bounds if switching Rak'ah 3 & 4 option changes step count
  useEffect(() => {
    if (stepIndex >= steps.length) {
      setStepIndex(Math.max(0, steps.length - 1));
    }
  }, [steps.length, stepIndex]);

  const scrollGroups = useMemo(() => buildScrollGroups(steps), [steps]);

  const currentStep = steps[stepIndex];

  const handleUploadImage = async (posture, file) => {
    const safeFile = `${posture}.png`;
    const result = await uploadVisualImage({ filename: safeFile, file, target: 'postures' });
    setDiskPostureUrls(prev => ({ ...prev, [posture]: result.url }));
    setPostureImages(prev => {
      if (!prev[posture]) return prev;
      const next = { ...prev };
      delete next[posture];
      try {
        localStorage.setItem(POSTURE_IMAGE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleRemoveImage = async (posture) => {
    await deleteVisualImage({ filename: `${posture}.png`, target: 'postures' });
    setDiskPostureUrls(prev => {
      const next = { ...prev };
      delete next[posture];
      return next;
    });
    setPostureImages(prev => {
      const next = { ...prev };
      delete next[posture];
      try {
        localStorage.setItem(POSTURE_IMAGE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (initialPrayer) {
      setSelectedPrayer(initialPrayer);
    }
  }, [initialPrayer]);

  useEffect(() => {
    setStepIndex(0);
    setIsAutoPlaying(false);
    setIsCompleted(false);
  }, [selectedPrayer]);

  useEffect(() => {
    return () => {
      audioRef.current.pause();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Auto-scroll to active step in Scroll Guide
  useEffect(() => {
    if (viewMode === 'scroll' && stepRefs.current[stepIndex]) {
      stepRefs.current[stepIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [stepIndex, viewMode]);

  useEffect(() => {
    if (!isAutoPlaying || !currentStep || isCompleted) {
      audioRef.current.pause();
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    let cancelled = false;

    const advance = () => {
      if (cancelled) return;
      if (stepIndex < steps.length - 1) {
        setStepIndex(i => i + 1);
      } else {
        setIsAutoPlaying(false);
        setIsCompleted(true);
        ProgressionManager.addHasanat(50, 'follow_along_prayer');
        window.dispatchEvent(
          new CustomEvent('toast-notification', {
            detail: {
              message: `Masha'Allah! ${selectedPrayer.name} prayer completed (+50 Hasanat)`,
              type: 'achievement',
            },
          })
        );
      }
    };

    const playStep = async () => {
      let url = null;
      if (currentStep.phraseId) {
        const voice = VoiceTransformationService.getStudentVoice();
        const details = await AudioManager.getRecordingDetails(currentStep.phraseId, voice);
        if (details?.exists) url = details.url;
      }
      if (!url && currentStep.audio) {
        url = currentStep.audio;
      }

      if (url && !cancelled) {
        audioRef.current.src = url;
        audioRef.current.onended = () => {
          timerRef.current = setTimeout(advance, 900);
        };
        audioRef.current.onerror = () => {
          timerRef.current = setTimeout(advance, 3500);
        };
        audioRef.current.play().catch(() => {
          timerRef.current = setTimeout(advance, 3500);
        });
      } else {
        timerRef.current = setTimeout(advance, 3500);
      }
    };

    playStep();

    return () => {
      cancelled = true;
      audioRef.current.pause();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isAutoPlaying, stepIndex, currentStep, steps.length, isCompleted, selectedPrayer.name]);

  const progressPct = Math.round(((stepIndex + 1) / steps.length) * 100);

  return (
    <div className={`follow-sanctuary ${isDarkTheme ? 'follow-sanctuary--dark' : ''} ${viewMode === 'focus' ? 'follow-sanctuary--focus' : ''}`}>
      {!isDarkTheme && <div className="follow-courtyard-glow" aria-hidden="true" />}
      {!isDarkTheme && courtyardLeafUrl && (
        <img
          src={courtyardLeafUrl}
          alt=""
          className="follow-courtyard-leaf"
          aria-hidden="true"
        />
      )}

      <div className="follow-along-container">
        {/* Top Controls (Transparent, Normal Flow) */}
        <header className="follow-top-chrome" ref={topChromeRef}>
          <div className="follow-row-1">
            <div className="follow-row-1-left">
              <button
                type="button"
                className="follow-icon-back"
                onClick={onBack}
                aria-label="Back to Journey"
              >
                <BackArrowIcon />
              </button>

              <button
                type="button"
                className={`follow-prayer-trigger ${viewMode === 'focus' && isAutoPlaying ? 'is-hidden-in-playback' : ''}`}
                onClick={() => {
                  setOpenPopover(null);
                  setIsPrayerPickerOpen(true);
                }}
                aria-haspopup="dialog"
                aria-expanded={isPrayerPickerOpen}
                aria-hidden={viewMode === 'focus' && isAutoPlaying}
                tabIndex={viewMode === 'focus' && isAutoPlaying ? -1 : 0}
              >
                <span className="follow-prayer-trigger-name">{selectedPrayer.name}</span>
                <span className="follow-prayer-trigger-dot" aria-hidden="true">·</span>
                <span className="follow-prayer-trigger-meta">{selectedPrayer.label}</span>
                <span className="follow-prayer-trigger-chevron">
                  <ChevronDownIcon />
                </span>
              </button>
            </div>

            <div className="follow-utility-triggers">
              <button
                type="button"
                className={`follow-utility-btn ${openPopover === 'aa' ? 'active' : ''}`}
                onClick={() => setOpenPopover(p => (p === 'aa' ? null : 'aa'))}
                aria-expanded={openPopover === 'aa'}
                aria-label="Text display and size options"
              >
                Aa
              </button>
              <button
                type="button"
                className={`follow-utility-btn follow-utility-btn--arabic ${openPopover === 'key' ? 'active' : ''}`}
                onClick={() => setOpenPopover(p => (p === 'key' ? null : 'key'))}
                aria-expanded={openPopover === 'key'}
                aria-label="Pronunciation key audio guide"
              >
                ع
              </button>
            </div>
          </div>

          {/* Row 2: Centered Underlined Switcher (Scroll | Focus) */}
          <div className="follow-row-2">
            <div className="follow-mode-tabs" role="tablist" aria-label="View Mode">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'scroll'}
                className={`follow-mode-tab ${viewMode === 'scroll' ? 'active' : ''}`}
                onClick={() => setViewMode('scroll')}
              >
                Scroll
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'focus'}
                className={`follow-mode-tab ${viewMode === 'focus' ? 'active' : ''}`}
                onClick={() => setViewMode('focus')}
              >
                Focus
              </button>
            </div>
          </div>

          {/* Floating Popover: Aa (Display & Font Size) */}
          {openPopover === 'aa' && (
            <div className="follow-popover follow-popover--aa" role="dialog" aria-label="Display options">
              <div className="follow-popover-section">
                <span className="follow-popover-heading">Show &amp; Text Size</span>
                <div className="follow-aa-list">
                  {[
                    { key: 'arabic', label: 'Arabic' },
                    { key: 'translit', label: 'Transliteration' },
                    { key: 'translation', label: 'Translation' },
                  ].map(({ key, label }) => {
                    const pref = displayPrefs[key];
                    return (
                      <div key={key} className={`follow-aa-row ${pref.visible ? 'enabled' : 'disabled'}`}>
                        <label className="follow-aa-check">
                          <input
                            type="checkbox"
                            checked={pref.visible}
                            onChange={() => togglePrefVisible(key)}
                          />
                          <span>{label}</span>
                        </label>
                        <div className="follow-aa-stepper">
                          <button
                            type="button"
                            className="follow-size-btn"
                            onClick={() => adjustPrefScale(key, -0.15)}
                            disabled={!pref.visible || pref.scale <= 0.7}
                            aria-label={`Decrease ${label} size`}
                          >
                            −
                          </button>
                          <span className="follow-size-val">{Math.round(pref.scale * 100)}%</span>
                          <button
                            type="button"
                            className="follow-size-btn"
                            onClick={() => adjustPrefScale(key, 0.15)}
                            disabled={!pref.visible || pref.scale >= 1.8}
                            aria-label={`Increase ${label} size`}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="follow-popover-section">
                <span className="follow-popover-heading">Reading Order</span>
                <div className="follow-order-toggle" role="group" aria-label="Reading order">
                  <button
                    type="button"
                    className={`follow-order-opt ${displayPrefs.readingOrder === 'arabic_first' ? 'active' : ''}`}
                    onClick={() => setReadingOrder('arabic_first')}
                  >
                    Arabic first
                  </button>
                  <button
                    type="button"
                    className={`follow-order-opt ${displayPrefs.readingOrder === 'translit_first' ? 'active' : ''}`}
                    onClick={() => setReadingOrder('translit_first')}
                  >
                    Transliteration first
                  </button>
                </div>
              </div>

              {selectedPrayer.rakaat >= 3 && (
                <div className="follow-popover-section">
                  <span className="follow-popover-heading">Rik&apos;as 3 &amp; 4</span>
                  <div className="follow-rak3-toggle" role="group" aria-label="Rak'ah 3 and 4 recitation">
                    {[
                      { id: RAK3_OPTIONS.TASBIHAT_1X, label: 'Tasbihat 1×' },
                      { id: RAK3_OPTIONS.TASBIHAT_3X, label: 'Tasbihat 3×' },
                      { id: RAK3_OPTIONS.FATIHA, label: 'Al-Fatiha' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`follow-rak3-opt ${rak3Option === opt.id ? 'active' : ''}`}
                        onClick={() => handleSelectRak3(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isSuperAdmin && (
                <div className="follow-popover-section follow-popover-section--admin">
                  <span className="follow-popover-heading">Heading Serif Preview (Admin)</span>
                  <div className="follow-serif-toggle" role="group" aria-label="Display serif font preview">
                    <button
                      type="button"
                      className={`follow-serif-opt ${previewDisplayFont === 'newsreader' ? 'active' : ''}`}
                      onClick={() => handleSelectPreviewFont('newsreader')}
                    >
                      Newsreader
                    </button>
                    <button
                      type="button"
                      className={`follow-serif-opt ${previewDisplayFont === 'cormorant' ? 'active' : ''}`}
                      onClick={() => handleSelectPreviewFont('cormorant')}
                    >
                      Cormorant
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Floating Popover: ع (Pronunciation Key) */}
          {openPopover === 'key' && (
            <div className="follow-popover follow-popover--key" role="dialog" aria-label="Pronunciation key">
              <TransliterationKeyGuide />
            </div>
          )}
        </header>

        {/* Main Sanctuary Body */}
        <div className="follow-stage">
          {isCompleted ? (
            <div className="follow-along-card follow-along-card--complete">
              <div className="follow-complete-view">
                <div className="follow-complete-emblem">
                  <CompletionEmblemIcon />
                </div>
                <h2 className="follow-complete-title">Taqabbal Allah</h2>
                <p className="follow-complete-copy">
                  You completed the {selectedPrayer.name} ({selectedPrayer.label}) follow-along prayer guide.
                </p>
                <div className="follow-hasanat-pill">+50 Hasanat</div>
                <div className="follow-complete-actions">
                  <button
                    type="button"
                    className="follow-primary-btn"
                    onClick={() => {
                      setStepIndex(0);
                      setIsCompleted(false);
                    }}
                  >
                    Pray Again
                  </button>
                  <button type="button" className="follow-secondary-btn" onClick={onBack}>
                    Return to Journey
                  </button>
                </div>
              </div>
            </div>
          ) : viewMode === 'focus' ? (
            /* ── FOCUS MODE (Hands-Free Prayer Teleprompter) ── */
            <div className="follow-along-card follow-along-card--focus">
              <div className="follow-step-meta">
                <span className="follow-posture-heading">{currentStep.postureLabel}</span>
              </div>

              <div className="follow-focus-body">
                {currentStep.title && (
                  <div className="follow-title-wrap">
                    <h2 className="follow-step-title">{currentStep.title}</h2>
                    {currentStep.subtitle && (
                      <p className="follow-step-subtitle">{currentStep.subtitle}</p>
                    )}
                  </div>
                )}

                {currentStep.showRak3Switcher && !isAutoPlaying && (
                  <div className="follow-rak3-inline">
                    <div className="follow-rak3-inline-head">
                      <span>Your choice · recited quietly</span>
                      <button
                        type="button"
                        className="follow-rak3-info-btn"
                        aria-label="Learn about Rak'ah 3 and 4 choices"
                        onClick={() => setIsRak3SheetOpen(true)}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 11v5M12 8h.01" />
                        </svg>
                      </button>
                    </div>
                    <div className="follow-rak3-inline-tabs" role="group" aria-label="Rak'ah 3 and 4 recitation">
                      {[
                        { id: RAK3_OPTIONS.TASBIHAT_1X, label: 'Tasbihat 1×' },
                        { id: RAK3_OPTIONS.TASBIHAT_3X, label: 'Tasbihat 3×' },
                        { id: RAK3_OPTIONS.FATIHA, label: 'Al-Fatiha' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`follow-rak3-inline-tab ${rak3Option === opt.id ? 'active' : ''}`}
                          onClick={() => handleSelectRak3(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="follow-focus-content">
                  <PostureImageDropBox
                    key={`focus_${currentStep.posture}`}
                    variant="focus"
                    posture={currentStep.posture}
                    imageSrc={diskPostureUrls[currentStep.posture] || postureImages[currentStep.posture]}
                    isSuperAdmin={isSuperAdmin}
                    onUpload={handleUploadImage}
                    onRemove={handleRemoveImage}
                  />

                  <div className="follow-recitation-box follow-recitation-box--focus">
                    {currentStep.repTag && (
                      <span className="follow-rep-tag">{currentStep.repTag}</span>
                    )}
                    {displayPrefs.readingOrder === 'arabic_first' ? (
                      <>
                        {displayPrefs.arabic.visible && (
                          <p className="follow-arabic" style={getLineStyle('arabic', 1.35)}>
                            {currentStep.arabic}
                          </p>
                        )}
                        {displayPrefs.translit.visible && (
                          <p className="follow-translit" style={getLineStyle('translit', 1.38)}>
                            {renderShaddahText(currentStep.transliteration)}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        {displayPrefs.translit.visible && (
                          <p className="follow-translit" style={getLineStyle('translit', 1.38)}>
                            {renderShaddahText(currentStep.transliteration)}
                          </p>
                        )}
                        {displayPrefs.arabic.visible && (
                          <p className="follow-arabic" style={getLineStyle('arabic', 1.35)}>
                            {currentStep.arabic}
                          </p>
                        )}
                      </>
                    )}
                    {displayPrefs.translation.visible && (
                      <p className="follow-translation" style={getLineStyle('translation', 1.12)}>
                        “{currentStep.translation}”
                      </p>
                    )}
                    {currentStep.movementCue && (
                      <p className="follow-movement-cue">{currentStep.movementCue}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ── SCROLL GUIDE (Grouped Posture Cards) ── */
            <div className={`follow-scroll-list ${isAutoPlaying ? 'is-playing' : ''}`}>
              {scrollGroups.map((group) => {
                if (group.type === 'transition_bar') {
                  const s = group.step;
                  const isActive = s.globalIndex === stepIndex;
                  return (
                    <div
                      key={group.key}
                      ref={(el) => { stepRefs.current[s.globalIndex] = el; }}
                      role="button"
                      tabIndex={0}
                      className={`follow-transition-bar ${isActive ? 'active-karaoke' : ''}`}
                      onClick={() => setStepIndex(s.globalIndex)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setStepIndex(s.globalIndex);
                        }
                      }}
                    >
                      {isActive && <span className="follow-active-dot" aria-hidden="true" />}
                      <span className="follow-transition-meta">{s.postureLabel}</span>
                      <PostureImageDropBox
                        variant="scroll"
                        posture={s.posture}
                        imageSrc={diskPostureUrls[s.posture] || postureImages[s.posture]}
                        isSuperAdmin={isSuperAdmin}
                        onUpload={handleUploadImage}
                        onRemove={handleRemoveImage}
                      />
                      <div className="follow-transition-stack">
                        {displayPrefs.readingOrder === 'arabic_first' ? (
                          <>
                            {displayPrefs.arabic.visible && (
                              <p className="follow-arabic" dir="rtl" style={getLineStyle('arabic', 1.28)}>
                                {s.arabic}
                              </p>
                            )}
                            {displayPrefs.translit.visible && (
                              <p className="follow-translit" style={getLineStyle('translit', 1.32)}>
                                {renderShaddahText(s.transliteration)}
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            {displayPrefs.translit.visible && (
                              <p className="follow-translit" style={getLineStyle('translit', 1.32)}>
                                {renderShaddahText(s.transliteration)}
                              </p>
                            )}
                            {displayPrefs.arabic.visible && (
                              <p className="follow-arabic" dir="rtl" style={getLineStyle('arabic', 1.28)}>
                                {s.arabic}
                              </p>
                            )}
                          </>
                        )}
                        {displayPrefs.translation.visible && (
                          <p className="follow-translation" style={getLineStyle('translation', 1.06)}>
                            “{s.translation}”
                          </p>
                        )}
                        {s.movementCue && (
                          <p className="follow-movement-cue">{s.movementCue}</p>
                        )}
                      </div>
                    </div>
                  );
                }

                const hasActiveChild = group.items.some(item => item.globalIndex === stepIndex);

                return (
                  <section
                    key={group.key}
                    className={`follow-posture-card ${hasActiveChild ? 'has-active-step' : ''}`}
                  >
                    <div className="follow-step-meta">
                      <span className="follow-posture-heading">{group.postureLabel}</span>
                    </div>

                    {group.title && (
                      <div className="follow-title-wrap">
                        <h3 className="follow-scroll-title">{group.title}</h3>
                        {group.subtitle && (
                          <p className="follow-step-subtitle">{group.subtitle}</p>
                        )}
                      </div>
                    )}

                    {group.hasRak3Switcher && (
                      <div className="follow-rak3-inline">
                        <div className="follow-rak3-inline-head">
                          <span>Your choice · recited quietly</span>
                          <button
                            type="button"
                            className="follow-rak3-info-btn"
                            aria-label="Learn about Rak'ah 3 and 4 choices"
                            onClick={() => setIsRak3SheetOpen(true)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="12" cy="12" r="9" />
                              <path d="M12 11v5M12 8h.01" />
                            </svg>
                          </button>
                        </div>
                        <div className="follow-rak3-inline-tabs" role="group" aria-label="Rak'ah 3 and 4 recitation">
                          {[
                            { id: RAK3_OPTIONS.TASBIHAT_1X, label: 'Tasbihat 1×' },
                            { id: RAK3_OPTIONS.TASBIHAT_3X, label: 'Tasbihat 3×' },
                            { id: RAK3_OPTIONS.FATIHA, label: 'Al-Fatiha' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`follow-rak3-inline-tab ${rak3Option === opt.id ? 'active' : ''}`}
                              onClick={() => handleSelectRak3(opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <PostureImageDropBox
                      variant="scroll"
                      posture={group.posture}
                      imageSrc={diskPostureUrls[group.posture] || postureImages[group.posture]}
                      isSuperAdmin={isSuperAdmin}
                      onUpload={handleUploadImage}
                      onRemove={handleRemoveImage}
                    />

                    <div className="follow-verses-stack">
                      {group.items.map((item, idx) => {
                        const prevSub = idx > 0 ? group.items[idx - 1].subGroup : null;
                        const showSubHeader = item.subGroup && item.subGroup !== prevSub;
                        const isActive = item.globalIndex === stepIndex;

                        return (
                          <React.Fragment key={item.id}>
                            {showSubHeader && (
                              <div className="follow-surah-subheader">
                                <span>{item.subGroup}</span>
                              </div>
                            )}
                            <div
                              ref={(el) => { stepRefs.current[item.globalIndex] = el; }}
                              role="button"
                              tabIndex={0}
                              className={`follow-verse-row ${isActive ? 'active-karaoke' : ''}`}
                              onClick={() => setStepIndex(item.globalIndex)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setStepIndex(item.globalIndex);
                                }
                              }}
                            >
                              {isActive && <span className="follow-active-dot" aria-hidden="true" />}
                              {item.repTag && (
                                <span className="follow-rep-tag">{item.repTag}</span>
                              )}
                              {displayPrefs.readingOrder === 'arabic_first' ? (
                                <>
                                  {displayPrefs.arabic.visible && (
                                    <p className="follow-arabic" style={getLineStyle('arabic', 1.28)}>
                                      {item.arabic}
                                    </p>
                                  )}
                                  {displayPrefs.translit.visible && (
                                    <p className="follow-translit" style={getLineStyle('translit', 1.32)}>
                                      {renderShaddahText(item.transliteration)}
                                    </p>
                                  )}
                                </>
                              ) : (
                                <>
                                  {displayPrefs.translit.visible && (
                                    <p className="follow-translit" style={getLineStyle('translit', 1.32)}>
                                      {renderShaddahText(item.transliteration)}
                                    </p>
                                  )}
                                  {displayPrefs.arabic.visible && (
                                    <p className="follow-arabic" style={getLineStyle('arabic', 1.28)}>
                                      {item.arabic}
                                    </p>
                                  )}
                                </>
                              )}
                              {displayPrefs.translation.visible && (
                                <p className="follow-translation" style={getLineStyle('translation', 1.06)}>
                                  “{item.translation}”
                                </p>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Slim Docked Bottom Playback Bar (~56px) */}
      {!isCompleted && (
        <div className="follow-docked-bar" role="region" aria-label="Follow-along playback controls">
          <div className="follow-progress-bar">
            <div className="follow-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="follow-docked-inner">
            <button
              type="button"
              className="follow-docked-step-btn"
              disabled={stepIndex === 0}
              aria-label="Previous step"
              onClick={() => {
                setIsAutoPlaying(false);
                setStepIndex(i => Math.max(0, i - 1));
              }}
            >
              <PrevStepIcon />
            </button>

            <button
              type="button"
              className={`follow-docked-play-btn ${isAutoPlaying ? 'playing' : ''}`}
              onClick={() => setIsAutoPlaying(p => !p)}
            >
              {isAutoPlaying ? <PauseIcon /> : <PlayIcon />}
              <span>{isAutoPlaying ? 'Pause' : 'Start Follow-Along'}</span>
            </button>

            <button
              type="button"
              className="follow-docked-step-btn"
              aria-label={stepIndex === steps.length - 1 ? 'Finish prayer' : 'Next step'}
              onClick={() => {
                setIsAutoPlaying(false);
                if (stepIndex < steps.length - 1) {
                  setStepIndex(i => i + 1);
                } else {
                  setIsCompleted(true);
                  ProgressionManager.addHasanat(50, 'follow_along_prayer');
                }
              }}
            >
              {stepIndex === steps.length - 1 ? <CheckIcon /> : <NextStepIcon />}
            </button>
          </div>
        </div>
      )}

      {/* Reusable 5-Prayer Chronological Bottom Sheet */}
      <PrayerPickerSheet
        isOpen={isPrayerPickerOpen}
        selectedPrayerId={selectedPrayer.id}
        onSelectPrayer={setSelectedPrayer}
        onClose={() => setIsPrayerPickerOpen(false)}
      />

      {/* One-time / On-demand Rak'ah 3 & 4 Choice Sheet */}
      <Rak3ChoiceSheet
        isOpen={isRak3SheetOpen}
        initialChoice={localStorage.getItem(RAK3_PROMPTED_KEY) === '1' ? rak3Option : null}
        prayerMode={prayerMode}
        onConfirm={handleConfirmRak3Sheet}
        onClose={handleCloseRak3Sheet}
      />
    </div>
  );
};

export default FollowAlongPrayer;
