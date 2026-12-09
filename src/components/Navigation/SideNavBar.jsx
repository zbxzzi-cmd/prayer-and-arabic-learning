import React from 'react';

const NAV_ITEMS = [
    { id: 'journey',      label: 'Journey',      icon: 'map' },
    { id: 'guides',       label: 'Guides',       icon: 'auto_stories' },
    { id: 'modules',      label: 'Modules',      icon: 'menu_book' },
    { id: 'lab',          label: 'Pronunciation', icon: 'mic_none' },
    { id: 'games',        label: 'Games',         icon: 'extension' },
    { id: 'achievements', label: 'Achievements',  icon: 'military_tech' },
];

const SideNavBar = ({
    activeTab,
    onTabChange,
    layoutOption = 'optionA',
    isLearningView = false,
    isSidebarOpen = false,
    onCloseSidebar
}) => {
    const isMiniRail = isLearningView && layoutOption === 'optionB';
    const isFocusHidden = isLearningView && layoutOption === 'optionA' && !isSidebarOpen;

    let navClass = 'side-nav';
    if (isMiniRail) navClass += ' mini-rail';
    if (isLearningView && layoutOption === 'optionA') {
        navClass += isSidebarOpen ? ' focus-overlay-open' : ' focus-hidden';
    }

    return (
        <>
            {/* Backdrop overlay for Focus Mode drawer */}
            {isLearningView && layoutOption === 'optionA' && isSidebarOpen && (
                <div className="side-nav-backdrop" onClick={onCloseSidebar} />
            )}

            <aside className={navClass}>
                {/* Header */}
                <div className="side-nav-header">
                    {!isMiniRail && (
                        <>
                            <h2 className="side-nav-title">Salat Journey</h2>
                            <p className="side-nav-subtitle">Shia Ithna Ashari Guide</p>
                        </>
                    )}
                    {isMiniRail && (
                        <div className="mini-brand-logo" title="Salat Journey">
                            <span className="material-symbols-outlined">auto_awesome</span>
                        </div>
                    )}
                    {isLearningView && layoutOption === 'optionA' && (
                        <button className="close-drawer-btn" onClick={onCloseSidebar}>
                            <span className="material-symbols-outlined">close</span>
                        </button>
                    )}
                </div>

                {/* Nav Links */}
                <nav className="side-nav-links">
                    {NAV_ITEMS.map((item) => (
                        <button
                            key={item.id}
                            className={`nav-link ${activeTab === item.id ? 'active' : ''}`}
                            onClick={() => {
                                onTabChange(item.id);
                                if (onCloseSidebar) onCloseSidebar();
                            }}
                            title={isMiniRail ? item.label : undefined}
                        >
                            <span className="material-symbols-outlined nav-link-icon">
                                {item.icon}
                            </span>
                            {!isMiniRail && <span>{item.label}</span>}
                        </button>
                    ))}
                </nav>

                {/* Footer */}
                <div className="side-nav-footer">
                    <button
                        className="start-lesson-btn"
                        onClick={() => {
                            onTabChange('journey');
                            if (onCloseSidebar) onCloseSidebar();
                        }}
                        title={isMiniRail ? 'Start Daily Lesson' : undefined}
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>
                            arrow_forward
                        </span>
                        {!isMiniRail && <span>Start Daily Lesson</span>}
                    </button>
                </div>

                <style>{`
                    .side-nav {
                        position: fixed;
                        left: 0;
                        top: 0;
                        bottom: 0;
                        width: var(--sidebar-width);
                        background: var(--color-surface-container-lowest);
                        display: flex;
                        flex-direction: column;
                        padding: 24px;
                        padding-top: calc(var(--header-height) + 24px);
                        z-index: 1000;
                        border-right: 1px solid rgba(191, 201, 197, 0.15);
                        transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1), width 0.3s ease;
                    }

                    /* Focus Mode (Option A) — Drawer overlay */
                    .side-nav.focus-hidden {
                        transform: translateX(-100%);
                    }

                    .side-nav.focus-overlay-open {
                        transform: translateX(0);
                        box-shadow: 0 0 50px rgba(0, 0, 0, 0.25);
                    }

                    .side-nav-backdrop {
                        position: fixed;
                        inset: 0;
                        background: rgba(0, 0, 0, 0.4);
                        backdrop-filter: blur(4px);
                        z-index: 999;
                    }

                    .close-drawer-btn {
                        position: absolute;
                        top: 20px;
                        right: 16px;
                        background: transparent;
                        border: none;
                        color: var(--color-primary);
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        width: 32px;
                        height: 32px;
                        border-radius: 50%;
                    }

                    .close-drawer-btn:hover {
                        background: var(--color-surface-container-low);
                    }

                    /* Option B — Mini Icon Rail (68px wide) */
                    .side-nav.mini-rail {
                        width: 72px;
                        padding: 16px 12px;
                        padding-top: calc(var(--header-height) + 16px);
                        align-items: center;
                    }

                    .mini-brand-logo {
                        width: 40px;
                        height: 40px;
                        border-radius: 12px;
                        background: var(--color-primary);
                        color: var(--color-on-primary);
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        margin-bottom: 24px;
                    }

                    .side-nav.mini-rail .side-nav-header {
                        padding: 0;
                        margin-bottom: 20px;
                    }

                    .side-nav.mini-rail .nav-link {
                        justify-content: center;
                        padding: 12px;
                        border-radius: 12px;
                        width: 44px;
                        height: 44px;
                    }

                    .side-nav.mini-rail .side-nav-footer {
                        padding-top: 16px;
                        width: 100%;
                        display: flex;
                        justify-content: center;
                    }

                    .side-nav.mini-rail .start-lesson-btn {
                        width: 44px;
                        height: 44px;
                        padding: 0;
                        border-radius: 12px;
                        justify-content: center;
                    }

                    .side-nav-header {
                        padding: 0 16px;
                        margin-bottom: 32px;
                    }

                    .side-nav-title {
                        font-family: var(--font-headline);
                        font-size: 1.25rem;
                        font-weight: 900;
                        color: var(--color-primary);
                        margin-bottom: 4px;
                    }

                    .side-nav-subtitle {
                        font-family: var(--font-body);
                        font-size: 0.75rem;
                        font-weight: 500;
                        color: var(--color-on-surface-variant);
                        opacity: 0.7;
                    }

                    .side-nav-links {
                        flex: 1;
                        display: flex;
                        flex-direction: column;
                        gap: 4px;
                    }

                    .nav-link {
                        display: flex;
                        align-items: center;
                        gap: 12px;
                        padding: 12px 16px;
                        border-radius: 12px;
                        border: none;
                        background: transparent;
                        color: var(--color-on-surface);
                        font-family: var(--font-headline);
                        font-size: 1rem;
                        font-weight: 500;
                        line-height: 1.5;
                        text-align: left;
                        width: 100%;
                        cursor: pointer;
                        transition: var(--transition-journey);
                    }

                    .nav-link:hover:not(.active) {
                        background: var(--color-surface-container-low);
                    }

                    .nav-link.active {
                        background: linear-gradient(
                            to right,
                            var(--color-primary),
                            var(--color-primary-container)
                        );
                        color: var(--color-on-primary);
                        font-weight: 700;
                        box-shadow: 0 8px 20px rgba(0, 51, 37, 0.25);
                    }

                    .nav-link.active .nav-link-icon {
                        font-variation-settings: 'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24;
                    }

                    .side-nav-footer {
                        padding-top: 24px;
                        border-top: 1px solid rgba(191, 201, 197, 0.15);
                    }

                    .start-lesson-btn {
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 8px;
                        width: 100%;
                        padding: 14px 16px;
                        background: var(--color-primary-container);
                        color: var(--color-on-primary);
                        border: none;
                        border-radius: 12px;
                        font-family: var(--font-headline);
                        font-size: 0.9rem;
                        font-weight: 700;
                        cursor: pointer;
                        box-shadow: 0 8px 20px rgba(0, 51, 37, 0.20);
                        transition: var(--transition-journey);
                    }

                    .start-lesson-btn:active {
                        transform: scale(0.96);
                    }

                    /* Hidden on mobile — bottom nav takes over */
                    @media (max-width: 768px) {
                        .side-nav {
                            display: none;
                        }
                    }
                `}</style>
            </aside>
        </>
    );
};

export default SideNavBar;
