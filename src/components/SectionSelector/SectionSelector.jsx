import React from 'react';
import './SectionSelector.css';
import RewardHeader from '../RewardHeader/RewardHeader';
import phrasesData from '../../data/phrases.json';
import BentoStats from '../Dashboard/BentoStats';

const SectionSelector = ({ onSelectSection, onOpenTeacherMode }) => {
    // Map icons to section IDs
    const iconMap = {
        'takbir': 'front_hand',
        'fatiha': 'auto_stories',
        'ikhlas': 'flare',
        'ruku': 'keyboard_arrow_down',
        'sujood': 'person_celebrate',
        'default': 'auto_stories'
    };

    return (
        <div className="journey-dashboard">
            {/* 1. Reward/Banner Header */}
            <RewardHeader />

            {/* 2. Bento Stats Grid */}
            <BentoStats />

            {/* 3. Call to Action: Follow-Along Prayer */}
            <section className="cta-section group">
                <div className="cta-glow-bg"></div>
                <button className="cta-button" onClick={() => onSelectSection(phrasesData.sections[0])}>
                    <div className="cta-inner">
                        <div className="cta-content-left">
                            <div className="cta-icon">
                                <span className="material-symbols-outlined fill-icon">mosque</span>
                            </div>
                            <div className="cta-text">
                                <h3>Follow-Along Prayer</h3>
                                <p>Start a guided session with real-time cues for postures and recitations.</p>
                            </div>
                        </div>
                        <div className="cta-badge">
                            ENTER SANCTUARY
                            <span className="material-symbols-outlined">arrow_forward</span>
                        </div>
                    </div>
                </button>
            </section>

            {/* 4. Journey Map Visualization */}
            <section className="journey-map-section">
                <div className="map-header">
                    <div>
                        <h3 className="font-headline font-extrabold text-primary mb-2">The Journey Map</h3>
                        <p className="text-on-surface-variant mt-2">The path from preparation to presence.</p>
                    </div>
                    <button className="view-all-btn">
                        <span>View All Chapters</span>
                        <span className="material-symbols-outlined">open_in_full</span>
                    </button>
                </div>
                
                <div className="map-container">
                    {/* SVG Path Background */}
                    <div className="path-svg-wrapper">
                        <svg viewBox="0 0 400 1200" fill="none" preserveAspectRatio="xMidYMin meet">
                            <path 
                                d="M200 0C200 150 50 150 50 300C50 450 350 450 350 600C350 750 200 750 200 900" 
                                stroke="var(--color-primary)" 
                                strokeWidth="4" 
                                strokeDasharray="12 12"
                                opacity="0.1"
                            />
                        </svg>
                    </div>

                    <div className="nodes-wrapper">
                        {phrasesData.sections.map((section, index) => {
                            // Calculate alignment for winding path
                            const alignments = ['center', 'right-shifted', 'center', 'left-shifted'];
                            const alignClass = alignments[index % 4];
                            
                            const isCompleted = index < 2;
                            const isCurrent = index === 2;
                            const isLocked = index > 2;

                            return (
                                <div
                                    key={section.id}
                                    className={`journey-node ${alignClass} ${isLocked ? 'locked' : ''} ${isCurrent ? 'current' : ''}`}
                                    onClick={() => !isLocked && onSelectSection(section)}
                                >
                                    <div className="node-icon-wrapper">
                                        <div className="node-circle">
                                            <span className="material-symbols-outlined fill-icon">
                                                {isLocked ? 'lock' : (iconMap[section.id] || iconMap.default)}
                                            </span>
                                        </div>
                                        {isCurrent && <div className="current-badge">Current</div>}
                                    </div>
                                    
                                    <div className="node-info">
                                        <h4>{section.title}</h4>
                                        {isCompleted && (
                                            <div className="status-mastered">
                                                <span className="material-symbols-outlined fill-icon">check_circle</span>
                                                <span>Mastered</span>
                                            </div>
                                        )}
                                        {isCurrent && <p>8 of 12 Lessons complete</p>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Floating Teacher Mode Button */}
            <button 
                className="floating-teacher-btn"
                onClick={onOpenTeacherMode}
                title="Teacher Settings"
            >
                <span className="material-symbols-outlined">settings_accessibility</span>
            </button>

            <style>{`
                .journey-dashboard {
                    width: 100%;
                    max-width: 1000px;
                    margin: 0 auto;
                }

                /* === Premium CTA Section === */
                .cta-section {
                    margin-bottom: 64px;
                    position: relative;
                }

                .cta-glow-bg {
                    position: absolute;
                    inset: -4px;
                    background: linear-gradient(to right, rgba(140, 174, 150, 0.4), rgba(232, 180, 144, 0.4));
                    border-radius: 2.5rem;
                    filter: blur(8px);
                    opacity: 0;
                    transition: opacity 1s, transition 0.2s;
                }

                .cta-section:hover .cta-glow-bg {
                    opacity: 1;
                    transition: opacity 0.2s;
                }

                .cta-button {
                    position: relative;
                    width: 100%;
                    padding: 4px;
                    background: linear-gradient(135deg, var(--color-primary), var(--color-primary-container), var(--color-secondary));
                    border-radius: 2rem;
                    transition: transform 0.2s;
                    box-shadow: var(--shadow-premium);
                    border: none;
                    cursor: pointer;
                    text-align: left;
                }

                .cta-button:active {
                    transform: scale(0.99);
                }

                .cta-inner {
                    background: var(--color-primary); /* Changed to Sage Green primary */
                    padding: 32px;
                    border-radius: 1.8rem;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: space-between;
                    gap: 24px;
                    color: white;
                    position: relative;
                    overflow: hidden;
                    box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.1); /* Subtle inner shadow for depth */
                }

                @media (min-width: 768px) {
                    .cta-inner {
                        flex-direction: row;
                    }
                }

                .view-all-btn {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    color: var(--color-secondary);
                    font-weight: 800;
                    background: transparent !important;
                    border: none !important;
                    box-shadow: none !important;
                    outline: none;
                    cursor: pointer;
                    padding: 8px 16px;
                    border-radius: 8px;
                    transition: background-color 0.2s;
                }

                .view-all-btn:hover {
                    background: rgba(232, 180, 144, 0.1) !important;
                }

                .view-all-btn:hover span:first-child {
                    text-decoration: none;
                }

                .view-all-btn .material-symbols-outlined {
                    font-size: 1.25rem;
                }

                .cta-content-left {
                    display: flex;
                    align-items: center;
                    gap: 24px;
                    flex: 1;
                    position: relative;
                    z-index: 10;
                }

                .cta-icon {
                    width: 80px;
                    height: 80px;
                    background: var(--color-secondary);
                    border-radius: 20px;
                    display: flex;
                    flex-shrink: 0;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 0 30px rgba(232, 180, 144, 0.3);
                }

                .cta-icon .material-symbols-outlined {
                    font-size: 3rem;
                    color: var(--color-on-surface); /* Dark icon on Terracotta */
                }

                .cta-text h3 {
                    color: white;
                    font-size: 1.875rem;
                    line-height: 1.2;
                    margin-bottom: 4px;
                    font-family: var(--font-headline);
                }

                .cta-text p {
                    color: rgba(255, 255, 255, 0.8);
                    font-weight: 500;
                    font-size: 1rem;
                }

                .cta-badge {
                    background: var(--color-secondary-container);
                    color: var(--color-secondary);
                    padding: 12px 24px;
                    border-radius: 99px;
                    font-weight: 800;
                    text-transform: uppercase;
                    font-size: 0.875rem;
                    letter-spacing: 0.1em;
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    white-space: nowrap;
                    position: relative;
                    z-index: 10;
                    transition: var(--transition-journey);
                }

                .cta-button:hover .cta-badge {
                    background: var(--color-secondary);
                    color: white;
                }

                .cta-badge .material-symbols-outlined {
                    font-size: 1.25rem;
                }

                /* === Journey Map Section === */
                .journey-map-section {
                    position: relative;
                    padding-bottom: 80px;
                }

                .map-header {
                    margin-bottom: 48px;
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-end; /* Align bottom to match text baselines */
                }

                .map-header h3 {
                    font-size: 2.25rem;
                    color: var(--color-primary);
                    margin-bottom: 8px;
                }

                .map-header p {
                    color: var(--color-on-surface-variant);
                    font-size: 1rem;
                    margin: 0;
                }

                .section-header {
                    margin-bottom: 48px;
                    text-align: center;
                }

                .section-header h2 {
                    font-size: 2.5rem;
                }

                .map-container {
                    position: relative;
                    min-height: 800px;
                }

                .path-svg-wrapper {
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    display: flex;
                    justify-content: center;
                    pointer-events: none;
                }

                .nodes-wrapper {
                    position: relative;
                    z-index: 10;
                    display: flex;
                    flex-direction: column;
                    gap: 80px;
                    align-items: center;
                }

                .journey-node {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    cursor: pointer;
                    transition: var(--transition-journey);
                }

                .journey-node:hover:not(.locked) {
                    transform: scale(1.1);
                }

                .journey-node.right-shifted { transform: translateX(100px); }
                .journey-node.left-shifted { transform: translateX(-100px); }

                .node-icon-wrapper {
                    position: relative;
                    margin-bottom: 16px;
                }

                .node-circle {
                    width: 100px;
                    height: 100px;
                    background: var(--color-surface);
                    color: var(--color-primary);
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: var(--shadow-premium);
                    border: 4px solid var(--color-primary);
                    transition: var(--transition-journey);
                }

                .journey-node.locked .node-circle {
                    background: var(--color-surface-container);
                    color: var(--color-on-surface-variant);
                    border-color: var(--color-surface-variant);
                    opacity: 0.6;
                }

                .journey-node:hover:not(.locked) .node-circle {
                    background: var(--color-primary);
                    color: white;
                    transform: scale(1.1) rotate(5deg);
                    box-shadow: var(--shadow-glow);
                }

                .journey-node:nth-child(3) .node-circle {
                    border-color: var(--color-secondary);
                    color: var(--color-secondary);
                    width: 120px;
                    height: 120px;
                    box-shadow: 0 0 30px rgba(232, 180, 144, 0.3);
                }

                .journey-node:nth-child(3):hover .node-circle {
                    background: var(--color-secondary);
                    color: white;
                }

                .node-circle .material-symbols-outlined {
                    font-size: 3rem;
                }

                .current-badge {
                    position: absolute;
                    bottom: -8px;
                    right: -8px;
                    background: var(--color-primary);
                    color: white;
                    padding: 4px 12px;
                    border-radius: 20px;
                    font-size: 10px;
                    font-weight: 800;
                    text-transform: uppercase;
                }

                .node-info h4 {
                    font-size: 1.125rem;
                    margin-bottom: 2px;
                }

                .node-info p {
                    font-size: 0.75rem;
                    font-weight: 700;
                    text-transform: uppercase;
                    color: var(--color-secondary);
                    letter-spacing: 0.5px;
                }

                .status-mastered {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 4px;
                    color: var(--color-secondary);
                    margin-top: 4px;
                }

                .status-mastered span:last-child {
                    font-size: 0.625rem;
                    text-transform: uppercase;
                    font-weight: 900;
                    letter-spacing: 0.1em;
                }

                .status-mastered .material-symbols-outlined {
                    font-size: 0.875rem;
                }

                .floating-teacher-btn {
                    position: fixed;
                    bottom: 100px;
                    right: 40px;
                    width: 64px;
                    height: 64px;
                    background: var(--color-primary);
                    color: white;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 10px 30px rgba(0, 51, 37, 0.3);
                    z-index: 90;
                }

                @media (max-width: 768px) {
                    .journey-node.right-shifted, .journey-node.left-shifted {
                        transform: translateX(0);
                    }
                    .cta-inner {
                        flex-direction: column;
                        text-align: center;
                    }
                    .cta-badge {
                        margin-left: 0;
                    }
                    .floating-teacher-btn {
                        bottom: 100px;
                        right: 20px;
                    }
                }
            `}</style>
        </div>
    );
};

export default SectionSelector;
