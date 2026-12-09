import React, { useState, useEffect } from 'react';
import { ProgressionManager } from '../../services/ProgressionManager';
import ProgressService from '../../services/ProgressService';
import AuthService from '../../services/AuthService';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import Avatar from '../Avatar/Avatar';
import { getDefaultAvatarConfig } from '../../services/AvatarService';
import { PRAYER_LEVELS } from '../Auth/OnboardingFlow';
import phrasesData from '../../data/phrases.json';
import './ProfileTab.css';

const ProfileTab = ({ currentUser }) => {
    const [state, setState] = useState(() => ProgressionManager.getState());
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());

    useEffect(() => {
        const update = () => setState(ProgressionManager.getState());
        const voiceUpdate = (e) => {
            if (e.detail?.voice) setStudentVoice(e.detail.voice);
            else setStudentVoice(VoiceTransformationService.getStudentVoice());
        };
        // Re-read progress when user changes (storage key changes)
        const authUpdate = () => setState(ProgressionManager.getState());

        window.addEventListener('progress-update', update);
        window.addEventListener('reciter-voice-change', voiceUpdate);
        window.addEventListener('auth-state-change', authUpdate);
        return () => {
            window.removeEventListener('progress-update', update);
            window.removeEventListener('reciter-voice-change', voiceUpdate);
            window.removeEventListener('auth-state-change', authUpdate);
        };
    }, []);

    const allSectionIds = phrasesData.sections.map(s => s.id);
    const overall = ProgressService.getOverallProgress(allSectionIds);

    const handleVoiceChange = (voice) => {
        VoiceTransformationService.setStudentVoice(voice);
        setStudentVoice(voice);
    };

    const handleLogout = () => {
        AuthService.logout();
        window.dispatchEvent(new CustomEvent('toast-notification', {
            detail: { message: 'You have been signed out. See you soon! 🌙', type: 'info' }
        }));
    };

    const openAuthModal = (view = 'login') => {
        window.dispatchEvent(new CustomEvent('open-auth-modal', { detail: { initialView: view } }));
    };

    const openAvatarCustomizer = () => {
        window.dispatchEvent(new CustomEvent('open-avatar-customizer'));
    };

    // ── NOT LOGGED IN ────────────────────────────────────────────────
    if (!currentUser) {
        return (
            <div className="profile-tab">
                <header className="profile-hero">
                    <div className="profile-avatar-large">
                        <span className="material-symbols-outlined" style={{ fontSize: '3rem', color: 'var(--color-primary)' }}>
                            account_circle
                        </span>
                    </div>
                    <h1 className="font-headline">Welcome, Learner</h1>
                    <p className="profile-subtitle">Sign in to save your progress, customize your avatar, and unlock personalized recitation.</p>
                </header>

                <div className="profile-signin-prompt">
                    <button className="profile-signin-btn" onClick={() => openAuthModal('login')}>
                        <span className="material-symbols-outlined">login</span>
                        Sign In
                    </button>
                    <button className="profile-create-btn" onClick={() => openAuthModal('signup')}>
                        <span className="material-symbols-outlined">person_add</span>
                        Create Account
                    </button>
                </div>

                {/* Still show stats even when not logged in */}
                <div className="profile-stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon-wrap hasanat-icon">
                            <span className="material-symbols-outlined fill-icon">eco</span>
                        </div>
                        <div className="stat-val">{state.hasanat}</div>
                        <div className="stat-label">Total Hasanat</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon-wrap streak-icon">
                            <span className="material-symbols-outlined fill-icon">local_fire_department</span>
                        </div>
                        <div className="stat-val">{state.streak || 0}</div>
                        <div className="stat-label">Day Streak</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon-wrap progress-icon">
                            <span className="material-symbols-outlined fill-icon">task_alt</span>
                        </div>
                        <div className="stat-val">{overall.completedSections} / {overall.totalSections}</div>
                        <div className="stat-label">Sections Mastered</div>
                    </div>
                </div>
            </div>
        );
    }

    // ── LOGGED IN ────────────────────────────────────────────────────
    const avatarConfig = currentUser.avatarConfig || getDefaultAvatarConfig(currentUser.gender);
    const genderLabel = currentUser.gender === 'female' ? '🧕 Sister' : '🧔 Brother';

    return (
        <div className="profile-tab">
            {/* Hero with live Avatar */}
            <header className="profile-hero">
                <div className="profile-avatar-large profile-avatar-svg">
                    <Avatar config={avatarConfig} size={80} />
                </div>
                <h1 className="font-headline">{currentUser.name}</h1>
                <p className="profile-subtitle">{genderLabel} &bull; {currentUser.email}</p>
                {currentUser.isVerified || currentUser.verified ? (
                    <span className="verified-badge">
                        <span className="material-symbols-outlined fill-icon">verified</span>
                        Verified
                    </span>
                ) : (
                    <button className="unverified-badge" onClick={() => openAuthModal('verify')}>
                        <span className="material-symbols-outlined">warning</span>
                        Email Not Verified — Tap to Verify
                    </button>
                )}
            </header>

            {/* Stats Row */}
            <div className="profile-stats-grid">
                <div className="stat-card">
                    <div className="stat-icon-wrap hasanat-icon">
                        <span className="material-symbols-outlined fill-icon">eco</span>
                    </div>
                    <div className="stat-val">{state.hasanat}</div>
                    <div className="stat-label">Total Hasanat</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon-wrap streak-icon">
                        <span className="material-symbols-outlined fill-icon">local_fire_department</span>
                    </div>
                    <div className="stat-val">{state.streak || 0}</div>
                    <div className="stat-label">Day Streak</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon-wrap progress-icon">
                        <span className="material-symbols-outlined fill-icon">task_alt</span>
                    </div>
                    <div className="stat-val">{overall.completedSections} / {overall.totalSections}</div>
                    <div className="stat-label">Sections Mastered</div>
                </div>
            </div>

            {/* Avatar Customization Card */}
            <div className="profile-section-card">
                <h3 className="section-title">Your Avatar</h3>
                <p className="section-desc">Personalize your look — choose skin tone, eye color, {currentUser.gender === 'female' ? 'hijab style & color' : 'hair, beard style'}, and glasses.</p>
                <div className="avatar-customize-row">
                    <div className="avatar-preview-block">
                        <Avatar config={avatarConfig} size={72} />
                    </div>
                    <button className="customize-avatar-btn" onClick={openAvatarCustomizer}>
                        <span className="material-symbols-outlined">palette</span>
                        Customize Avatar
                    </button>
                </div>
            </div>

            {/* Learning Level & Goal Card */}
            <div className="profile-section-card">
                <h3 className="section-title">Learning Level & Focus</h3>
                {(() => {
                    const userLevel = PRAYER_LEVELS.find(l => l.id === currentUser.level);
                    return (
                        <div className="level-summary-row">
                            <div className="level-summary-info">
                                <span className="level-summary-icon">{userLevel?.icon || '🕌'}</span>
                                <div>
                                    <strong>{userLevel?.title || 'Personalize Your Starting Point'}</strong>
                                    <p className="section-desc" style={{ margin: '4px 0 0 0' }}>
                                        {currentUser.learningGoal
                                            ? `Focus: ${currentUser.learningGoal}`
                                            : 'Take a quick 2-step check to jump straight to what you need most.'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="account-action-btn"
                                onClick={() => window.dispatchEvent(new CustomEvent('open-onboarding-flow'))}
                            >
                                <span className="material-symbols-outlined">tune</span>
                                Adjust My Level
                            </button>
                        </div>
                    );
                })()}
            </div>

            {/* Recitation Voice Preference Card */}
            <div className="profile-section-card">
                <h3 className="section-title">Preferred Recitation Voice</h3>
                <p className="section-desc">
                    Choose whether you learn with a Brother's or Sister's voice. The teacher's exact Tajweed and pronunciation are preserved identically.
                </p>

                <div className="voice-pref-row">
                    <button
                        type="button"
                        className={`voice-btn ${studentVoice === VOICE_TYPES.BROTHER ? 'active' : ''}`}
                        onClick={() => handleVoiceChange(VOICE_TYPES.BROTHER)}
                    >
                        <span className="voice-emoji">🧔</span>
                        <span>Brother's Voice (Male)</span>
                    </button>
                    <button
                        type="button"
                        className={`voice-btn ${studentVoice === VOICE_TYPES.SISTER ? 'active' : ''}`}
                        onClick={() => handleVoiceChange(VOICE_TYPES.SISTER)}
                    >
                        <span className="voice-emoji">🧕</span>
                        <span>Sister's Voice (Female)</span>
                    </button>
                </div>
            </div>

            {/* Account Actions */}
            <div className="profile-section-card profile-account-card">
                <h3 className="section-title">Account</h3>
                <div className="account-actions-row">
                    <button className="account-action-btn" onClick={() => openAuthModal('forgot')}>
                        <span className="material-symbols-outlined">lock_reset</span>
                        Change Password
                    </button>
                    <button className="account-action-btn logout-btn" onClick={handleLogout}>
                        <span className="material-symbols-outlined">logout</span>
                        Sign Out
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ProfileTab;
