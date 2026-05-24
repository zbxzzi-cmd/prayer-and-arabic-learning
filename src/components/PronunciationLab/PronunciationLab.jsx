import React from 'react';
import './PronunciationLab.css';

const PronunciationLab = () => {
    return (
        <div className="pronunciation-lab">
            {/* Header Section */}
            <section className="lab-header">
                <div className="header-title-row">
                    <span className="material-symbols-outlined text-secondary text-4xl">graphic_eq</span>
                    <h1 className="font-headline">Pronunciation Lab</h1>
                </div>
                <p className="subtitle">
                    Perfect your recitation through real-time AI analysis. Listen to the masters and refine your flow with rhythmic precision.
                </p>
            </section>

            {/* Grid Layout */}
            <div className="lab-grid">
                {/* Left Column: Master & Record */}
                <div className="left-column">
                    {/* Master Audio Section */}
                    <div className="master-audio-card card-shadow">
                        <div className="card-header">
                            <h3 className="font-headline"><span className="material-symbols-outlined">verified</span> Master Audio</h3>
                            <button className="update-reference-btn">
                                <span className="material-symbols-outlined">upload</span> UPDATE REFERENCE
                            </button>
                        </div>
                        <div className="master-player-inner">
                            <div className="player-top">
                                <div className="track-info">
                                    <span>SURAH AL-FATIHA</span>
                                    <span>SHEIKH MISHARY RASHID</span>
                                </div>
                                <div className="arabic-text">
                                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                                </div>
                            </div>
                            <div className="progress-track">
                                <div className="progress-fill" style={{ width: '33%' }}></div>
                            </div>
                            <button className="play-btn">
                                <span className="material-symbols-outlined fill-icon">play_arrow</span>
                            </button>
                        </div>
                    </div>

                    {/* Record Yourself Section */}
                    <div className="record-section card-border">
                        <div className="record-header">
                            <h3 className="font-headline">Record Your Recitation</h3>
                            <p>Press the button and recite the verse above clearly.</p>
                        </div>

                        {/* Waveform Mockup */}
                        <div className="waveform-mockup">
                            {[20, 30, 40, 50, 60, 70, 100, 80, 60, 40, 20].map((height, i) => (
                                <div key={i} className="wave-bar" style={{ height: `${height}%`, opacity: height / 100 }}></div>
                            ))}
                        </div>

                        <div className="record-action">
                            <button className="record-btn group">
                                <div className="record-glow"></div>
                                <div className="record-inner">
                                    <span className="material-symbols-outlined fill-icon">mic</span>
                                </div>
                            </button>
                        </div>
                        <div className="record-label">Tap to Record</div>
                    </div>
                </div>

                {/* Right Column: AI Feedback */}
                <div className="right-column">
                    {/* AI Feedback Card */}
                    <div className="ai-feedback-card">
                        <div className="bg-glow"></div>
                        <div className="feedback-header">
                            <div>
                                <h3 className="font-headline">AI Evaluation</h3>
                                <p className="last-attempt-label">Last Attempt</p>
                            </div>
                            <div className="feedback-halo">
                                <svg viewBox="0 0 80 80">
                                    <circle className="halo-bg" cx="40" cy="40" r="34" />
                                    <circle className="halo-progress" cx="40" cy="40" r="34" style={{ strokeDashoffset: 32 }} />
                                </svg>
                                <span className="halo-text">85%</span>
                            </div>
                        </div>

                        <div className="feedback-content">
                            <div className="praise-box">
                                <h4>Praise</h4>
                                <p>Excellent breath control and rhythm. Your 'Madd' duration is nearly perfect.</p>
                            </div>

                            <div className="improvement-section">
                                <h4>Points for Improvement</h4>
                                <div className="improvement-item">
                                    <div className="icon-box">
                                        <span className="material-symbols-outlined">graphic_eq</span>
                                    </div>
                                    <div>
                                        <h5>Makhraj: 'Ra' (ر)</h5>
                                        <p>Ensure the tongue vibrates slightly more against the upper gums for a fuller sound.</p>
                                    </div>
                                </div>
                                <div className="improvement-item">
                                    <div className="icon-box">
                                        <span className="material-symbols-outlined">timer</span>
                                    </div>
                                    <div>
                                        <h5>Tempo Consistency</h5>
                                        <p>The transition between the first and second word was slightly rushed.</p>
                                    </div>
                                </div>
                            </div>

                            <button className="detailed-breakdown-btn">
                                View Detailed Breakdown
                            </button>
                        </div>
                    </div>

                    {/* Learning Insight */}
                    <div className="learning-insight-card">
                        <img 
                            className="insight-bg" 
                            src="https://lh3.googleusercontent.com/aida-public/AB6AXuDdulEZNgU8_9xaFvb5Vi_xQNMtCwUbCvpGAKwqBdgSnB3vjrGdjoyNLYW1TrQmpOAYQLpGCwxLwbIbREr9hJSttn-npRss_tk6C2DegRSBdRE9ll9B5fU9n67xh5aSPQTt2DnCUdJ3Sb9XJ-M3GFndS7yqRc3KDZP83hA95oOcn2ZP1OhlpgAWx70DFcG6r9tNhhXNVyaiDhRvX73KyN1vUlzC0YeV8pdiwwdxbfm9GlphTfL5tQwv3SSpZvEmM0xnDwRGNd9LOg" 
                            alt="Background" 
                        />
                        <div className="insight-content">
                            <span className="quick-tip-badge">Quick Tip</span>
                            <h4 className="font-headline">The Art of Khushu</h4>
                            <p>Pronunciation isn't just about technical accuracy; it's about the presence of the heart. Breathe deeply before you begin.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PronunciationLab;
