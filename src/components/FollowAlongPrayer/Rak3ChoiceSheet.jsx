import React, { useState, useEffect } from 'react';
import { RAK3_OPTIONS, PRAYER_MODES } from '../../services/PrayerModeService';
import './Rak3ChoiceSheet.css';

const RAK3_CHOICES = [
  {
    id: RAK3_OPTIONS.TASBIHAT_1X,
    title: 'Tasbihat al-Arba3a (1×)',
    desc: "Short four-part praise of Allah (SWT). Once is all that's required (the quickest).",
  },
  {
    id: RAK3_OPTIONS.TASBIHAT_3X,
    title: 'Tasbihat al-Arba3a (3×)',
    desc: 'The same short praise, said 3 times (the classic recommended recitation).',
  },
  {
    id: RAK3_OPTIONS.FATIHA,
    title: 'Surah Al-Fatiha (1×)',
    desc: "The opening Quran chapter from Rik'as 1 & 2, recited once quietly.",
  },
];

const Rak3ChoiceSheet = ({
  isOpen,
  initialChoice,
  prayerMode,
  onConfirm,
  onClose,
}) => {
  const defaultForMode =
    prayerMode === PRAYER_MODES.SIMPLE
      ? RAK3_OPTIONS.TASBIHAT_1X
      : RAK3_OPTIONS.TASBIHAT_3X;

  const [selected, setSelected] = useState(initialChoice || defaultForMode);

  useEffect(() => {
    if (isOpen) {
      setSelected(initialChoice || defaultForMode);
    }
  }, [isOpen, initialChoice, defaultForMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="rak3-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rak3-sheet-title"
      onClick={onClose}
    >
      <div className="rak3-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rak3-sheet-handle" aria-hidden="true" />

        <div className="rak3-sheet-header">
          <h2 id="rak3-sheet-title" className="rak3-sheet-title">
            Quick Choice for Rik&apos;as 3 &amp; 4
          </h2>
          <button
            type="button"
            className="rak3-sheet-close"
            onClick={onClose}
            aria-label="Close Rik'as 3 and 4 choice"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <p className="rak3-sheet-intro">
          In Rik&apos;as (units) 3 &amp; 4, we have a nice little choice of what to recite while standing! Instead of two Quranic chapters like in Rik&apos;as 1 &amp; 2, you quietly whisper just one of these:
        </p>

        <div className="rak3-sheet-options" role="radiogroup" aria-label="Rik'as 3 and 4 recitation">
          {RAK3_CHOICES.map((opt) => {
            const isSelected = selected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`rak3-option-row ${isSelected ? 'active' : ''}`}
                onClick={() => setSelected(opt.id)}
              >
                <span className="rak3-option-radio" aria-hidden="true">
                  {isSelected && <span className="rak3-option-radio-dot" />}
                </span>
                <span className="rak3-option-copy">
                  <span className="rak3-option-title">{opt.title}</span>
                  <span className="rak3-option-desc">{opt.desc}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="rak3-sheet-footnote">
          Not sure? Just keep the selected one! You can switch this anytime in Aa or on the Rik&apos;a 3 card, and read more in our Simple vs. Full Guide inside Library.
        </p>

        <button
          type="button"
          className="rak3-confirm-btn"
          onClick={() => onConfirm?.(selected)}
        >
          Continue to Prayer
        </button>
      </div>
    </div>
  );
};

export default Rak3ChoiceSheet;
