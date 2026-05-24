import React from 'react';

const SideNavBar = ({ activeTab, onTabChange }) => {
    const navItems = [
        { id: 'journey', label: 'Journey', icon: 'map' },
        { id: 'guides', label: 'Guides', icon: 'auto_stories' },
        { id: 'modules', label: 'Modules', icon: 'menu_book' },
        { id: 'lab', label: 'Pronunciation', icon: 'mic_none' },
        { id: 'games', label: 'Games', icon: 'extension' },
        { id: 'achievements', label: 'Awards', icon: 'military_tech' },
    ];

    return (
        <aside className="side-nav">
            <div className="side-nav-header">
                <h2>Salat Journey</h2>
                <p>Shia Ithna Ashari Guide</p>
            </div>

            <nav className="side-nav-links">
                {navItems.map((item) => (
                    <button
                        key={item.id}
                        className={`nav-link ${activeTab === item.id ? 'active' : ''}`}
                        onClick={() => onTabChange(item.id)}
                    >
                        <span className="material-symbols-outlined">{item.icon}</span>
                        <span>{item.label}</span>
                    </button>
                ))}
            </nav>

            <div className="side-nav-footer">
                <button className="start-btn">
                    Start Daily Lesson
                </button>
            </div>

            <style>{`
                .side-nav {
                    position: fixed;
                    left: 0;
                    top: 0;
                    bottom: 0;
                    width: var(--sidebar-width);
                    background: #FFFFFF; /* Pure white to separate from dashboard background */
                    border-right: 1px solid rgba(140, 174, 150, 0.2); /* Sage green tinted border */
                    box-shadow: 4px 0 24px rgba(0, 0, 0, 0.03); /* Subtle shadow for depth */
                    display: flex;
                    flex-direction: column;
                    padding: 32px 24px;
                    z-index: 110;
                    padding-top: 96px; /* Space for top nav */
                }

                .side-nav-header {
                    margin-bottom: 32px;
                    padding-left: 16px;
                }

                .side-nav-header h2 {
                    font-size: 1.25rem;
                    color: var(--color-primary);
                    font-weight: 900;
                    margin-bottom: 4px;
                }

                .side-nav-header p {
                    font-size: 0.75rem;
                    color: var(--color-on-surface-variant);
                    font-weight: 600;
                    opacity: 0.7;
                }

                .side-nav-links {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }

                .nav-link {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 12px 16px;
                    border-radius: 12px;
                    color: var(--color-on-surface);
                    font-weight: 600;
                    font-family: var(--font-headline);
                    font-size: 1rem;
                    transition: all 0.3s ease;
                    width: 100%;
                    text-align: left;
                    background: transparent;
                    border: none;
                    cursor: pointer;
                    line-height: 2;
                }

                .nav-link:hover:not(.active) {
                    background: var(--color-surface-container);
                    color: var(--color-on-surface);
                }

                .nav-link.active {
                    background: linear-gradient(to right, var(--color-primary), var(--color-primary-container));
                    color: white;
                    box-shadow: 0 10px 15px rgba(140, 174, 150, 0.2);
                }

                .nav-link.active .material-symbols-outlined {
                    font-variation-settings: 'FILL' 1;
                }

                .side-nav-footer {
                    padding-top: 24px;
                    border-top: 1px solid rgba(191, 201, 197, 0.15);
                }

                .start-btn {
                    width: 100%;
                    padding: 16px;
                    background: var(--color-primary-container);
                    color: white;
                    border-radius: 12px;
                    font-weight: 800;
                    font-family: var(--font-headline);
                    border: none;
                    cursor: pointer;
                    box-shadow: 0 10px 15px rgba(140, 174, 150, 0.2);
                    transition: transform 0.2s;
                }

                .start-btn:active {
                    transform: scale(0.95);
                }

                @media (max-width: 1024px) {
                    .side-nav {
                        display: none;
                    }
                }

            `}</style>
        </aside>
    );
};

export default SideNavBar;
