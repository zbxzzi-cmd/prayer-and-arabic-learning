import React, { useState, useEffect } from 'react';
import Avatar from '../Avatar/Avatar';
import ThemeSwitcher from '../ThemeSwitcher/ThemeSwitcher';
import '../AccessibilityToggle/AccessibilityToggle.css';

const TopNavBar = ({
    activeTab,
    onTabChange,
    isLearningView = false,
    layoutOption = 'optionA',
    onToggleSidebar,
    currentUser
}) => {
    const [isA11y, setIsA11y] = useState(() => localStorage.getItem('accessibilityMode') === 'true');

    useEffect(() => {
        document.documentElement.classList.toggle('accessible-mode', isA11y);
        localStorage.setItem('accessibilityMode', String(isA11y));
    }, [isA11y]);

    const desktopLinks = [
        { id: 'journey',      label: 'Journey' },
        { id: 'guides',       label: 'Guides' },
        { id: 'modules',      label: 'Modules' },
    ];

    const isMiniRail = isLearningView && layoutOption === 'optionB';

    return (
        <header className={`top-nav ${isMiniRail ? 'top-nav-mini-rail' : ''}`}>
            <div className="nav-left">
                {isLearningView && layoutOption === 'optionA' && (
                    <button
                        className="menu-toggle-btn"
                        onClick={onToggleSidebar}
                        title="Toggle Navigation Menu"
                    >
                        <span className="material-symbols-outlined">menu</span>
                        <span className="menu-toggle-label">Menu</span>
                    </button>
                )}
                <div className="nav-brand">Salat Journey</div>
            </div>

            {/* Desktop centre links */}
            <nav className="nav-desktop-links">
                {desktopLinks.map((link) => (
                    <button
                        key={link.id}
                        className={`nav-desktop-link ${activeTab === link.id ? 'active' : ''}`}
                        onClick={() => onTabChange?.(link.id)}
                    >
                        {link.label}
                    </button>
                ))}
            </nav>

            <div className="nav-actions">
                <button
                    className={`nav-icon-btn nav-a11y-btn ${isA11y ? 'nav-a11y-btn--on' : ''}`}
                    onClick={() => setIsA11y(v => !v)}
                    aria-pressed={isA11y}
                    aria-label="Toggle large-text accessibility mode"
                    title={isA11y ? 'Accessibility mode on — click to turn off' : 'Turn on large-text mode'}
                >
                    <span className="nav-a11y-label">Aa</span>
                </button>
                <ThemeSwitcher inHeader />
                <button className="nav-icon-btn" aria-label="Notifications">
                    <span className="material-symbols-outlined">notifications</span>
                </button>

                {/* Account button: shows Avatar when logged in, opens auth modal otherwise */}
                {currentUser ? (
                    <button
                        className="nav-icon-btn nav-avatar-btn"
                        onClick={() => onTabChange?.('profile')}
                        aria-label={`Profile — ${currentUser.name}`}
                        title={currentUser.name}
                    >
                        <Avatar config={currentUser.avatarConfig} size={32} />
                    </button>
                ) : (
                    <button
                        className="nav-icon-btn"
                        aria-label="Sign In"
                        onClick={() => window.dispatchEvent(new CustomEvent('open-auth-modal', { detail: { initialView: 'login' } }))}
                    >
                        <span className="material-symbols-outlined fill-icon">account_circle</span>
                    </button>
                )}
            </div>

            <style>{`
                .top-nav {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: var(--header-height);
                    background: var(--glass-bg);
                    backdrop-filter: var(--glass-blur);
                    -webkit-backdrop-filter: var(--glass-blur);
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 0 40px;
                    z-index: 200;
                    box-shadow: var(--shadow-nav);
                    transition: padding-left 0.3s ease;
                }

                .top-nav-mini-rail {
                    padding-left: 92px;
                }

                .nav-left {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                }

                .menu-toggle-btn {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    padding: 8px 14px;
                    border-radius: 12px;
                    border: 1px solid var(--color-outline-variant);
                    background: var(--color-surface-container-lowest);
                    color: var(--color-primary);
                    font-family: var(--font-headline);
                    font-weight: 700;
                    font-size: 0.875rem;
                    cursor: pointer;
                    transition: var(--transition-journey);
                }

                .menu-toggle-btn:hover {
                    background: var(--color-surface-container);
                    border-color: var(--color-primary);
                }

                .nav-brand {
                    font-family: var(--font-headline);
                    font-size: 1.5rem;
                    font-weight: 800;
                    color: var(--color-primary);
                    flex-shrink: 0;
                    white-space: nowrap;
                }

                /* Desktop nav links — hidden on mobile */
                .nav-desktop-links {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }

                .nav-desktop-link {
                    font-family: var(--font-headline);
                    font-size: 0.875rem;
                    font-weight: 600;
                    letter-spacing: 0.02em;
                    padding: 6px 14px;
                    border-radius: 10px;
                    border: none;
                    background: transparent;
                    color: rgba(27, 28, 26, 0.55);
                    cursor: pointer;
                    transition: var(--transition-journey);
                }

                .nav-desktop-link:hover {
                    background: var(--color-surface-container-low);
                    color: var(--color-on-surface);
                }

                .nav-desktop-link.active {
                    color: var(--color-primary);
                    font-weight: 700;
                    background: transparent;
                }

                .nav-actions {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    flex-shrink: 0;
                }

                .nav-icon-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 40px;
                    height: 40px;
                    border-radius: 50%;
                    border: none;
                    background: transparent;
                    color: var(--color-primary);
                    cursor: pointer;
                    transition: var(--transition-journey);
                }

                .nav-icon-btn:hover {
                    background: var(--color-surface-container-low);
                }

                .nav-icon-btn:active {
                    transform: scale(0.92);
                }

                /* Avatar button — round clip for inline SVG avatar */
                .nav-avatar-btn {
                    padding: 2px;
                    border: 2px solid var(--color-primary);
                    border-radius: 50%;
                    overflow: hidden;
                }

                .nav-avatar-btn:hover {
                    border-color: var(--color-on-surface);
                    background: var(--color-surface-container-low);
                }

                /* Accessibility Aa toggle */
                .nav-a11y-btn { font-family: var(--font-headline); font-weight: 800; font-size: 1rem; letter-spacing: -0.02em; }
                .nav-a11y-btn--on { background: var(--color-primary) !important; color: var(--color-on-primary) !important; }
                .nav-a11y-btn--on:hover { background: var(--color-primary) !important; filter: brightness(1.08); }
                .nav-a11y-label { pointer-events: none; line-height: 1; }

                /* Mobile: hide desktop links, tighten spacing so everything fits on 1 line at 390px */
                @media (max-width: 768px) {
                    .top-nav {
                        padding: 0 12px;
                        gap: 8px;
                    }
                    .nav-left {
                        gap: 8px;
                        min-width: 0;
                    }
                    .menu-toggle-btn {
                        padding: 6px 8px;
                        border-radius: 10px;
                    }
                    .nav-brand {
                        font-size: 1.15rem;
                        letter-spacing: -0.02em;
                    }
                    .nav-actions {
                        gap: 2px;
                    }
                    .nav-icon-btn,
                    .ts-fab--header {
                        width: 36px;
                        height: 36px;
                    }
                    .nav-a11y-btn {
                        font-size: 0.9rem;
                    }
                    .nav-desktop-links {
                        display: none;
                    }
                    .menu-toggle-btn {
                        display: none;
                    }
                    .menu-toggle-label {
                        display: none;
                    }
                }
                @media (max-width: 380px) {
                    .nav-brand {
                        font-size: 1.02rem;
                    }
                    .nav-icon-btn,
                    .ts-fab--header {
                        width: 32px;
                        height: 32px;
                    }
                }
            `}</style>
        </header>
    );
};

export default TopNavBar;
