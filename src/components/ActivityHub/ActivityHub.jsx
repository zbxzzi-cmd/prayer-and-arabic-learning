import React from 'react';
import './ActivityHub.css';

const ACTIVITIES = [
    {
        id: 'learn',
        title: 'Pronunciation & Learning',
        description: 'Listen, read, and record your recitation.',
        icon: '🎧',
        color: 'var(--color-primary)'
    },
    {
        id: 'flashcards',
        title: 'Flashcards',
        description: 'Test your memory of meanings.',
        icon: '⚡', // Lightning bolt or similar
        color: 'var(--color-accent)'
    },
    {
        id: 'match_game',
        title: 'Match Translation',
        description: 'Connect Arabic words to English.',
        icon: '🧩',
        color: '#889CB4'
    },
    {
        id: 'visual_match',
        title: 'Visual Match',
        description: 'Match images to verses.',
        icon: '🖼️',
        color: '#E67E22' // Orange/Gold
    },
    {
        id: 'guided_repetition',
        title: 'Guided Memorization',
        description: '1-2-1+2 Method: Learn, link, and repeat.',
        icon: '🔁',
        color: '#20B2AA' // Light Sea Green (Distinct but soft)
    }
];

const ActivityHub = ({ section, onBack, onSelectActivity }) => {
    return (
        <div className="activity-hub container">
            <button className="back-button" onClick={onBack}>
                ← Back to Dashboard
            </button>

            <header className="hub-header">
                <span className="hub-label">Current Section</span>
                <h1>{section.title}</h1>
                <p>{section.description}</p>
            </header>

            <div className="activities-grid">
                {ACTIVITIES.map((activity) => (
                    <div
                        key={activity.id}
                        className="activity-card"
                        style={{ borderTopColor: activity.color }}
                        onClick={() => onSelectActivity(activity.id)}
                    >
                        <div className="activity-icon-wrapper" style={{ backgroundColor: activity.color }}>
                            <span className="activity-icon">{activity.icon}</span>
                        </div>
                        <h3>{activity.title}</h3>
                        <p>{activity.description}</p>
                        <button className="start-btn">Start</button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ActivityHub;
