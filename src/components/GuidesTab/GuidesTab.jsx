import React, { useState } from 'react';
import guidesData from '../../data/guides.json';
import './GuidesTab.css';

const GuidesTab = () => {
    const [activeGuideId, setActiveGuideId] = useState(guidesData.guides[0]?.id || 'wudu');
    const [expandedStep, setExpandedStep] = useState(1);

    const activeGuide = guidesData.guides.find(g => g.id === activeGuideId) || guidesData.guides[0];

    return (
        <div className="guides-tab">
            <header className="guides-hero">
                <span className="guides-eyebrow">Practical Reference & Fiqh</span>
                <h1 className="font-headline">Guides & Knowledge</h1>
                <p className="guides-subtitle">
                    Step-by-step instructions for ritual purification (Wudu), prayer postures, and authentic supplications.
                </p>

                {/* Guide Selector Pills */}
                <div className="guide-pills">
                    {guidesData.guides.map(guide => (
                        <button
                            key={guide.id}
                            className={`guide-pill-btn ${activeGuideId === guide.id ? 'active' : ''}`}
                            onClick={() => {
                                setActiveGuideId(guide.id);
                                setExpandedStep(1);
                            }}
                        >
                            <span className="pill-arabic">{guide.titleAr}</span>
                            <span className="pill-title">{guide.title}</span>
                        </button>
                    ))}
                </div>
            </header>

            {/* Active Guide Content */}
            <div className="active-guide-card">
                <div className="guide-meta-header">
                    <div>
                        <h2>{activeGuide.title}</h2>
                        <p>{activeGuide.description}</p>
                    </div>
                    <span className="guide-steps-count">{activeGuide.steps.length} Steps</span>
                </div>

                <div className="steps-accordion">
                    {activeGuide.steps.map(stepItem => {
                        const isExpanded = expandedStep === stepItem.step;

                        return (
                            <div
                                key={stepItem.step}
                                className={`step-card ${isExpanded ? 'step-expanded' : ''}`}
                                onClick={() => setExpandedStep(isExpanded ? null : stepItem.step)}
                            >
                                <div className="step-card-header">
                                    <div className="step-number-badge">
                                        <span>{stepItem.step}</span>
                                    </div>
                                    <div className="step-title-area">
                                        <h4>{stepItem.title}</h4>
                                        <span className="step-arabic-preview">{stepItem.arabic}</span>
                                    </div>
                                    <span className="material-symbols-outlined expand-icon">
                                        {isExpanded ? 'expand_less' : 'expand_more'}
                                    </span>
                                </div>

                                {isExpanded && (
                                    <div className="step-card-body">
                                        <div className="step-arabic-full arabic-script">
                                            {stepItem.arabic}
                                        </div>
                                        <div className="step-transliteration font-headline">
                                            {stepItem.transliteration}
                                        </div>
                                        <div className="step-translation">
                                            "{stepItem.translation}"
                                        </div>
                                        <div className="step-instruction-box">
                                            <span className="material-symbols-outlined instruction-icon">info</span>
                                            <p>{stepItem.instruction}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default GuidesTab;
