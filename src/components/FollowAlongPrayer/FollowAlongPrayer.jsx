import React, { useState, useEffect, useRef, useMemo } from 'react';
import phrasesData from '../../data/phrases.json';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService from '../../services/VoiceTransformationService';
import { ProgressionManager } from '../../services/ProgressionManager';
import PrayerModeService from '../../services/PrayerModeService';
import AuthService from '../../services/AuthService';
import { listServerVisuals, uploadVisualImage, deleteVisualImage } from '../../utils/imageUpload';
import TransliterationKeyGuide from './TransliterationKeyGuide';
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

const PRAYER_OPTIONS = [
  { id: 'fajr', name: 'Fajr', rakaat: 2, label: "2 Raka'at" },
  { id: 'maghrib', name: 'Maghrib', rakaat: 3, label: "3 Raka'at" },
  { id: 'dhuhr', name: 'Dhuhr / Asr / Isha', rakaat: 4, label: "4 Raka'at" },
];

const POSTURE_ICONS = {
  niyyah: '🕌',
  standing: '🧍',
  takbir: '🙌',
  qunut: '🤲',
  ruku: '🙇',
  standing_after_ruku: '🧍',
  sujood: '🧎',
  sitting_between_sujood: '🧘',
  sitting: '🧘',
  salam: '🕊️',
};

const POSTURE_IMAGE_STORAGE_KEY = 'salat_posture_images';
const DISPLAY_PREFS_STORAGE_KEY = 'salat_follow_display_prefs';

const DEFAULT_DISPLAY_PREFS = {
  arabic: { visible: true, scale: 1.0 },
  translit: { visible: true, scale: 1.0 },
  translation: { visible: true, scale: 1.0 },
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

function buildPrayerSteps(rakaatCount, prayerMode = null) {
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
    postureLabel: 'Standing — Intention (Niyyah)',
    title: 'Make Your Intention',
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
      postureLabel: 'Raise Hands to Ears',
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

  const makeTakbir = (id, rakaat, label) => ({
    id,
    rakaat,
    posture: 'takbir',
    postureLabel: `Raka'at ${rakaat} • ${label}`,
    title: 'Allahu Akbar',
    arabic: 'اَللَّهُ أَكْبَر',
    transliteration: 'Ullahu Akbar',
    translation: 'Allah is the Greatest',
    phraseId: takbirPhraseId,
    audio: takbirAudio,
  });

  for (let r = 1; r <= rakaatCount; r++) {
    if (r <= 2) {
      fatiha.forEach((p, idx) => {
        steps.push({
          id: `r${r}_fatiha_${idx}`,
          rakaat: r,
          posture: 'standing',
          postureLabel: idx === 0 ? `Raka'at ${r} • Standing (Qiyam)` : `Surah Al-Fatiha (${idx + 1}/${fatiha.length})`,
          title: idx === 0 ? `Surah Al-Fatiha (1/${fatiha.length})` : null,
          arabic: p.arabic,
          transliteration: p.transliteration,
          translation: p.translation,
          phraseId: p.id,
          audio: p.audio,
          showImage: idx === 0,
        });
      });

      ikhlas.forEach((p, idx) => {
        steps.push({
          id: `r${r}_ikhlas_${idx}`,
          rakaat: r,
          posture: 'standing',
          postureLabel: idx === 0 ? `Raka'at ${r} • Standing (Qiyam)` : `Surah Al-Ikhlas (${idx + 1}/${ikhlas.length})`,
          title: idx === 0 ? `Surah Al-Ikhlas (1/${ikhlas.length})` : null,
          arabic: p.arabic,
          transliteration: p.transliteration,
          translation: p.translation,
          phraseId: p.id,
          audio: p.audio,
          showImage: false,
        });
      });

      if (r === 2) {
        steps.push({
          id: 'r2_qunut',
          rakaat: 2,
          posture: 'qunut',
          postureLabel: "Raka'at 2 • Raise Palms (Qunut)",
          title: 'Qunut Supplication',
          arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
          transliteration: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina adhaban-nar',
          translation: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
          phraseId: null,
        });
      }
    } else {
      const tasbihPhrase = tasbihat[0] || {
        arabic: 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ',
        transliteration: 'Subhanallahi wal-hamdulillahi wa la ilaha illallahu wallahu akbar',
        translation: 'Glory be to Allah, all praise is for Allah, there is no god but Allah, and Allah is the Greatest.',
      };
      steps.push({
        id: `r${r}_tasbihat`,
        rakaat: r,
        posture: 'standing',
        postureLabel: `Raka'at ${r} • Standing (Qiyam)`,
        title: "Tasbihat al-Arba'a (3x)",
        arabic: tasbihPhrase.arabic,
        transliteration: tasbihPhrase.transliteration,
        translation: tasbihPhrase.translation,
        phraseId: tasbihPhrase.id || null,
        audio: tasbihPhrase.audio,
      });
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
      postureLabel: `Raka'at ${r} • Bowing (Ruku)`,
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
      postureLabel: `Raka'at ${r} • Standing After Ruku`,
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
      postureLabel: `Raka'at ${r} • First Prostration (Sujood)`,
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
      postureLabel: `Raka'at ${r} • Sitting Between Sujood (Jalsa)`,
      title: 'Sit Between Prostrations',
      arabic: 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ',
      transliteration: 'Astaghfirullaha rabbi wa atubu ilayh',
      translation: 'I seek forgiveness from Allah my Lord and turn to Him in repentance.',
      phraseId: null,
    });

    // Allahu Akbar before Sujood 2
    steps.push(makeTakbir(`r${r}_takbir_sujood2`, r, 'Transition to Second Sujood'));

    // Sujood 2
    steps.push({
      id: `r${r}_sujood2`,
      rakaat: r,
      posture: 'sujood',
      postureLabel: `Raka'at ${r} • Second Prostration (Sujood)`,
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
            postureLabel: idx === 0
              ? `Raka'at ${r} • Sitting (Tashahhud)`
              : `Tashahhud (${idx + 1}/${tashahhudPhrases.length})`,
            title: idx === 0 ? 'Tashahhud' : null,
            arabic: p.arabic,
            transliteration: p.transliteration,
            translation: p.translation,
            phraseId: p.id,
            audio: p.audio,
            showImage: idx === 0,
          });
        });
      } else {
        steps.push({
          id: `r${r}_tashahhud`,
          rakaat: r,
          posture: 'sitting',
          postureLabel: `Raka'at ${r} • Sitting (Tashahhud)`,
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
            posture: isClosingTakbir ? 'takbir' : 'salam',
            postureLabel: isClosingTakbir
              ? `Raka'at ${r} • Closing Takbir (Optional 3×)`
              : idx === 0
                ? `Raka'at ${r} • Concluding Tasleem (Salam)`
                : `Tasleem (${idx + 1}/${tasleemPhrases.filter(tp => tp.id !== 'tasleem_takbir_3x').length})`,
            title: isClosingTakbir
              ? 'Closing Takbir (3×)'
              : idx === 0
                ? 'Tasleem (Concluding Prayer)'
                : null,
            arabic: p.arabic,
            transliteration: p.transliteration,
            translation: p.translation,
            phraseId: p.id,
            audio: p.audio,
            showImage: idx === 0 || isClosingTakbir,
          });
        });
      } else {
        steps.push({
          id: `r${r}_salam`,
          rakaat: r,
          posture: 'salam',
          postureLabel: `Raka'at ${r} • Concluding Salam`,
          title: 'Salam (Concluding Prayer)',
          arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
          transliteration: 'As-salamu 3alaykum wa raHmatul-lawhi wa barakatuh',
          translation: 'Peace be upon you all, and the mercy of Allah and His blessings.',
          phraseId: null,
        });
      }
    } else if (r !== 2) {
      // Rising for next Raka'at (after Raka'at 1 or 3)
      steps.push(makeTakbir(`r${r}_takbir_rise`, r, `Rising for Raka'at ${r + 1}`));
    } else {
      // Rising for Raka'at 3 after Tashahhud
      steps.push(makeTakbir(`r${r}_takbir_rise`, r, `Rising for Raka'at ${r + 1}`));
    }
  }

  return steps;
}

const PostureImageDropBox = ({ posture, imageSrc, isSuperAdmin, onUpload, onRemove }) => {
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
      className={`posture-dropbox ${isDragging ? 'dragging' : ''} ${imageSrc ? 'has-image' : ''} ${isUploading ? 'is-uploading' : ''}`}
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
          <img src={imageSrc} alt={`${posture} posture`} />
          {isSuperAdmin && (
            <div className="posture-image-actions">
              <button
                type="button"
                className="posture-img-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.click();
                }}
                title="Replace image"
              >
                <span className="material-symbols-outlined">edit</span>
              </button>
              <button
                type="button"
                className="posture-img-btn danger"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(posture);
                }}
                title="Remove image"
              >
                <span className="material-symbols-outlined">delete</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="posture-dropbox-empty">
          <span className="material-symbols-outlined">add_photo_alternate</span>
          <span>
            {isUploading
              ? 'Saving PNG…'
              : `Drop or click to add ${posture.replace(/_/g, ' ')} photo`}
          </span>
          {errorMsg && <span style={{ color: '#b3261e', fontSize: '0.75rem' }}>{errorMsg}</span>}
        </div>
      )}
    </div>
  );
};

const FollowAlongPrayer = ({ onBack }) => {
  const [selectedPrayer, setSelectedPrayer] = useState(PRAYER_OPTIONS[0]);
  const [viewMode, setViewMode] = useState('scroll'); // 'scroll' (karaoke) | 'focus' (single card)
  const [stepIndex, setStepIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [postureImages, setPostureImages] = useState(() => loadPostureImages());
  const [diskPostureUrls, setDiskPostureUrls] = useState({});
  const [displayPrefs, setDisplayPrefs] = useState(() => loadDisplayPrefs());
  const [prayerMode, setPrayerMode] = useState(() => PrayerModeService.getMode());
  const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());

  useEffect(() => {
    const modeHandler = () => setPrayerMode(PrayerModeService.getMode());
    const authHandler = () => setIsSuperAdmin(AuthService.isSuperAdmin());
    window.addEventListener('prayer-mode-change', modeHandler);
    window.addEventListener('auth-state-change', authHandler);
    return () => {
      window.removeEventListener('prayer-mode-change', modeHandler);
      window.removeEventListener('auth-state-change', authHandler);
    };
  }, []);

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
      setDiskPostureUrls(prev => ({ ...map, ...Object.fromEntries(Object.entries(prev).filter(([k, v]) => map[k] && String(v).includes('?t='))) }));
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

  const togglePrefVisible = (key) => {
    updateDisplayPref(key, cur => ({ ...cur, visible: !cur.visible }));
  };

  const adjustPrefScale = (key, delta) => {
    updateDisplayPref(key, cur => ({
      ...cur,
      scale: Math.min(1.8, Math.max(0.7, Math.round((cur.scale + delta) * 100) / 100)),
    }));
  };

  // Determine which visible option(s) have the largest scale to highlight as focus color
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
      color: isFocus ? 'var(--color-primary)' : 'var(--color-on-surface-variant, #555)',
      fontWeight: isFocus ? 800 : 500,
    };
  };

  const audioRef = useRef(new Audio());
  const timerRef = useRef(null);
  const stepRefs = useRef([]);

  const steps = useMemo(
    () => buildPrayerSteps(selectedPrayer.rakaat, prayerMode),
    [selectedPrayer, prayerMode]
  );

  const currentStep = steps[stepIndex];

  const handleUploadImage = async (posture, file) => {
    const safeFile = `${posture}.png`;
    const result = await uploadVisualImage({ filename: safeFile, file, target: 'postures' });
    setDiskPostureUrls(prev => ({ ...prev, [posture]: result.url }));
    // Clear any legacy browser-only copy once safely persisted to disk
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

  // Auto-scroll to active step in Scroll-Down Karaoke mode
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
              message: `Masha'Allah! ${selectedPrayer.name} prayer completed (+50 Hasanat) 🕌`,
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
        audioRef.current.play().catch(() => {
          timerRef.current = setTimeout(advance, 3200);
        });
      } else {
        timerRef.current = setTimeout(advance, 3200);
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
    <div className="follow-along-container">
      <div className="follow-along-topbar">
        <button type="button" className="follow-back-btn" onClick={onBack}>
          <span className="material-symbols-outlined">arrow_back</span>
          Back to Journey
        </button>

        <div className="follow-topbar-right">
          <div className="view-mode-toggle" role="group" aria-label="View Mode">
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'scroll' ? 'active' : ''}`}
              onClick={() => setViewMode('scroll')}
            >
              <span className="material-symbols-outlined">view_agenda</span>
              Scroll Guide
            </button>
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'focus' ? 'active' : ''}`}
              onClick={() => setViewMode('focus')}
            >
              <span className="material-symbols-outlined">center_focus_strong</span>
              Focus Mode
            </button>
          </div>
        </div>
      </div>

      <div className="prayer-selector-pills">
        {PRAYER_OPTIONS.map(opt => (
          <button
            key={opt.id}
            type="button"
            className={`prayer-pill ${selectedPrayer.id === opt.id ? 'active' : ''}`}
            onClick={() => setSelectedPrayer(opt)}
          >
            <strong>{opt.name}</strong>
            <span>{opt.label}</span>
          </button>
        ))}
      </div>

      {/* Display Customizer Bar (Arabic / Transliteration / Translation + Size) */}
      <div className="follow-customizer-bar" aria-label="Customize Guide Display">
        {[
          { key: 'arabic', label: 'Arabic' },
          { key: 'translit', label: 'Transliteration' },
          { key: 'translation', label: 'Translation' },
        ].map(({ key, label }) => {
          const pref = displayPrefs[key];
          const isFocus = pref.visible && pref.scale >= maxVisibleScale;
          return (
            <div
              key={key}
              className={`customizer-chip ${pref.visible ? 'enabled' : 'disabled'} ${isFocus ? 'is-focus' : ''}`}
            >
              <label className="customizer-check-label">
                <input
                  type="checkbox"
                  checked={pref.visible}
                  onChange={() => togglePrefVisible(key)}
                />
                <span>{label}</span>
              </label>
              <div className="customizer-size-controls">
                <button
                  type="button"
                  className="size-btn"
                  onClick={() => adjustPrefScale(key, -0.15)}
                  disabled={!pref.visible || pref.scale <= 0.7}
                  title={`Decrease ${label} size`}
                >
                  −
                </button>
                <button
                  type="button"
                  className="size-btn"
                  onClick={() => adjustPrefScale(key, 0.15)}
                  disabled={!pref.visible || pref.scale >= 1.8}
                  title={`Increase ${label} size`}
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Small Transliteration Key Guide (H=ح, h=ه, 3=ع) */}
      {displayPrefs.translit.visible && <TransliterationKeyGuide />}

      {/* Sticky Follow-Along Control Bar */}
      {!isCompleted && (
        <div className="follow-sticky-controls">
          <div className="follow-progress-bar">
            <div className="follow-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="follow-controls">
            <button
              type="button"
              className="follow-secondary-btn"
              disabled={stepIndex === 0}
              onClick={() => {
                setIsAutoPlaying(false);
                setStepIndex(i => Math.max(0, i - 1));
              }}
            >
              <span className="material-symbols-outlined">skip_previous</span>
              Prev
            </button>

            <button
              type="button"
              className={`follow-primary-btn ${isAutoPlaying ? 'playing' : ''}`}
              onClick={() => setIsAutoPlaying(p => !p)}
            >
              <span className="material-symbols-outlined">
                {isAutoPlaying ? 'pause' : 'play_arrow'}
              </span>
              {isAutoPlaying ? 'Pause Follow-Along' : 'Start Follow-Along'}
            </button>

            <button
              type="button"
              className="follow-secondary-btn"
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
              {stepIndex === steps.length - 1 ? 'Finish' : 'Next'}
              <span className="material-symbols-outlined">skip_next</span>
            </button>
          </div>
        </div>
      )}

      {isCompleted ? (
        <div className="follow-along-card">
          <div className="follow-complete-view">
            <div className="follow-complete-icon">🕌✨</div>
            <h2>Taqabbal Allah!</h2>
            <p>
              You completed the {selectedPrayer.name} ({selectedPrayer.label}) follow-along prayer guide.
            </p>
            <div className="follow-hasanat-pill">+50 Hasanat 💚</div>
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
        /* ── FOCUS MODE (Single Card) ── */
        <div className="follow-along-card">
          <div className="follow-step-meta">
            <span className="follow-posture-badge">
              <span>{currentStep.postureLabel}</span>
            </span>
            <span className="follow-step-counter">
              Step {stepIndex + 1} of {steps.length}
            </span>
          </div>

          {currentStep.title && <h2 className="follow-step-title">{currentStep.title}</h2>}

          {currentStep.showImage !== false && (
            <PostureImageDropBox
              posture={currentStep.posture}
              imageSrc={diskPostureUrls[currentStep.posture] || postureImages[currentStep.posture]}
              isSuperAdmin={isSuperAdmin}
              onUpload={handleUploadImage}
              onRemove={handleRemoveImage}
            />
          )}

          <div className="follow-recitation-box">
            {displayPrefs.arabic.visible && (
              <p className="follow-arabic" style={getLineStyle('arabic', 2.35)}>
                {currentStep.arabic}
              </p>
            )}
            {displayPrefs.translit.visible && (
              <p className="follow-translit" style={getLineStyle('translit', 1.05)}>
                {renderShaddahText(currentStep.transliteration)}
              </p>
            )}
            {displayPrefs.translation.visible && (
              <p className="follow-translation" style={getLineStyle('translation', 0.95)}>
                "{currentStep.translation}"
              </p>
            )}
          </div>
        </div>
      ) : (
        /* ── SCROLL-DOWN KARAOKE MODE (All Steps on One Page) ── */
        <div className="follow-scroll-list">
          {steps.map((step, idx) => {
            const isActive = idx === stepIndex;
            return (
              <div
                key={step.id}
                ref={(el) => { stepRefs.current[idx] = el; }}
                className={`follow-scroll-item ${isActive ? 'active-karaoke' : ''}`}
                onClick={() => {
                  setStepIndex(idx);
                }}
              >
                <div className="follow-step-meta">
                  <span className="follow-posture-badge">
                    <span>{step.postureLabel}</span>
                  </span>
                  <span className="follow-step-counter">
                    {idx + 1} / {steps.length}
                  </span>
                </div>

                {step.title && <h3 className="follow-scroll-title">{step.title}</h3>}

                {step.showImage !== false && (
                  <PostureImageDropBox
                    posture={step.posture}
                    imageSrc={diskPostureUrls[step.posture] || postureImages[step.posture]}
                    isSuperAdmin={isSuperAdmin}
                    onUpload={handleUploadImage}
                    onRemove={handleRemoveImage}
                  />
                )}

                <div className="follow-recitation-box">
                  {displayPrefs.arabic.visible && (
                    <p className="follow-arabic" style={getLineStyle('arabic', 2.35)}>
                      {step.arabic}
                    </p>
                  )}
                  {displayPrefs.translit.visible && (
                    <p className="follow-translit" style={getLineStyle('translit', 1.05)}>
                      {renderShaddahText(step.transliteration)}
                    </p>
                  )}
                  {displayPrefs.translation.visible && (
                    <p className="follow-translation" style={getLineStyle('translation', 0.95)}>
                      "{step.translation}"
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FollowAlongPrayer;
