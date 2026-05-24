import React from 'react';

const TopNavBar = () => {
    return (
        <header className="top-nav">
            <div className="nav-brand">Salat Journey</div>
            
            <div className="nav-actions">
                <button className="nav-btn">
                    <span className="material-symbols-outlined">notifications</span>
                </button>
                <button className="nav-btn profile-btn">
                    <span className="material-symbols-outlined fill-icon">account_circle</span>
                </button>
            </div>

            <style>{`
                .top-nav {
                    position: fixed;
                    top: 0;
                    right: 0;
                    left: var(--sidebar-width);
                    height: var(--header-height);
                    background: var(--glass-bg);
                    backdrop-filter: blur(10px);
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 0 40px;
                    z-index: 100;
                    border-bottom: 1px solid var(--color-surface-variant);
                    transition: var(--transition-journey);
                }

                .nav-brand {
                    font-size: 1.5rem;
                    font-weight: 800;
                    color: var(--color-primary);
                    font-family: var(--font-headline);
                }

                .nav-actions {
                    display: flex;
                    gap: 16px;
                }

                .nav-btn {
                    padding: 8px;
                    border-radius: 50%;
                    color: var(--color-primary);
                    transition: var(--transition-journey);
                }

                .nav-btn:hover {
                    background: var(--color-surface-container);
                    transform: scale(1.05);
                }

                .profile-btn {
                    color: var(--color-secondary);
                }

                @media (max-width: 1024px) {
                    .top-nav {
                        left: 0;
                        padding: 0 24px;
                    }
                }
            `}</style>
        </header>
    );
};

export default TopNavBar;
