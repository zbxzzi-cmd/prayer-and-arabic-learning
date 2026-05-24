import React from 'react';

const BentoStats = () => {
    return (
        <section className="bento-grid">
            {/* Current Module Card */}
            <div className="bento-card current-module">
                <div className="card-bg-blur"></div>
                <div className="card-content-wrapper">
                    <div className="card-text-area">
                        <span className="badge">Ongoing Journey</span>
                        <h2 className="font-headline">Surah Al-Fatiha</h2>
                        <p className="description">Learn the profound meanings and correct pronunciation of the opening chapter of the Holy Quran.</p>
                        
                        <div className="progress-container">
                            <div className="progress-bar-wrapper">
                                <div className="progress-bar" style={{ width: '65%' }}></div>
                            </div>
                            <span className="progress-text">65%</span>
                        </div>
                    </div>
                    
                    <div className="stats-circle-area">
                        <div className="stats-circle">
                            <svg viewBox="0 0 100 100">
                                <circle cx="50" cy="50" r="45" className="circle-bg" />
                                <circle cx="50" cy="50" r="45" className="circle-progress" style={{ strokeDashoffset: 100 }} />
                            </svg>
                            <div className="circle-text">
                                <span className="count">08/12</span>
                                <span className="label">Lessons</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Streak Card */}
            <div className="bento-card streak-card">
                <span className="label-tiny">Daily Devotion</span>
                <div className="fire-icon-wrapper">
                    <span className="material-symbols-outlined fill-icon">local_fire_department</span>
                    <div className="fire-glow"></div>
                </div>
                <div className="streak-info">
                    <h3 className="font-headline">12</h3>
                    <p>Day Streak</p>
                </div>
                <p className="streak-tip">You're in the top 5% of students this week. Keep up the consistency!</p>
            </div>

            <style>{`
                .bento-grid {
                    display: grid;
                    grid-template-columns: repeat(1, 1fr);
                    gap: 24px;
                    margin-bottom: 40px;
                    width: 100%;
                }

                @media (min-width: 1024px) {
                    .bento-grid {
                        grid-template-columns: repeat(12, 1fr);
                    }
                }

                .bento-card {
                    border-radius: var(--radius-2xl);
                    position: relative;
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                }

                .current-module {
                    background: var(--color-surface);
                    padding: 32px;
                    box-shadow: var(--shadow-premium);
                }

                @media (min-width: 1024px) {
                    .current-module {
                        grid-column: span 8;
                    }
                }

                .card-bg-blur {
                    position: absolute;
                    top: -80px;
                    right: -80px;
                    width: 256px;
                    height: 256px;
                    background: rgba(140, 174, 150, 0.15); /* Sage Primary/15 */
                    border-radius: 50%;
                    filter: blur(40px);
                    transition: background-color 0.3s;
                }

                .current-module:hover .card-bg-blur {
                    background: rgba(140, 174, 150, 0.25);
                }

                .card-content-wrapper {
                    position: relative;
                    z-index: 10;
                    display: flex;
                    flex-direction: column;
                    gap: 24px;
                }

                @media (min-width: 768px) {
                    .card-content-wrapper {
                        flex-direction: row;
                        align-items: center;
                        justify-content: space-between;
                    }
                }

                .card-text-area {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    align-items: flex-start;
                    gap: 16px;
                }

                .streak-card {
                    background: var(--color-surface-container);
                    padding: 32px;
                    text-align: center;
                    align-items: center;
                    justify-content: space-between;
                    gap: 16px;
                }

                @media (min-width: 1024px) {
                    .streak-card {
                        grid-column: span 4;
                    }
                }

                .badge {
                    display: inline-block;
                    padding: 4px 16px;
                    background: rgba(232, 180, 144, 0.15); /* Terracotta Secondary/15 */
                    color: var(--color-secondary);
                    border-radius: 99px;
                    font-size: 0.75rem;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 0.1em;
                }

                .current-module h2 {
                    font-size: 2rem;
                    line-height: 1.1;
                    color: var(--color-primary);
                }

                @media (min-width: 768px) {
                    .current-module h2 {
                        font-size: 2.5rem;
                    }
                }

                .description {
                    color: var(--color-on-surface-variant);
                    max-width: 28rem;
                    line-height: 1.6;
                    font-size: 1rem;
                }

                .progress-container {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    width: 100%;
                    padding-top: 8px;
                }

                .progress-bar-wrapper {
                    flex: 1;
                    height: 12px;
                    background: var(--color-surface-variant);
                    border-radius: 99px;
                    overflow: hidden;
                }

                .progress-bar {
                    height: 100%;
                    background: linear-gradient(to right, var(--color-primary), var(--color-primary-container));
                    border-radius: 99px;
                    box-shadow: 0 0 15px rgba(140, 174, 150, 0.4);
                }

                .progress-text {
                    font-weight: 800;
                    color: var(--color-primary);
                }

                .stats-circle-area {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                }

                .stats-circle {
                    position: relative;
                    width: 128px;
                    height: 128px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }

                .stats-circle svg {
                    width: 100%;
                    height: 100%;
                    transform: rotate(-90deg);
                }

                .circle-bg {
                    fill: transparent;
                    stroke: var(--color-surface-variant);
                    stroke-width: 8;
                }

                .circle-progress {
                    fill: transparent;
                    stroke: var(--color-secondary);
                    stroke-width: 8;
                    stroke-dasharray: 283;
                    transition: stroke-dashoffset 1s ease;
                    filter: drop-shadow(0 0 8px rgba(232, 180, 144, 0.4));
                }

                .circle-text {
                    position: absolute;
                    inset: 0;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                }

                .circle-text .count {
                    font-size: 1.5rem;
                    font-weight: 800;
                    color: var(--color-primary);
                    line-height: 1;
                    margin-bottom: 2px;
                }

                .circle-text .label {
                    font-size: 0.625rem;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: -0.05em;
                    color: var(--color-on-surface-variant);
                }

                .label-tiny {
                    font-size: 0.75rem;
                    font-weight: 800;
                    text-transform: uppercase;
                    letter-spacing: 0.2em;
                    color: rgba(140, 128, 112, 0.6); /* on-surface-variant/60 */
                }

                .fire-icon-wrapper {
                    position: relative;
                    display: inline-block;
                }

                .fire-icon-wrapper .material-symbols-outlined {
                    font-size: 6rem;
                    color: var(--color-secondary);
                    filter: drop-shadow(0 20px 25px rgba(232, 180, 144, 0.5));
                    position: relative;
                    z-index: 10;
                }

                .fire-glow {
                    position: absolute;
                    inset: 0;
                    background: rgba(232, 180, 144, 0.15); /* Secondary/15 */
                    filter: blur(24px);
                    border-radius: 50%;
                }

                .streak-info h3 {
                    font-size: 3.5rem;
                    line-height: 1;
                    color: var(--color-primary);
                }

                .streak-info p {
                    color: var(--color-secondary);
                    font-weight: 800;
                }

                .streak-tip {
                    font-size: 0.875rem;
                    color: var(--color-on-surface-variant);
                    line-height: 1.6;
                }
            `}</style>
        </section>
    );
};

export default BentoStats;

