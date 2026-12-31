import React, { useState, useEffect } from 'react';
import phrasesData from '../../data/phrases.json';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import PrayerModeService, { PRAYER_MODES } from '../../services/PrayerModeService';
import AuthService from '../../services/AuthService';

const SECTION_ICONS = {
    takbir:    'front_hand',
    fatiha:    'auto_stories',
    ikhlas:    'flare',
    ruku:      'keyboard_arrow_down',
    sujood:    'person_celebrate',
    tashahhud: 'self_improvement',
    tasbihat:  'format_quote',
    tasleem:   'spa',
};

const allSectionIds = phrasesData.sections.map(s => s.id);

const SectionSelector = ({ onSelectSection, onOpenTeacherMode, onOpenFollowAlong }) => {
    const { hasanat, streak } = ProgressionManager.getState();
    const overall = ProgressService.getOverallProgress(allSectionIds);
    const [prayerMode, setPrayerMode] = useState(() => PrayerModeService.getMode());
    const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());

    // Re-render when progress, mode, or auth updates
    const [, setTick] = useState(0);
    useEffect(() => {
        const handler = () => {
            setTick(t => t + 1);
            setPrayerMode(PrayerModeService.getMode());
            setIsSuperAdmin(AuthService.isSuperAdmin());
        };
        window.addEventListener('progress-update', handler);
        window.addEventListener('prayer-mode-change', handler);
        window.addEventListener('auth-state-change', handler);
        return () => {
            window.removeEventListener('progress-update', handler);
            window.removeEventListener('prayer-mode-change', handler);
            window.removeEventListener('auth-state-change', handler);
        };
    }, []);

    const handleModeSwitch = (mode) => {
        PrayerModeService.setMode(mode);
        setPrayerMode(mode);
    };

    // Find the first non-complete section as the "current" one
    const currentSectionIndex = phrasesData.sections.findIndex(
        s => !ProgressService.isSectionComplete(s.id)
    );
    const currentSection = currentSectionIndex >= 0
        ? phrasesData.sections[currentSectionIndex]
        : phrasesData.sections[phrasesData.sections.length - 1];
    const currentProgress = ProgressService.getSectionProgress(currentSection.id);

    return (
        <div className="dashboard">

            {/* ── Bento top grid ──────────────────────────────────────────── */}
            <section className="bento-grid">

                {/* Current module card */}
                <div className="bento-module-card">
                    <div className="bento-module-glow" />
                    <div className="bento-module-inner">
                        <div className="bento-module-text">
                            <span className="module-badge">Ongoing Journey</span>
                            <h2 className="module-title">{currentSection.title}</h2>
                            <p className="module-desc">
                                {currentSection.description || `Learn the correct pronunciation and meanings of ${currentSection.title}.`}
                            </p>
                            <div className="progress-row">
                                <div className="progress-track">
                                    <div className="progress-fill" style={{ width: `${currentProgress.percentage}%` }} />
                                </div>
                                <span className="progress-label">{currentProgress.percentage}%</span>
                            </div>
                        </div>

                        {/* Circular halo progress */}
                        <div className="halo-wrap">
                            <svg className="halo-svg" viewBox="0 0 128 128">
                                <circle className="halo-bg"       cx="64" cy="64" r="56" />
                                <circle className="halo-progress" cx="64" cy="64" r="56"
                                    strokeDasharray="351.85"
                                    strokeDashoffset={351.85 - (351.85 * (currentProgress.completed.length / currentProgress.total))}
                                />
                            </svg>
                            <div className="halo-label">
                                <span className="halo-count">{currentProgress.completed.length}/{currentProgress.total}</span>
                                <span className="halo-unit">Activities</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Daily streak card */}
                <div className="bento-streak-card">
                    <span className="streak-eyebrow">Daily Devotion</span>
                    <div className="streak-icon-wrap">
                        <span className="material-symbols-outlined fill-icon streak-icon">
                            local_fire_department
                        </span>
                    </div>
                    <div>
                        <h3 className="streak-count">{streak || 0}</h3>
                        <p className="streak-label">Day Streak</p>
                    </div>
                    <p className="streak-note">
                        You're in the top 5% of students this week. Keep up the consistency!
                    </p>
                </div>
            </section>

            {/* ── Follow-Along Prayer CTA ──────────────────────────────────── */}
            <section className="cta-section">
                <button
                    className="cta-btn"
                    onClick={() => onOpenFollowAlong?.()}
                >
                    <div className="cta-inner">
                        <div className="cta-left">
                            <div className="cta-icon-box">
                                <span className="material-symbols-outlined fill-icon" style={{ fontSize: '3rem', color: 'var(--color-on-secondary-container)' }}>
                                    play_circle
                                </span>
                            </div>
                            <div className="cta-text">
                                <h3 className="cta-title">Follow-Along Prayer</h3>
                                <p className="cta-desc">
                                    Start a guided session with real-time cues for postures, recitations, and intentions.
                                </p>
                            </div>
                        </div>
                        <div className="cta-badge">
                            Enter Prayer Sanctuary
                            <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>sensor_door</span>
                        </div>
                    </div>
                </button>
            </section>

            {/* ── Journey Map ──────────────────────────────────────────────── */}
            <section className="journey-section">
                <div className="journey-header">
                    <div>
                        <h2 className="journey-title">The Journey Map</h2>
                        <p className="journey-subtitle">The path from preparation to presence.</p>
                        <div className="journey-mode-selector">
                            <span className="mode-selector-label">Curriculum:</span>
                            <div className="mode-pills-row">
                                <button
                                    className={`journey-mode-pill ${prayerMode === PRAYER_MODES.SIMPLE ? 'active' : ''}`}
                                    onClick={() => handleModeSwitch(PRAYER_MODES.SIMPLE)}
                                    title="Teaches absolute minimum required acts (Wajib-only, e.g. Subhanallah 3x, no optional salawat)"
                                >
                                    <span className="material-symbols-outlined">bolt</span>
                                    <span>Simple (Wajib Only)</span>
                                </button>
                                <button
                                    className={`journey-mode-pill ${prayerMode === PRAYER_MODES.FULL ? 'active' : ''}`}
                                    onClick={() => handleModeSwitch(PRAYER_MODES.FULL)}
                                    title="Teaches the complete recommended prayer with all Mustahab acts"
                                >
                                    <span className="material-symbols-outlined">auto_awesome</span>
                                    <span>Full (Recommended)</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    <button className="view-all-btn">
                        <span>View All Chapters</span>
                        <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>open_in_full</span>
                    </button>
                </div>

                <div className="journey-map-wrap">
                    {/* Decorative S-curve path */}
                    <div className="path-bg" aria-hidden="true">
                        <svg viewBox="0 0 400 1680" fill="none" preserveAspectRatio="xMidYMid meet">
                            <path
                                d="M200 0C200 120 280 120 280 240C280 360 200 360 200 480C200 600 120 600 120 720C120 840 200 840 200 960C200 1080 280 1080 280 1200C280 1320 200 1320 200 1440C200 1560 120 1560 120 1680"
                                style={{ stroke: 'var(--color-outline)' }}
                                strokeWidth="4"
                                strokeDasharray="12 12"
                                opacity="0.40"
                            />
                        </svg>
                    </div>

                    <div className="nodes-col">
                        {phrasesData.sections.map((section, index) => {
                            const isCompleted = ProgressService.isSectionComplete(section.id);
                            const isCurrent  = index === currentSectionIndex;
                            const isLocked   = !isSuperAdmin && !isCompleted && index > currentSectionIndex;
                            const sectionProgress = ProgressService.getSectionProgress(section.id);

                            /* Winding path offsets: center → right → center → left */
                            const offsetClass = ['', 'node-right', '', 'node-left'][index % 4] || '';

                            return (
                                <div
                                    key={section.id}
                                    className={`journey-node ${offsetClass} ${isCurrent ? 'node-current' : ''} ${isLocked ? 'node-locked' : ''}`}
                                    onClick={() => !isLocked && onSelectSection(section)}
                                    style={{ cursor: isLocked ? 'not-allowed' : 'pointer' }}
                                >
                                    <div className="node-circle-wrap">
                                        <div className={`node-circle ${isCurrent ? 'circle-current' : ''} ${isCompleted ? 'circle-done' : ''} ${isLocked ? 'circle-locked' : ''}`}>
                                            <span className={`material-symbols-outlined ${isCompleted || isCurrent ? 'fill-icon' : ''}`} style={{ fontSize: isCurrent ? '2.5rem' : '2rem' }}>
                                                {isLocked ? 'lock' : (SECTION_ICONS[section.id] || 'auto_stories')}
                                            </span>
                                        </div>
                                        {isCurrent && <span className="current-badge">Current</span>}
                                    </div>

                                    <div className="node-info">
                                        <h4 className="node-title">{section.title}</h4>
                                        {isCompleted && (
                                            <div className="node-mastered">
                                                <span className="material-symbols-outlined fill-icon" style={{ fontSize: '0.875rem' }}>check_circle</span>
                                                <span>Mastered</span>
                                            </div>
                                        )}
                                        {isCurrent && (
                                            <p className="node-progress">{sectionProgress.completed.length} of {sectionProgress.total} Activities complete</p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Teacher mode floating button (Superadmin only) */}
            {isSuperAdmin && (
                <button
                    className="fab-teacher"
                    onClick={onOpenTeacherMode}
                    title="Teacher Settings"
                    aria-label="Open teacher settings"
                >
                    <span className="material-symbols-outlined fill-icon">settings_voice</span>
                </button>
            )}

            <style>{`
                /* ── Dashboard shell ─────────────────────────── */
                .dashboard {
                    max-width: 960px;
                    margin: 0 auto;
                    display: flex;
                    flex-direction: column;
                    gap: 48px;
                    padding-bottom: 48px;
                }

                /* ── Bento grid ──────────────────────────────── */
                .bento-grid {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 24px;
                }

                @media (min-width: 768px) {
                    .bento-grid {
                        grid-template-columns: 1fr auto;
                    }
                }

                /* Module card */
                .bento-module-card {
                    position: relative;
                    background: var(--color-surface-container-lowest);
                    border-radius: 1.5rem;
                    padding: 32px;
                    box-shadow: var(--shadow-card);
                    overflow: hidden;
                }

                .bento-module-glow {
                    position: absolute;
                    top: -80px;
                    right: -80px;
                    width: 256px;
                    height: 256px;
                    background: color-mix(in srgb, var(--color-primary) 6%, transparent);
                    border-radius: 50%;
                    filter: blur(48px);
                    pointer-events: none;
                }

                .bento-module-inner {
                    position: relative;
                    display: flex;
                    flex-direction: column;
                    gap: 24px;
                }

                @media (min-width: 640px) {
                    .bento-module-inner {
                        flex-direction: row;
                        align-items: center;
                        justify-content: space-between;
                    }
                }

                .bento-module-text {
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }

                .module-badge {
                    display: inline-block;
                    padding: 4px 14px;
                    border-radius: 999px;
                    background: color-mix(in srgb, var(--color-secondary-container) 30%, transparent);
                    color: var(--color-secondary);
                    font-family: var(--font-headline);
                    font-size: 0.7rem;
                    font-weight: 700;
                    letter-spacing: 0.12em;
                    text-transform: uppercase;
                }

                .module-title {
                    font-family: var(--font-headline);
                    font-size: 1.875rem;
                    font-weight: 800;
                    color: var(--color-primary);
                    line-height: 1.2;
                }

                .module-desc {
                    font-size: 0.9375rem;
                    color: var(--color-on-surface-variant);
                    max-width: 28rem;
                    line-height: 1.6;
                }

                .progress-row {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .progress-track {
                    flex: 1;
                    height: 10px;
                    background: var(--color-surface-container-high);
                    border-radius: 999px;
                    overflow: hidden;
                }

                .progress-fill {
                    height: 100%;
                    background: linear-gradient(to right, var(--color-primary), var(--color-primary-container));
                    border-radius: 999px;
                    box-shadow: 0 0 12px color-mix(in srgb, var(--color-primary) 30%, transparent);
                }

                .progress-label {
                    font-family: var(--font-headline);
                    font-weight: 700;
                    color: var(--color-primary);
                    font-size: 0.9rem;
                }

                /* Halo */
                .halo-wrap {
                    position: relative;
                    width: 128px;
                    height: 128px;
                    flex-shrink: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .halo-svg {
                    width: 100%;
                    height: 100%;
                    transform: rotate(-90deg);
                    overflow: visible;
                }

                .halo-bg {
                    fill: transparent;
                    stroke: var(--color-surface-container-high);
                    stroke-width: 8;
                }

                .halo-progress {
                    fill: transparent;
                    stroke: var(--color-secondary-container);
                    stroke-width: 8;
                    stroke-linecap: round;
                    filter: drop-shadow(0 0 6px color-mix(in srgb, var(--color-secondary-container) 40%, transparent));
                }

                .halo-label {
                    position: absolute;
                    inset: 0;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 2px;
                }

                .halo-count {
                    font-family: var(--font-headline);
                    font-size: 1.25rem;
                    font-weight: 800;
                    color: var(--color-primary);
                    line-height: 1;
                }

                .halo-unit {
                    font-size: 0.6rem;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    color: var(--color-on-surface-variant);
                    font-weight: 600;
                }

                /* Streak card */
                .bento-streak-card {
                    background: var(--color-surface-container-low);
                    border-radius: 1.5rem;
                    padding: 32px 24px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    text-align: center;
                    gap: 12px;
                    min-width: 180px;
                }

                .streak-eyebrow {
                    font-size: 0.65rem;
                    font-weight: 700;
                    letter-spacing: 0.2em;
                    text-transform: uppercase;
                    color: var(--color-on-surface-variant);
                    opacity: 0.6;
                }

                .streak-icon-wrap {
                    position: relative;
                }

                .streak-icon {
                    font-size: 5rem !important;
                    color: var(--color-secondary-container);
                    filter: drop-shadow(0 4px 12px color-mix(in srgb, var(--color-secondary-container) 40%, transparent));
                }

                .streak-count {
                    font-family: var(--font-headline);
                    font-size: 3rem;
                    font-weight: 900;
                    color: var(--color-primary);
                    line-height: 1;
                }

                .streak-label {
                    font-family: var(--font-headline);
                    font-weight: 700;
                    color: var(--color-primary);
                    font-size: 0.9rem;
                }

                .streak-note {
                    font-size: 0.8125rem;
                    color: var(--color-on-surface-variant);
                    line-height: 1.5;
                }

                /* ── CTA button ──────────────────────────────── */
                .cta-section { width: 100%; }

                .cta-btn {
                    width: 100%;
                    padding: 4px;
                    background: linear-gradient(135deg, var(--color-primary), var(--color-primary-container), var(--color-secondary-container));
                    border: none;
                    border-radius: 2rem;
                    cursor: pointer;
                    box-shadow: 0 16px 40px color-mix(in srgb, var(--color-primary) 30%, transparent);
                    transition: var(--transition-journey);
                }

                .cta-btn:hover  { transform: scale(1.01); }
                .cta-btn:active { transform: scale(0.98); }

                .cta-inner {
                    background: var(--color-primary);
                    backdrop-filter: blur(8px);
                    padding: 32px;
                    border-radius: 1.75rem;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 24px;
                    text-align: left;
                }

                @media (min-width: 640px) {
                    .cta-inner {
                        flex-direction: row;
                        justify-content: space-between;
                    }
                }

                .cta-left {
                    display: flex;
                    align-items: center;
                    gap: 24px;
                    flex: 1;
                }

                .cta-icon-box {
                    width: 80px;
                    height: 80px;
                    background: var(--color-secondary-container);
                    border-radius: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    box-shadow: 0 0 28px color-mix(in srgb, var(--color-secondary-container) 50%, transparent);
                }

                .cta-title {
                    font-family: var(--font-headline);
                    font-size: 1.75rem;
                    font-weight: 800;
                    color: #ffffff;
                    margin-bottom: 6px;
                    line-height: 1.2;
                }

                .cta-desc {
                    color: rgba(255,255,255,0.70);
                    font-size: 0.9375rem;
                    max-width: 28rem;
                    line-height: 1.5;
                }

                .cta-badge {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 14px 28px;
                    background: var(--color-secondary-fixed);
                    color: var(--color-on-secondary-fixed);
                    border-radius: 14px;
                    font-family: var(--font-headline);
                    font-size: 0.8125rem;
                    font-weight: 800;
                    letter-spacing: 0.1em;
                    text-transform: uppercase;
                    white-space: nowrap;
                    transition: var(--transition-journey);
                }

                .cta-btn:hover .cta-badge {
                    background: #ffffff;
                }

                /* ── Journey map ─────────────────────────────── */
                .journey-section { display: flex; flex-direction: column; gap: 40px; }

                .journey-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-end;
                    flex-wrap: wrap;
                    gap: 12px;
                }

                .journey-title {
                    font-family: var(--font-headline);
                    font-size: 2.25rem;
                    font-weight: 900;
                    color: var(--color-primary);
                    letter-spacing: -0.02em;
                }

                .journey-subtitle {
                    margin-top: 6px;
                    color: var(--color-on-surface-variant);
                    font-size: 0.9375rem;
                }

                .journey-mode-selector {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    margin-top: 14px;
                    flex-wrap: wrap;
                }

                .mode-selector-label {
                    font-size: 0.75rem;
                    font-weight: 800;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    color: var(--color-on-surface-variant);
                }

                .mode-pills-row {
                    display: inline-flex;
                    align-items: center;
                    flex-wrap: wrap;
                    max-width: 100%;
                    background: var(--color-surface-container-low, #fcfaf6);
                    border: 1.5px solid color-mix(in srgb, var(--color-outline-variant, #ccc) 30%, transparent);
                    border-radius: 999px;
                    padding: 3px;
                    gap: 4px;
                }

                @media (max-width: 520px) {
                    .cta-inner {
                        padding: 22px 18px;
                        gap: 16px;
                    }
                    .cta-left {
                        gap: 14px;
                    }
                    .cta-icon-box {
                        width: 60px;
                        height: 60px;
                    }
                    .cta-title {
                        font-size: 1.35rem;
                    }
                    .bento-module-card {
                        padding: 22px 18px;
                    }
                }

                .journey-mode-pill {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 14px;
                    border-radius: 999px;
                    border: none;
                    background: transparent;
                    color: var(--color-on-surface-variant);
                    font-family: var(--font-headline);
                    font-weight: 700;
                    font-size: 0.8125rem;
                    cursor: pointer;
                    transition: var(--transition-journey);
                }

                .journey-mode-pill .material-symbols-outlined {
                    font-size: 1rem;
                }

                .journey-mode-pill:hover {
                    color: var(--color-primary);
                }

                .journey-mode-pill.active {
                    background: var(--color-primary);
                    color: var(--color-on-primary, #ffffff);
                    box-shadow: 0 2px 10px color-mix(in srgb, var(--color-primary) 30%, transparent);
                }

                .view-all-btn {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    color: var(--color-primary);
                    font-family: var(--font-headline);
                    font-weight: 800;
                    font-size: 0.875rem;
                    background: transparent;
                    border: none;
                    cursor: pointer;
                    padding: 8px 12px;
                    border-radius: 10px;
                    transition: var(--transition-journey);
                }

                .view-all-btn:hover {
                    background: color-mix(in srgb, var(--color-primary) 8%, transparent);
                }

                .journey-map-wrap {
                    position: relative;
                    padding: 40px 16px;
                    min-height: 600px;
                }

                .path-bg {
                    position: absolute;
                    inset: 88px 0 110px;
                    display: flex;
                    justify-content: center;
                    pointer-events: none;
                    overflow: hidden;
                }

                .path-bg svg {
                    width: 100%;
                    max-width: 400px;
                    height: 100%;
                }

                .nodes-col {
                    position: relative;
                    z-index: 10;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 72px;
                }

                /* Node */
                .journey-node {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 12px;
                    transition: var(--transition-journey);
                }

                .journey-node:hover:not(.node-locked) {
                    transform: scale(1.08);
                }

                .node-right { transform: translateX(80px); }
                .node-left  { transform: translateX(-80px); }
                .node-right:hover:not(.node-locked) { transform: translateX(80px) scale(1.08); }
                .node-left:hover:not(.node-locked)  { transform: translateX(-80px) scale(1.08); }

                @media (max-width: 480px) {
                    .node-right, .node-left { transform: translateX(0); }
                    .node-right:hover:not(.node-locked), .node-left:hover:not(.node-locked) { transform: scale(1.08); }
                }

                .node-circle-wrap {
                    position: relative;
                }

                .node-circle {
                    width: 96px;
                    height: 96px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: color-mix(in srgb, var(--color-secondary-container, #E5C04A) 18%, var(--color-surface-container-lowest, #ffffff));
                    color: var(--color-secondary, #8C6400);
                    border: none;
                    box-shadow:
                        0 0 22px color-mix(in srgb, var(--color-secondary-container, #E5C04A) 45%, transparent),
                        0 8px 20px color-mix(in srgb, var(--color-secondary-container, #E5C04A) 22%, transparent);
                    outline: 8px solid color-mix(in srgb, var(--color-secondary-container, #E5C04A) 14%, transparent);
                    transition: var(--transition-journey);
                }

                .circle-done {
                    background: var(--color-primary);
                    color: var(--color-on-primary);
                    border: none;
                    box-shadow: 0 8px 24px color-mix(in srgb, var(--color-primary) 25%, transparent);
                    outline: 8px solid color-mix(in srgb, var(--color-primary) 8%, transparent);
                }

                .circle-current {
                    width: 120px;
                    height: 120px;
                    background: var(--color-primary-container);
                    color: var(--color-on-primary);
                    border: none;
                    box-shadow: 0 12px 32px color-mix(in srgb, var(--color-primary) 30%, transparent);
                    outline: 10px solid color-mix(in srgb, var(--color-primary) 12%, transparent);
                }

                .circle-locked {
                    background: var(--color-surface-container-high);
                    color: var(--color-on-surface-variant);
                    border: none;
                    box-shadow: none;
                    outline: none;
                    opacity: 0.45;
                }

                .journey-node:hover:not(.node-locked) .node-circle:not(.circle-current) {
                    background: var(--color-primary);
                    color: var(--color-on-primary);
                }

                .current-badge {
                    position: absolute;
                    bottom: -6px;
                    right: -6px;
                    background: var(--color-primary);
                    color: var(--color-on-primary);
                    font-size: 0.625rem;
                    font-weight: 800;
                    letter-spacing: 0.08em;
                    text-transform: uppercase;
                    padding: 3px 10px;
                    border-radius: 999px;
                }

                .node-info { text-align: center; }

                .node-title {
                    font-family: var(--font-headline);
                    font-size: 1.0625rem;
                    font-weight: 700;
                    color: var(--color-primary);
                }

                .node-locked .node-title {
                    color: var(--color-on-surface-variant);
                }

                .node-mastered {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 4px;
                    color: var(--color-primary);
                    margin-top: 4px;
                    font-size: 0.625rem;
                    font-weight: 900;
                    letter-spacing: 0.1em;
                    text-transform: uppercase;
                }

                .node-progress {
                    margin-top: 4px;
                    font-size: 0.75rem;
                    font-weight: 600;
                    color: var(--color-on-surface-variant);
                }

                /* ── FAB: teacher mode ─────────────────────── */
                .fab-teacher {
                    position: fixed;
                    bottom: 112px;
                    right: 32px;
                    width: 56px;
                    height: 56px;
                    background: var(--color-primary);
                    color: var(--color-on-primary);
                    border: none;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    box-shadow: 0 8px 24px color-mix(in srgb, var(--color-primary) 35%, transparent);
                    z-index: 90;
                    transition: var(--transition-journey);
                }

                .fab-teacher:active { transform: scale(0.90); }

                @media (max-width: 768px) {
                    .fab-teacher { bottom: 96px; right: 20px; }
                }
            `}</style>
        </div>
    );
};

export default SectionSelector;
