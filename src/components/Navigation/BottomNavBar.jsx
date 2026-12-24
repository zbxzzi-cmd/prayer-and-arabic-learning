import React from 'react';

const NAV_ITEMS = [
    { id: 'journey',  label: 'Home',    icon: 'dashboard' },
    { id: 'guides',   label: 'Library', icon: 'menu_book' },
    { id: 'lab',      label: 'Learn',   icon: 'play_circle' },
    { id: 'games',    label: 'Play',    icon: 'sports_esports' },
    { id: 'profile',  label: 'Profile', icon: 'person' },
];

const BottomNavBar = ({ activeTab, onTabChange }) => {
    return (
        <nav className="bottom-nav">
            {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                    <button
                        key={item.id}
                        className={`bottom-nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => onTabChange(item.id)}
                        aria-label={item.label}
                    >
                        <div className="bottom-nav-icon-wrap">
                            <span
                                className="material-symbols-outlined"
                                style={isActive ? {
                                    fontVariationSettings: "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24"
                                } : {}}
                            >
                                {item.icon}
                            </span>
                        </div>
                        <span className="bottom-nav-label">{item.label}</span>
                    </button>
                );
            })}

            <style>{`
                .bottom-nav {
                    /* Mobile only — hidden on desktop */
                    display: none;
                    position: fixed;
                    bottom: 0;
                    left: 0;
                    right: 0;
                    justify-content: space-around;
                    align-items: center;
                    padding: 10px 12px calc(12px + env(safe-area-inset-bottom, 0px));
                    background: var(--glass-bg);
                    backdrop-filter: var(--glass-blur);
                    -webkit-backdrop-filter: var(--glass-blur);
                    border-radius: 2.5rem 2.5rem 0 0;
                    box-shadow: var(--shadow-nav-up);
                    z-index: 200;
                    /* No top border — Noor Essence "No-Line Rule" */
                }

                .bottom-nav-item {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 4px;
                    flex: 1;
                    background: transparent;
                    border: none;
                    cursor: pointer;
                    color: rgba(27, 28, 26, 0.40);
                    transition: var(--transition-journey);
                    padding: 0;
                }

                .bottom-nav-item:active {
                    transform: scale(0.90);
                }

                .bottom-nav-icon-wrap {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 8px 20px;
                    border-radius: 16px;
                    transition: var(--transition-journey);
                }

                .bottom-nav-item.active {
                    color: var(--color-primary);
                }

                .bottom-nav-item.active .bottom-nav-icon-wrap {
                    background: var(--color-surface-container-low);
                }

                .bottom-nav-label {
                    font-family: var(--font-headline);
                    font-size: 10px;
                    font-weight: 600;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                }

                @media (max-width: 768px) {
                    .bottom-nav {
                        display: flex;
                    }
                }
            `}</style>
        </nav>
    );
};

export default BottomNavBar;
