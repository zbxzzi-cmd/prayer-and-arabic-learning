import React, { useState, useEffect } from 'react';
import './PrayerPickerSheet.css';

export const DAILY_PRAYERS = [
  { id: 'fajr', name: 'Fajr', timeCue: 'Dawn, before sunrise', rakaat: 2, label: "2 rik'as" },
  { id: 'dhuhr', name: 'Dhuhr', timeCue: 'Midday', rakaat: 4, label: "4 rik'as" },
  { id: 'asr', name: 'Asr', timeCue: 'Afternoon', rakaat: 4, label: "4 rik'as" },
  { id: 'maghrib', name: 'Maghrib', timeCue: 'Just after sunset', rakaat: 3, label: "3 rik'as" },
  { id: 'isha', name: 'Isha', timeCue: 'Night', rakaat: 4, label: "4 rik'as" },
];

const PrayerTimeIcon = ({ id }) => {
  switch (id) {
    case 'fajr':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4v3M5.6 7.6l2.1 2.1M18.4 7.6l-2.1 2.1M3 16h18M7 16a5 5 0 0 1 10 0M6 19.5h12" />
        </svg>
      );
    case 'dhuhr':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
        </svg>
      );
    case 'asr':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="10" r="3.5" />
          <path d="M12 3.5v1.5M5.5 10H4M20 10h-1.5M7.4 5.4l1.1 1.1M16.6 5.4l-1.1 1.1M3 18h18" />
        </svg>
      );
    case 'maghrib':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 10V6M12 6l-2 2M12 6l2 2M3 16h18M7 16a5 5 0 0 1 10 0M5 19.5h14" />
        </svg>
      );
    case 'isha':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18.5 14.5A6.5 6.5 0 0 1 9.5 5.5a6.5 6.5 0 1 0 9 9Z" />
        </svg>
      );
  }
};

const PrayerPickerSheet = ({ isOpen, selectedPrayerId = null, onSelectPrayer, onClose }) => {
  const [view, setView] = useState('list'); // 'list' | 'guide'

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) setView('list');
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="prayer-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prayer-picker-title"
      onClick={onClose}
    >
      <div className="prayer-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="prayer-sheet-handle" aria-hidden="true" />

        {view === 'list' ? (
          <>
            <div className="prayer-sheet-header">
              <div>
                <h2 id="prayer-picker-title" className="prayer-sheet-title">Choose a Prayer</h2>
                <p className="prayer-sheet-subtitle">Daily prayers in dawn-to-night order</p>
              </div>
              <button
                type="button"
                className="prayer-sheet-close"
                onClick={onClose}
                aria-label="Close prayer picker"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div className="prayer-sheet-list" role="listbox" aria-label="Five daily prayers">
              {DAILY_PRAYERS.map((prayer) => {
                const isActive = Boolean(selectedPrayerId && prayer.id === selectedPrayerId);
                return (
                  <button
                    key={prayer.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`prayer-sheet-option ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      onSelectPrayer?.(prayer);
                      onClose?.();
                    }}
                  >
                    <span className="prayer-option-icon">
                      <PrayerTimeIcon id={prayer.id} />
                    </span>
                    <span className="prayer-option-copy">
                      <span className="prayer-option-name">{prayer.name}</span>
                      <span className="prayer-option-cue">{prayer.timeCue}</span>
                    </span>
                    <span className="prayer-option-right">
                      <span className="prayer-option-rakaat">{prayer.label}</span>
                      {isActive && (
                        <span className="prayer-option-check" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12.5 9.5 17 19 7.5" />
                          </svg>
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="prayer-sheet-info">
              <button
                type="button"
                className="prayer-info-toggle"
                onClick={() => setView('guide')}
              >
                <span className="prayer-info-toggle-left">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v5M12 8h.01" />
                  </svg>
                  <span>New to the 5 daily prayers?</span>
                </span>
                <svg
                  className="prayer-info-chevron"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </button>
            </div>
          </>
        ) : (
          <div className="prayer-guide-view">
            <div className="prayer-guide-nav">
              <button
                type="button"
                className="prayer-guide-back"
                onClick={() => setView('list')}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5M11 6l-6 6 6 6" />
                </svg>
                <span>Back</span>
              </button>
              <button
                type="button"
                className="prayer-sheet-close"
                onClick={onClose}
                aria-label="Close guide"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <h2 id="prayer-picker-title" className="prayer-guide-heading">
              Five Quiet Meetings With Allah
            </h2>

            <p className="prayer-guide-intro">
              Prayer isn&apos;t meant to feel like a heavy checklist. Think of it as five special, one-on-one meetings each day with the Master of the Heavens and the Earth! For a few quiet minutes, you get to step away from the noise of life, stand before Allah (SWT), thank Him, and pour out everything on your heart.
            </p>

            <div className="prayer-guide-windows">
              <div className="prayer-window-row">
                <span className="prayer-window-title">Morning · Fajr (2 rik&apos;as)</span>
                <p className="prayer-window-copy">
                  A gentle dawn prayer before sunrise to begin your morning feeling grounded and at peace.
                </p>
              </div>
              <div className="prayer-window-row">
                <span className="prayer-window-title">Midday · Dhuhr &amp; Asr (4 + 4 rik&apos;as)</span>
                <p className="prayer-window-copy">
                  Your midday reset. You can pray these two separately, or <strong>combine them back-to-back</strong> starting at the Dhuhr adhan for one unhurried pause in your day.
                </p>
              </div>
              <div className="prayer-window-row">
                <span className="prayer-window-title">Evening · Maghrib &amp; Isha (3 + 4 rik&apos;as)</span>
                <p className="prayer-window-copy">
                  Your evening wind-down after sunset. Just like midday, you can pray them separately or <strong>combine them back-to-back</strong> starting at the Maghrib adhan.
                </p>
              </div>
            </div>

            <p className="prayer-guide-closing">
              And here&apos;s the best part: you don&apos;t have to learn five different prayers! All five follow the exact same movements and words from start to finish. Only your quiet intention and the number of units (rik&apos;as) change, and Dhuhr, Asr, and Isha even share the exact same 4-rik&apos;a flow.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrayerPickerSheet;
