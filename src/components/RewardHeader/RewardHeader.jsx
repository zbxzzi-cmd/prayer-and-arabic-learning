import React, { useState, useEffect } from 'react';
import { ProgressionManager } from '../../services/ProgressionManager';
import './RewardHeader.css';

const AVATARS = {
    default: '🧕', // Default
    green_hijab: '🧕🏼', // Light skin tone / variation
    blue_hijab: '🧕🏾', // Darker skin tone
    floral_hijab: '👑', // Crown / Special
};

const RewardHeader = () => {
    const [state, setState] = useState(ProgressionManager.getState());
    const [showAvatarMenu, setShowAvatarMenu] = useState(false);

    useEffect(() => {
        // Initial Streak Check
        ProgressionManager.checkStreak();
        setState(ProgressionManager.getState());

        // Listen for updates
        const handleUpdate = () => setState(ProgressionManager.getState());
        window.addEventListener('progress-update', handleUpdate);
        return () => window.removeEventListener('progress-update', handleUpdate);
    }, []);

    const handleAvatarSelect = (key) => {
        ProgressionManager.setAvatar(key);
        setShowAvatarMenu(false);
    };

    return (
        <div className="reward-header">
            <div className="profile-section" onClick={() => setShowAvatarMenu(!showAvatarMenu)}>
                <div className="avatar-circle">
                    {AVATARS[state.currentAvatar] || '🧕'}
                </div>
                <div className="profile-info">
                    <span className="streak-badge">🔥 {state.streak} Day Streak</span>
                </div>
            </div>

            {showAvatarMenu && (
                <div className="avatar-dropdown">
                    <h4>Choose Avatar</h4>
                    <div className="avatar-grid">
                        {Object.keys(AVATARS).map(key => {
                            const isUnlocked = state.unlockedAvatars.includes(key);
                            return (
                                <button
                                    key={key}
                                    className={`avatar-choice ${isUnlocked ? '' : 'locked'} ${state.currentAvatar === key ? 'selected' : ''}`}
                                    onClick={() => isUnlocked && handleAvatarSelect(key)}
                                    title={isUnlocked ? 'Select' : 'Unlock with more Hasanat'}
                                >
                                    {AVATARS[key]}
                                    {!isUnlocked && <span className="lock-icon">🔒</span>}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="hasanat-counter">
                <span className="hasanat-icon">💚</span>
                <div className="hasanat-text">
                    <span className="score">{state.hasanat}</span>
                    <span className="label">Hasanat</span>
                </div>
            </div>
        </div>
    );
};

export default RewardHeader;
