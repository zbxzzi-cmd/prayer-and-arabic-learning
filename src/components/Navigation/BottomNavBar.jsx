import React from 'react';

const BottomNavBar = ({ activeTab, onTabChange }) => {
    const navItems = [
        { id: 'journey', label: 'Home', icon: 'dashboard' },
        { id: 'guides', label: 'Library', icon: 'menu_book' },
        { id: 'lab', label: 'Learn', icon: 'play_circle' },
        { id: 'games', label: 'Play', icon: 'sports_esports' },
        { id: 'profile', label: 'Profile', icon: 'person' },
    ];

    return (
        <nav className="bottom-nav">
            {navItems.map((item) => (
                <button
                    key={item.id}
                    className={`bottom-nav-item ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => onTabChange(item.id)}
                >
                    <div className="icon-wrapper">
                        <span className="material-symbols-outlined">{item.icon}</span>
                    </div>
                    <span className="label">{item.label}</span>
                </button>
            ))}

            <style>{`
                .bottom-nav {
                    position: fixed;
                    bottom: 0;
                    left: 0;
                    right: 0;
                    height: 80px;
                    background: var(--glass-bg);
                    backdrop-filter: blur(20px);
                    display: flex;
                    justify-content: space-around;
                    align-items: center;
                    padding: 0 16px 20px;
                    z-index: 1000;
                    border-top: 1px solid var(--color-surface-variant);
                    display: none;
                }

                .bottom-nav-item {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 4px;
                    color: var(--color-on-surface-variant);
                    transition: var(--transition-journey);
                    flex: 1;
                }

                .icon-wrapper {
                    padding: 8px 20px;
                    border-radius: 16px;
                    transition: var(--transition-journey);
                }

                .bottom-nav-item.active .icon-wrapper {
                    background: var(--color-surface-container);
                    color: var(--color-primary);
                }

                .bottom-nav-item.active .material-symbols-outlined {
                    font-variation-settings: 'FILL' 1;
                }

                .label {
                    font-size: 10px;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }

                @media (max-width: 1024px) {
                    .bottom-nav {
                        display: flex;
                    }
                }
            `}</style>
        </nav>
    );
};

export default BottomNavBar;
