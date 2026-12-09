import React, { useState, useEffect } from 'react';
import AuthService from '../../services/AuthService';
import Avatar from '../Avatar/Avatar';
import { getDefaultAvatarConfig } from '../../services/AvatarService';
import './OnboardingFlow.css';

export const PRAYER_LEVELS = [
  {
    id: 'complete_beginner',
    icon: '💧',
    title: 'Complete Beginner',
    subtitle: 'New to Wudu & Salat',
    description: "I'm starting fresh and want to learn how to make Wudu (purification) and the basics of prayer.",
    targetTab: 'guides',
    targetSectionId: null,
    targetActivity: null,
    recommendedGoal: 'Learn Wudu & Prayer Foundations',
    toastMessage: "Let's start with Wudu & the foundational guides! 💧"
  },
  {
    id: 'knows_wudu',
    icon: '🕌',
    title: 'Know Wudu, Ready to Pray',
    subtitle: 'Knows purification, learning Salat',
    description: "I know how to do Wudu, and now I'm ready to learn the prayer step-by-step from the beginning.",
    targetTab: 'journey',
    targetSectionId: 'takbir',
    targetActivity: 'learn',
    recommendedGoal: 'Step-by-Step Prayer Mastery',
    toastMessage: 'Starting at Step 1: Takbiratul Ihram! 🕌'
  },
  {
    id: 'knows_movements',
    icon: '🤲',
    title: 'Know Movements, Need Phrases',
    subtitle: 'Postures familiar, memorizing recitations',
    description: 'I know the physical postures and movements of prayer, but I need to memorize the Arabic phrases.',
    targetTab: 'journey',
    targetSectionId: 'takbir',
    targetActivity: 'guided_repetition',
    recommendedGoal: 'Memorize Arabic Phrases',
    toastMessage: 'Jumping into Guided Repetition to memorize the phrases! 🤲'
  },
  {
    id: 'pronunciation_review',
    icon: '🎙️',
    title: 'Polish Pronunciation & Tajweed',
    subtitle: 'Knows words, refining recitation',
    description: 'I know how to pray, and I want to review my Arabic pronunciation, Makharij, and Tajweed rules.',
    targetTab: 'lab',
    targetSectionId: null,
    targetActivity: null,
    recommendedGoal: 'Perfect Tajweed & Pronunciation',
    toastMessage: 'Welcome to the Pronunciation Lab! 🎙️'
  },
  {
    id: 'knows_words_needs_meaning',
    icon: '📖',
    title: 'Know Words, Want Meanings',
    subtitle: 'Memorized Arabic, learning translation',
    description: 'I have the Arabic words memorized, but I want to understand what I am saying in English.',
    targetTab: 'games',
    targetSectionId: null,
    targetActivity: null,
    recommendedGoal: 'Understand Word Meanings',
    toastMessage: 'Explore Meaning Match games & Flashcards to connect with every word! 📖'
  },
  {
    id: 'spiritual_depth',
    icon: '✨',
    title: 'Deepen Spiritual Connection',
    subtitle: 'Full prayer known, seeking Khushu',
    description: 'I know how to pray and the translations, and I want to deepen my spiritual presence and reflection.',
    targetTab: 'journey',
    targetSectionId: 'fatiha',
    targetActivity: 'learn',
    recommendedGoal: 'Spiritual Presence (Khushu)',
    toastMessage: 'Explore the spiritual reflections of Surah Al-Fatiha! ✨'
  }
];

const LEARNING_GOALS = [
  'Learn Wudu & Prayer Foundations',
  'Step-by-Step Prayer Mastery',
  'Memorize Arabic Phrases',
  'Perfect Tajweed & Pronunciation',
  'Understand Word Meanings',
  'Spiritual Presence (Khushu)'
];

const OnboardingFlow = ({ currentUser, onCompleteRedirect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState(1); // 1 = level select, 2 = goal confirm
  const [selectedLevelId, setSelectedLevelId] = useState(
    currentUser?.level || 'knows_wudu'
  );
  const [selectedGoal, setSelectedGoal] = useState(
    currentUser?.learningGoal || 'Step-by-Step Prayer Mastery'
  );
  const [isSaving, setIsSaving] = useState(false);

  // Auto-open for newly signed-in/registered users who haven't completed onboarding
  useEffect(() => {
    if (currentUser && !currentUser.onboardingCompleted) {
      setSelectedLevelId(currentUser.level || 'knows_wudu');
      setSelectedGoal(currentUser.learningGoal || 'Step-by-Step Prayer Mastery');
      setStep(1);
      setIsOpen(true);
    }
  }, [currentUser?.id, currentUser?.onboardingCompleted]);

  // Allow manual trigger from ProfileTab ("Adjust My Level")
  useEffect(() => {
    const handler = () => {
      if (currentUser) {
        setSelectedLevelId(currentUser.level || 'knows_wudu');
        setSelectedGoal(currentUser.learningGoal || 'Step-by-Step Prayer Mastery');
      }
      setStep(1);
      setIsOpen(true);
    };
    window.addEventListener('open-onboarding-flow', handler);
    return () => window.removeEventListener('open-onboarding-flow', handler);
  }, [currentUser]);

  const selectedLevel =
    PRAYER_LEVELS.find(l => l.id === selectedLevelId) || PRAYER_LEVELS[1];

  const handleSelectLevel = (lvl) => {
    setSelectedLevelId(lvl.id);
    setSelectedGoal(lvl.recommendedGoal);
  };

  const handleSkip = async () => {
    setIsSaving(true);
    try {
      if (currentUser) {
        await AuthService.updateProfile({
          level: currentUser.level || 'knows_wudu',
          learningGoal: currentUser.learningGoal || 'Step-by-Step Prayer Mastery',
          onboardingCompleted: true
        });
      }
      setIsOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinish = async () => {
    setIsSaving(true);
    try {
      if (currentUser) {
        await AuthService.updateProfile({
          level: selectedLevel.id,
          learningGoal: selectedGoal,
          onboardingCompleted: true
        });
      }
      setIsOpen(false);
      if (onCompleteRedirect) {
        onCompleteRedirect(selectedLevel);
      }
      window.dispatchEvent(
        new CustomEvent('toast-notification', {
          detail: { message: selectedLevel.toastMessage, type: 'success' }
        })
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const avatarConfig =
    currentUser?.avatarConfig || getDefaultAvatarConfig(currentUser?.gender || 'male');

  return (
    <div className="onboarding-backdrop">
      <div className="onboarding-card" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="onboarding-header">
          <div className="onboarding-user-chip">
            <Avatar config={avatarConfig} size={40} />
            <div>
              <span className="onboarding-greeting">
                As-salamu alaykum{currentUser?.name ? `, ${currentUser.name}` : ''}
              </span>
              <span className="onboarding-step-badge">Step {step} of 2</span>
            </div>
          </div>
          <button
            type="button"
            className="onboarding-skip-btn"
            onClick={handleSkip}
            disabled={isSaving}
          >
            Skip for now
          </button>
        </div>

        {/* Step 1: Prayer Level Selection */}
        {step === 1 && (
          <div className="onboarding-body">
            <h2 className="onboarding-title">Where are you in your Salat journey?</h2>
            <p className="onboarding-subtitle">
              Tell us what you already know so we can start you at the right place. You can change this anytime in your Profile.
            </p>

            <div className="onboarding-levels-grid">
              {PRAYER_LEVELS.map(lvl => {
                const isSelected = lvl.id === selectedLevelId;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    className={`onboarding-level-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelectLevel(lvl)}
                  >
                    <div className="level-card-top">
                      <span className="level-icon">{lvl.icon}</span>
                      {isSelected && (
                        <span className="material-symbols-outlined level-check fill-icon">
                          check_circle
                        </span>
                      )}
                    </div>
                    <h3>{lvl.title}</h3>
                    <span className="level-tag">{lvl.subtitle}</span>
                    <p>{lvl.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="onboarding-footer">
              <button
                type="button"
                className="onboarding-primary-btn"
                onClick={() => setStep(2)}
              >
                Continue
                <span className="material-symbols-outlined">arrow_forward</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Confirm Goal & Personalized Starting Point */}
        {step === 2 && (
          <div className="onboarding-body">
            <h2 className="onboarding-title">What's your main focus right now?</h2>
            <p className="onboarding-subtitle">
              We've pre-selected a goal based on your level, or choose another focus below.
            </p>

            <div className="onboarding-goals-list">
              {LEARNING_GOALS.map(goal => (
                <button
                  key={goal}
                  type="button"
                  className={`onboarding-goal-pill ${selectedGoal === goal ? 'selected' : ''}`}
                  onClick={() => setSelectedGoal(goal)}
                >
                  <span className="material-symbols-outlined">
                    {selectedGoal === goal ? 'radio_button_checked' : 'radio_button_unchecked'}
                  </span>
                  <span>{goal}</span>
                </button>
              ))}
            </div>

            <div className="onboarding-recommendation-box">
              <div className="rec-icon">{selectedLevel.icon}</div>
              <div>
                <strong>Your Recommended Starting Point</strong>
                <p>
                  {selectedLevel.title} &mdash; we'll take you straight to{' '}
                  <span className="rec-highlight">
                    {selectedLevel.targetTab === 'guides'
                      ? 'Guides & Wudu'
                      : selectedLevel.targetTab === 'lab'
                      ? 'Pronunciation Lab'
                      : selectedLevel.targetTab === 'games'
                      ? 'Games & Meanings Hub'
                      : selectedLevel.targetActivity === 'guided_repetition'
                      ? 'Takbir Guided Repetition'
                      : selectedLevel.targetSectionId === 'fatiha'
                      ? 'Surah Al-Fatiha Reflections'
                      : 'Step 1: Takbiratul Ihram'}
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="onboarding-footer between">
              <button
                type="button"
                className="onboarding-back-btn"
                onClick={() => setStep(1)}
                disabled={isSaving}
              >
                <span className="material-symbols-outlined">arrow_back</span>
                Back
              </button>
              <button
                type="button"
                className="onboarding-primary-btn"
                onClick={handleFinish}
                disabled={isSaving}
              >
                {isSaving ? 'Saving...' : 'Start My Journey'}
                <span className="material-symbols-outlined">rocket_launch</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OnboardingFlow;
