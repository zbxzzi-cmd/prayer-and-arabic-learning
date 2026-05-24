import React, { useState, useEffect } from 'react';
import AudioPlayer from '../AudioPlayer/AudioPlayer';
import Recorder from '../Recorder/Recorder';
import { AudioManager } from '../../services/AudioManager';
import './LearningView.css';

// --- SUB-COMPONENT: Comprehensive Feedback Card ---
const FeedbackCard = ({ feedback, phraseId, onNext, onRetry }) => {
    const [explanationUrl, setExplanationUrl] = useState(null);

    useEffect(() => {
        const loadExpl = async () => {
            const blob = await AudioManager.getExplanation(phraseId);
            if (blob) {
                setExplanationUrl(URL.createObjectURL(blob));
            }
        };
        if (feedback.score < 100) loadExpl();
        return () => { if (explanationUrl) URL.revokeObjectURL(explanationUrl); };
    }, [feedback, phraseId]);

    return (
        <div className={`feedback-card-premium ${feedback.passed ? 'success' : 'retry'}`}>
            <div className="feedback-header-premium">
                <div className="score-halo">
                    <svg viewBox="0 0 80 80">
                        <circle className="halo-bg" cx="40" cy="40" r="34" />
                        <circle className="halo-progress" cx="40" cy="40" r="34" style={{ strokeDashoffset: 213.6 - (213.6 * (feedback.score / 100)) }} />
                    </svg>
                    <span className="halo-text">{feedback.score}%</span>
                </div>
                <div className="feedback-summary">
                    <h4>{feedback.passed ? "Masha'Allah!" : "Practice Needed"}</h4>
                    <p>{feedback.passed ? "You mastered this verse." : "Let's work on the details."}</p>
                </div>
            </div>

            <div className="feedback-details-premium">
                {feedback.details.map((item, idx) => (
                    <div key={idx} className="improvement-item">
                        <div className="icon-box">
                            <span className="material-symbols-outlined">
                                {item.type.toLowerCase().includes('rule') ? 'menu_book' : 'graphic_eq'}
                            </span>
                        </div>
                        <div>
                            <h5>{item.type}</h5>
                            <p>{item.message}</p>
                            {item.advice && <p className="advice-text">{item.advice}</p>}
                        </div>
                    </div>
                ))}
            </div>

            <div className="feedback-actions-premium">
                {feedback.passed && onNext && (
                    <button className="btn-primary" onClick={onNext}>Next Verse ➔</button>
                )}
                {!feedback.passed && onRetry && (
                    <button className="btn-secondary" onClick={onRetry}>Try Again</button>
                )}
            </div>
        </div>
    );
};

const LearningView = ({ section }) => {
    const [unlockedIndex, setUnlockedIndex] = useState(0);
    const [listenCounts, setListenCounts] = useState({});
    const [latestFeedback, setLatestFeedback] = useState(null);
    const [showMeaning, setShowMeaning] = useState(false);

    useEffect(() => {
        setLatestFeedback(null);
        setShowMeaning(false);
    }, [unlockedIndex]);

    const currentPhrase = section.phrases[unlockedIndex];
    const progressPercent = Math.round(((unlockedIndex) / section.phrases.length) * 100);

    const handleAudioEnd = (id) => {
        setListenCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    };

    const handleRecordingAnalysis = (feedbackResult) => {
        setLatestFeedback(feedbackResult);
        if (!feedbackResult.passed) {
            setTimeout(() => setListenCounts(prev => ({ ...prev, [currentPhrase.id]: 0 })), 500);
        }
    };

    const handleNext = () => {
        if (unlockedIndex < section.phrases.length - 1) {
            setUnlockedIndex(unlockedIndex + 1);
        } else {
            alert("Section Completed!");
        }
    };

    const getListenCount = (id) => listenCounts[id] || 0;
    const canRecord = (id) => getListenCount(id) >= 3;

    return (
        <div className="learning-module-layout">
            <div className="module-container">
                {/* Header Section */}
                <div className="module-header">
                    <span className="module-badge">Learning Module 0{unlockedIndex + 1}</span>
                    <h1 className="font-headline">{section.title}</h1>
                    <p className="module-description">
                        The Takbiratul Ihram marks the formal beginning of Salat. It is the moment we leave the world behind and enter the presence of the Divine.
                    </p>
                </div>

                {/* Learning Bento Grid & Carousel */}
                <div className="module-grid">
                    {/* Progress Sidebar */}
                    <div className="sidebar-column">
                        <div className="progress-sidebar-card">
                            <h4 className="font-headline">Module Progress</h4>
                            <div className="progress-halo-large">
                                <svg viewBox="0 0 128 128">
                                    <circle className="halo-bg" cx="64" cy="64" r="58" />
                                    <circle 
                                        className="halo-progress" 
                                        cx="64" cy="64" r="58" 
                                        style={{ strokeDashoffset: 364.4 - (364.4 * (progressPercent / 100)) }} 
                                    />
                                </svg>
                                <span className="halo-text font-headline">{progressPercent}%</span>
                            </div>
                            <p className="step-indicator">Step {unlockedIndex + 1} of {section.phrases.length}</p>
                        </div>
                        
                        <div className="did-you-know-card">
                            <span className="material-symbols-outlined">lightbulb</span>
                            <h4 className="font-headline">Did you know?</h4>
                            <p>Takbiratul Ihram is a 'Rukn' (pillar) of Salat. Intentionally omitting it renders the prayer void.</p>
                        </div>
                    </div>

                    {/* Main Carousel Section */}
                    <div className="main-carousel-column">
                        <div className="carousel-card">
                            {/* Navigation Arrows */}
                            <div className="carousel-nav left">
                                <button onClick={() => setUnlockedIndex(Math.max(0, unlockedIndex - 1))} disabled={unlockedIndex === 0}>
                                    <span className="material-symbols-outlined">chevron_left</span>
                                </button>
                            </div>
                            <div className="carousel-nav right">
                                <button onClick={handleNext} disabled={unlockedIndex === section.phrases.length - 1}>
                                    <span className="material-symbols-outlined">chevron_right</span>
                                </button>
                            </div>

                            <div className="carousel-content">
                                {/* Visual Area */}
                                <div className="visual-area">
                                    <img 
                                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuC9pcIoW40DZ6s0p9Xb0gyBA16NFCHljvFcvptrd1QRNslQ4Oi2a_83iB4FdE3J04JtD58tZcJ-lBuAqksFeu0L-x-ZOGmbyQZkw4bm2mLfg-mF2xE4Vs5VsV7StAaxqU4CBEo8F41O5J18QhwKbeJ5bBWGlSp4ViaT-YQVGDQmItK3Kh1qjN4nKpwkV8ziTjvyLbgaziIiohzmOBMWFnec2n_aLdliI4b-gd7gKaj4o6EW2cpEyDakYMIetgZAQ8NQjfz6uG1bCg" 
                                        alt="Prayer posture" 
                                    />
                                </div>

                                {/* Text Area */}
                                <div className="text-area">
                                    <div className="phrase-text-block">
                                        <h3 className="step-label">Step {unlockedIndex + 1}: {section.title}</h3>
                                        <div className="arabic-text-display arabic-script">
                                            {currentPhrase.arabic}
                                        </div>
                                        <p className="transliteration-display font-headline">{currentPhrase.transliteration}</p>
                                        <div className="divider-line"></div>
                                        <p className="translation-display">"{currentPhrase.translation}"</p>
                                    </div>

                                    <div className="action-buttons-row">
                                        <div className="listen-control-group">
                                            <p className="control-label">Listen ({getListenCount(currentPhrase.id)}/3)</p>
                                            <AudioPlayer
                                                src={currentPhrase.audio}
                                                phraseId={currentPhrase.id}
                                                onEnded={() => handleAudioEnd(currentPhrase.id)}
                                            />
                                        </div>
                                        
                                        <div className="record-control-group">
                                            <p className="control-label">Record</p>
                                            {canRecord(currentPhrase.id) ? (
                                                <Recorder
                                                    phrase={currentPhrase}
                                                    onAnalysisComplete={handleRecordingAnalysis}
                                                />
                                            ) : (
                                                <div className="locked-badge">🔒 Listen {3 - getListenCount(currentPhrase.id)} more times</div>
                                            )}
                                        </div>
                                    </div>

                                    <button className="deep-meaning-btn" onClick={() => setShowMeaning(!showMeaning)}>
                                        <span className="material-symbols-outlined">info</span>
                                        {showMeaning ? "Hide Meaning" : "Deep Meaning"}
                                    </button>

                                    {showMeaning && (
                                        <div className="deep-meaning-expansion">
                                            <p>"By saying this, you acknowledge that nothing in your life—no worry, no person, no desire—is greater than the One you stand before."</p>
                                        </div>
                                    )}

                                    {latestFeedback && (
                                        <div className="feedback-integration-area">
                                            <FeedbackCard
                                                feedback={latestFeedback}
                                                phraseId={currentPhrase.id}
                                                onNext={handleNext}
                                                onRetry={() => setLatestFeedback(null)}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Dot Indicators */}
                            <div className="dot-indicators">
                                {section.phrases.map((_, i) => (
                                    <div key={i} className={`dot ${i === unlockedIndex ? 'active' : ''}`}></div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Action */}
                <div className="module-footer">
                    <button className="save-btn">Save for later</button>
                    <button className="complete-btn" onClick={handleNext}>
                        Complete & Next Step
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LearningView;
