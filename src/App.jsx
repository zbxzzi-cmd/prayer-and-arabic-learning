import { useState, useEffect } from 'react';
import './App.css';
import ProgressService from './services/ProgressService';
import AuthService from './services/AuthService';
import TopNavBar from './components/Navigation/TopNavBar';
import SideNavBar from './components/Navigation/SideNavBar';
import BottomNavBar from './components/Navigation/BottomNavBar';
import SectionSelector from './components/SectionSelector/SectionSelector';
import ActivityHub from './components/ActivityHub/ActivityHub';
import LearningView from './components/LearningView/LearningView';
import FlashcardView from './components/FlashcardView/FlashcardView';
import GuidedRepetition from './components/GuidedRepetition/GuidedRepetition';
import TeacherDashboard from './components/TeacherDashboard/TeacherDashboard';
import GuidesTab from './components/GuidesTab/GuidesTab';
import GamesHub from './components/GamesHub/GamesHub';
import PronunciationLab from './components/PronunciationLab/PronunciationLab';
import ProfileTab from './components/ProfileTab/ProfileTab';
import ThemeSwitcher from './components/ThemeSwitcher/ThemeSwitcher';
import ToastNotification from './components/ToastNotification/ToastNotification';
import AuthModal from './components/Auth/AuthModal';
import AvatarCustomizerModal from './components/Avatar/AvatarCustomizerModal';
import OnboardingFlow from './components/Auth/OnboardingFlow';
import FollowAlongPrayer from './components/FollowAlongPrayer/FollowAlongPrayer';
import PrayerPickerSheet, { DAILY_PRAYERS } from './components/FollowAlongPrayer/PrayerPickerSheet';
import phrasesData from './data/phrases.json';

function App() {
  const [activeTab, setActiveTab] = useState('journey');
  const [currentSection, setCurrentSection] = useState(null);
  const [currentActivity, setCurrentActivity] = useState(null);
  const [isTeacherMode, setIsTeacherMode] = useState(false);
  const [isFollowAlong, setIsFollowAlong] = useState(false);
  const [isHomePrayerPickerOpen, setIsHomePrayerPickerOpen] = useState(false);
  const [followAlongInitialPrayer, setFollowAlongInitialPrayer] = useState(DAILY_PRAYERS[0]);

  // ── Auth state ─────────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(() => AuthService.getCurrentUser());

  // Listen for auth-state-change events (fired by AuthService on login/logout/register/verify)
  useEffect(() => {
    const handleAuthChange = (e) => {
      setCurrentUser(e.detail?.user || null);
    };
    window.addEventListener('auth-state-change', handleAuthChange);

    // On mount, try to refresh user from backend (validate stored token)
    AuthService.refreshUser().catch(() => {
      // Token invalid or no connection — clear stale user
      setCurrentUser(null);
    });

    return () => window.removeEventListener('auth-state-change', handleAuthChange);
  }, []);
  
  // Layout mode for Pronunciation / Learning Module: 'optionA' (Focus), 'optionB' (Mini Rail), or 'classic'
  const [layoutOption, setLayoutOption] = useState('optionA');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleSelectSection = (section) => {
    setCurrentSection(section);
    setCurrentActivity(null);
    setIsTeacherMode(false);
  };

  const handleBackToDashboard = () => {
    setCurrentSection(null);
    setCurrentActivity(null);
    setIsTeacherMode(false);
  };

  const handleSelectActivity = (activityId) => {
    setCurrentActivity(activityId);
  };

  const handleBackToHub = () => {
    setCurrentActivity(null);
  };

  const handleActivityComplete = (activityType) => {
    if (currentSection) {
      ProgressService.markActivityComplete(currentSection.id, activityType);
    }
  };

  const handleOpenTeacherMode = () => {
    if (currentUser?.role !== 'superadmin') return;
    setIsTeacherMode(true);
    setCurrentSection(null);
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setCurrentSection(null);
    setCurrentActivity(null);
    setIsTeacherMode(false);
    setIsFollowAlong(false);
    setIsSidebarOpen(false);
  };

  const handleOnboardingRedirect = (levelObj) => {
    if (!levelObj) return;
    setIsTeacherMode(false);
    setIsSidebarOpen(false);
    setActiveTab(levelObj.targetTab || 'journey');

    if (levelObj.targetSectionId) {
      const targetSec = phrasesData.sections.find(s => s.id === levelObj.targetSectionId) || null;
      setCurrentSection(targetSec);
      setCurrentActivity(targetSec ? (levelObj.targetActivity || null) : null);
    } else {
      setCurrentSection(null);
      setCurrentActivity(null);
    }
  };

  const isLearningView = currentActivity === 'pronunciation';
  const isFocusActivity = Boolean((currentSection && currentActivity) || isFollowAlong);

  const renderContent = () => {
    if (isTeacherMode && currentUser?.role === 'superadmin') {
      return <TeacherDashboard onBack={() => setIsTeacherMode(false)} />;
    }

    if (isFollowAlong) {
      return (
        <FollowAlongPrayer
          initialPrayer={followAlongInitialPrayer}
          onBack={() => setIsFollowAlong(false)}
        />
      );
    }

    if (currentSection) {
      if (currentActivity) {
        return (
          <div className={`activity-view ${isLearningView ? 'activity-view--focus' : ''}`}>
            {!isLearningView && (
              <div className="activity-top-bar">
                <button className="back-link" onClick={handleBackToHub}>
                  <span className="material-symbols-outlined">arrow_back</span>
                  Back to {currentSection.title}
                </button>
                <ThemeSwitcher inHeader />
              </div>
            )}
            {renderActivity()}
          </div>
        );
      }
      return (
        <ActivityHub
          section={currentSection}
          onBack={handleBackToDashboard}
          onSelectActivity={handleSelectActivity}
        />
      );
    }

    // Tab-based views
    switch (activeTab) {
      case 'journey':
        return (
          <SectionSelector
            onSelectSection={handleSelectSection}
            onOpenTeacherMode={handleOpenTeacherMode}
            onOpenFollowAlong={() => setIsHomePrayerPickerOpen(true)}
          />
        );
      case 'guides':
        return <GuidesTab />;
      case 'lab':
      case 'modules':
        return <PronunciationLab />;
      case 'games':
        return <GamesHub />;
      case 'profile':
      case 'achievements':
        return <ProfileTab currentUser={currentUser} />;
      default:
        return (
          <SectionSelector
            onSelectSection={handleSelectSection}
            onOpenTeacherMode={handleOpenTeacherMode}
            onOpenFollowAlong={() => setIsHomePrayerPickerOpen(true)}
          />
        );
    }
  };

  const renderActivity = () => {
    switch (currentActivity) {
      case 'pronunciation':
        return (
          <LearningView
            section={currentSection}
            layoutOption={layoutOption}
            setLayoutOption={setLayoutOption}
            onBack={handleBackToHub}
            onOpenTeacherMode={currentUser?.role === 'superadmin' ? handleOpenTeacherMode : undefined}
            onComplete={() => handleActivityComplete('pronunciation')}
          />
        );
      case 'meanings':
        return (
          <FlashcardView
            section={currentSection}
            onComplete={() => handleActivityComplete('meanings')}
            onBack={handleBackToHub}
          />
        );
      case 'guided_memorization':
        return (
          <GuidedRepetition
            section={currentSection}
            onComplete={() => handleActivityComplete('guided_memorization')}
          />
        );
      default:
        return <div className="placeholder-activity">Activity Coming Soon</div>;
    }
  };

  // Determine if canvas should adjust for learning view focus mode
  let canvasClass = 'main-canvas';
  if (isLearningView) {
    canvasClass += ` canvas-focus canvas-${layoutOption}`;
  }

  return (
    <div className={`app-container layout-${layoutOption} ${isLearningView ? 'is-learning-mode' : ''} ${isFocusActivity && !isLearningView ? 'is-activity-focus' : ''} ${isFollowAlong ? 'is-follow-along-mode' : ''}`}>
      {!isFocusActivity && (
        <SideNavBar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          layoutOption={layoutOption}
          isLearningView={isLearningView}
          isSidebarOpen={isSidebarOpen}
          onCloseSidebar={() => setIsSidebarOpen(false)}
        />
      )}

      <div className="main-wrapper">
        {!isFocusActivity && (
          <TopNavBar
            activeTab={activeTab}
            onTabChange={handleTabChange}
            isLearningView={isLearningView}
            layoutOption={layoutOption}
            onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
            currentUser={currentUser}
          />
        )}
        
        <main className={canvasClass}>
          {renderContent()}
        </main>
      </div>

      {!isFocusActivity && (
        <BottomNavBar activeTab={activeTab} onTabChange={handleTabChange} />
      )}
      
      <ToastNotification />
      <AuthModal />
      <AvatarCustomizerModal />
      <OnboardingFlow currentUser={currentUser} onCompleteRedirect={handleOnboardingRedirect} />
      <PrayerPickerSheet
        isOpen={isHomePrayerPickerOpen}
        selectedPrayerId={null}
        onSelectPrayer={(prayer) => {
          setFollowAlongInitialPrayer(prayer);
          setIsHomePrayerPickerOpen(false);
          setIsFollowAlong(true);
        }}
        onClose={() => setIsHomePrayerPickerOpen(false)}
      />

      <style>{`
        .main-wrapper {
          flex: 1;
          display: flex;
          flex-direction: column;
        }

        .activity-top-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
          flex-wrap: wrap;
          gap: 16px;
        }

        .tab-placeholder {
          text-align: center;
          padding: 80px 20px;
        }

        .tab-placeholder h1 {
          font-size: 3rem;
          margin-bottom: 16px;
        }

        .coming-soon-card {
          margin-top: 40px;
          padding: 60px;
          background: var(--color-surface-container-low);
          border-radius: 24px;
          font-family: var(--font-headline);
          font-weight: 700;
          color: var(--color-primary);
        }

        .back-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--color-primary);
          font-family: var(--font-headline);
          font-weight: 700;
          background: none;
          border: none;
          cursor: pointer;
          transition: var(--transition-journey);
        }

        .back-link:hover {
          transform: translateX(-5px);
        }

        /* ── Canvas adjustments in Learning View (True Focus Mode) ── */
        .app-container.is-learning-mode {
          padding-bottom: 0;
          background:
            radial-gradient(ellipse 85% 42% at 50% 28%, color-mix(in srgb, var(--color-primary) 9%, transparent) 0%, transparent 72%),
            linear-gradient(180deg, color-mix(in srgb, var(--color-primary) 5%, var(--color-background)) 0%, var(--color-background) 55%, color-mix(in srgb, var(--color-surface-container-low) 75%, var(--color-background)) 100%);
        }

        .main-canvas.canvas-focus {
          margin: 0 auto !important;
          padding: 0 24px 48px;
          max-width: 760px;
          width: 100%;
        }

        .app-container.is-activity-focus {
          padding-bottom: 0;
        }

        .app-container.is-activity-focus .main-canvas {
          margin-top: 0 !important;
          margin-left: 0 !important;
          padding: 16px 16px calc(24px + env(safe-area-inset-bottom, 0px));
        }

        .app-container.is-activity-focus .activity-top-bar {
          margin-bottom: 12px;
        }

        .app-container.is-follow-along-mode .main-canvas {
          margin: 0 !important;
          padding: 0 !important;
          max-width: 100% !important;
        }

        @media (max-width: 768px) {
          .main-canvas.canvas-focus {
            margin: 0 !important;
            padding: 0 20px calc(24px + env(safe-area-inset-bottom, 0px));
            max-width: 100%;
          }
        }
      `}</style>
    </div>
  );
}

export default App;
