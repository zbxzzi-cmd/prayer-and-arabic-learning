import React, { useState, useEffect } from 'react';
import './ActivityHub.css';
import ProgressService from '../../services/ProgressService';
import PrayerModeService, { PRAYER_MODES } from '../../services/PrayerModeService';
import {
    sectionHasMasteryChunks,
    buildMasteryRounds,
    getLevel2RoundIdPrefix,
} from '../../utils/chunkQuizUtils';

const ACTIVITIES = [
    {
        id: 'pronunciation',
        title: 'Pronunciation Lab',
        description: 'Listen to the teacher recording, follow along, and record your own recitation for AI feedback.',
        icon: '🎧',
        featured: true,
    },
    {
        id: 'meanings',
        title: 'Meanings & Match',
        description: 'Flip cards with audio and transliteration, then check your recall with a quick Tap-to-Match round.',
        icon: '📖',
    },
    {
        id: 'guided_memorization',
        title: 'Guided Memorization',
        description: 'Use the 1-2-1+2 method to deeply encode each phrase in memory.',
        icon: '🧠',
    },
];

const ActivityHub = ({ section, onBack, onSelectActivity }) => {
    const [, setTick] = useState(0);
    useEffect(() => {
        const handler = () => setTick(t => t + 1);
        window.addEventListener('progress-update', handler);
        window.addEventListener('prayer-mode-change', handler);
        return () => {
            window.removeEventListener('progress-update', handler);
            window.removeEventListener('prayer-mode-change', handler);
        };
    }, []);

    const sectionProgress = ProgressService.getSectionProgress(section.id);
    const activePrayerMode = PrayerModeService.getMode();
    const activePhrases = PrayerModeService.getPhrasesForSection(section);
    const hasMastery = sectionHasMasteryChunks(activePhrases, 3);
    const requiredRoundIds = hasMastery
        ? buildMasteryRounds(activePhrases, 7, getLevel2RoundIdPrefix(section.id, activePrayerMode)).map(r => r.id)
        : [];
    const showLevel2Star = hasMastery && ProgressService.isLevel2Mastered(section.id, requiredRoundIds);

    return (
        <div className="activity-hub">

            {/* Back link */}
            <button className="hub-back" onClick={onBack}>
                <span className="material-symbols-outlined">arrow_back</span>
                <span>Journey Map</span>
            </button>

            {/* Section header */}
            <header className="hub-header">
                <div className="hub-header-top-row">
                    <span className="hub-eyebrow">Current Section</span>
                    <div className="hub-mode-toggle-pill">
                        <button
                            type="button"
                            className={`hub-mode-btn ${PrayerModeService.getMode() === PRAYER_MODES.SIMPLE ? 'active' : ''}`}
                            onClick={() => PrayerModeService.setMode(PRAYER_MODES.SIMPLE)}
                            title="Minimal required acts only (Wajib)"
                        >
                            <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>bolt</span>
                            Simple (Wajib)
                        </button>
                        <button
                            type="button"
                            className={`hub-mode-btn ${PrayerModeService.getMode() === PRAYER_MODES.FULL ? 'active' : ''}`}
                            onClick={() => PrayerModeService.setMode(PRAYER_MODES.FULL)}
                            title="Full recitation with recommended acts (Mustahab)"
                        >
                            <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>auto_awesome</span>
                            Full (Recommended)
                        </button>
                    </div>
                </div>
                <h1 className="hub-title">{section.title}</h1>
                <p className="hub-desc">{section.description}</p>
                <div className="hub-progress-summary">
                    <div className="hub-progress-track">
                        <div className="hub-progress-fill" style={{ width: `${sectionProgress.percentage}%` }} />
                    </div>
                    <span className="hub-progress-text">{sectionProgress.completed.length} of {sectionProgress.total} completed ({sectionProgress.percentage}%)</span>
                </div>
            </header>

            {/* Activities grid */}
            <div className="activities-grid">
                {ACTIVITIES.map((activity) => {
                    const isCompleted = ProgressService.isActivityComplete(section.id, activity.id);

                    return (
                        <div
                            key={activity.id}
                            className={`activity-card activity-card--${activity.id} ${activity.featured ? 'activity-card--featured' : ''} ${isCompleted ? 'activity-card--completed' : ''}`}
                            onClick={() => onSelectActivity(activity.id)}
                        >
                            <div className={`activity-icon-box ${activity.featured ? 'icon-box--featured' : ''}`}>
                                <span className="activity-emoji" role="img">{activity.icon}</span>
                            </div>

                            <div className="activity-card-body">
                                <div className="activity-title-row">
                                    <h3 className="activity-title">
                                        {activity.title}
                                        {activity.id === 'meanings' && showLevel2Star && (
                                            <span
                                                className="material-symbols-outlined fill-icon"
                                                title="Level 2 Word Mastery earned"
                                                aria-label="Level 2 Word Mastery earned"
                                                style={{
                                                    fontSize: '1.05rem',
                                                    marginLeft: '6px',
                                                    verticalAlign: 'middle',
                                                    color: 'var(--color-secondary-container, #E5C04A)',
                                                }}
                                            >
                                                star
                                            </span>
                                        )}
                                    </h3>
                                    {isCompleted && (
                                        <span className="activity-status-chip">
                                            <span className="material-symbols-outlined fill-icon" style={{ fontSize: '0.875rem' }}>check_circle</span>
                                            Done
                                        </span>
                                    )}
                                </div>
                                <p className="activity-desc">{activity.description}</p>
                            </div>

                            <div className="activity-card-footer">
                                <span className="start-label">{isCompleted ? 'Review' : 'Start'}</span>
                                <span className="material-symbols-outlined" style={{ fontSize: '1.125rem' }}>
                                    arrow_forward
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default ActivityHub;
