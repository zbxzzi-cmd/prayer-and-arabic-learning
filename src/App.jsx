import { useState, useEffect } from 'react';
import './App.css';
import ProgressService from './services/ProgressService';
import AuthService from './services/AuthService';
import ThemeSwitcher from './components/ThemeSwitcher/ThemeSwitcher';
import TopNavBar from './components/Navigation/TopNavBar';
import SideNavBar from './components/Navigation/SideNavBar';
import BottomNavBar from './components/Navigation/BottomNavBar';
import SectionSelector from './components/SectionSelector/SectionSelector';
import ActivityHub from './components/ActivityHub/ActivityHub';
import LearningView from './components/LearningView/LearningView';
import FlashcardView from './components/FlashcardView/FlashcardView';
import MatchGame from './components/Games/MatchGame';
import VisualMatchGame from './components/Games/VisualMatchGame';
import GuidedRepetition from './components/GuidedRepetition/GuidedRepetition';
import TeacherDashboard from './components/TeacherDashboard/TeacherDashboard';
import GuidesTab from './components/GuidesTab/GuidesTab';
import GamesHub from './components/GamesHub/GamesHub';
import PronunciationLab from './components/PronunciationLab/PronunciationLab';
import ProfileTab from './components/ProfileTab/ProfileTab';
import ToastNotification from './components/ToastNotification/ToastNotification';
import AuthModal from './components/Auth/AuthModal';
import AvatarCustomizerModal from './components/Avatar/AvatarCustomizerModal';
import OnboardingFlow from './components/Auth/OnboardingFlow';
import FollowAlongPrayer from './components/FollowAlongPrayer/FollowAlongPrayer';
import phrasesData from './data/phrases.json';

function App() {
  const [activeTab, setActiveTab] = useState('journey');
  const [currentSection, setCurrentSection] = useState(null);
  const [currentActivity, setCurrentActivity] = useState(null);
  const [isTeacherMode, setIsTeacherMode] = useState(false);
  const [isFollowAlong, setIsFollowAlong] = useState(false);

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

  const renderContent = () => {
    if (isTeacherMode && currentUser?.role === 'superadmin') {
      return <TeacherDashboard onBack={() => setIsTeacherMode(false)} />;
    }

    if (isFollowAlong) {
      return <FollowAlongPrayer onBack={() => setIsFollowAlong(false)} />;
    }

    if (currentSection) {
      if (currentActivity) {
        return (
          <div className="activity-view">
            <div className="activity-top-bar">
              <button className="back-link" onClick={handleBackToHub}>
                <span className="material-symbols-outlined">arrow_back</span>
                Back to {currentSection.title}
              </button>
            </div>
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
            onOpenFollowAlong={() => setIsFollowAlong(true)}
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
            onOpenFollowAlong={() => setIsFollowAlong(true)}
          />
        );
    }
  };

  const renderActivity = () => {
    switch (currentActivity) {
      case 'learn':
        return (
          <LearningView
            section={currentSection}
            layoutOption={layoutOption}
            setLayoutOption={setLayoutOption}
            onComplete={() => handleActivityComplete('learn')}
          />
        );
      case 'flashcards':
        return (
          <FlashcardView
            section={currentSection}
            onComplete={() => handleActivityComplete('flashcard')}
          />
        );
      case 'match_game':
        return (
          <MatchGame
            section={currentSection}
            onComplete={() => handleActivityComplete('match')}
          />
        );
      case 'visual_match':
        return (
          <VisualMatchGame
            section={currentSection}
            onComplete={() => handleActivityComplete('visual')}
          />
        );
      case 'guided_repetition':
        return (
          <GuidedRepetition
            section={currentSection}
            onComplete={() => handleActivityComplete('repetition')}
          />
        );
      default:
        return <div className="placeholder-activity">Activity Coming Soon</div>;
    }
  };

  // Determine if canvas should adjust for learning view focus/mini-rail
  const isLearningView = currentActivity === 'learn';
  let canvasClass = 'main-canvas';
  if (isLearningView) {
    canvasClass += ` canvas-${layoutOption}`;
  }

  return (
    <div className={`app-container layout-${layoutOption} ${isLearningView ? 'is-learning-mode' : ''}`}>
      <SideNavBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        layoutOption={layoutOption}
        isLearningView={isLearningView}
        isSidebarOpen={isSidebarOpen}
        onCloseSidebar={() => setIsSidebarOpen(false)}
      />

      <div className="main-wrapper">
        <TopNavBar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          isLearningView={isLearningView}
          layoutOption={layoutOption}
          onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
          currentUser={currentUser}
        />
        
        <main className={canvasClass}>
          {renderContent()}
        </main>
      </div>

      <BottomNavBar activeTab={activeTab} onTabChange={handleTabChange} />
      
      <ThemeSwitcher />
      <ToastNotification />
      <AuthModal />
      <AvatarCustomizerModal />
      <OnboardingFlow currentUser={currentUser} onCompleteRedirect={handleOnboardingRedirect} />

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

        /* ── Canvas adjustments in Learning View ── */
        .main-canvas.canvas-optionA {
          padding: 24px 40px;
          max-width: 1080px;
          margin: var(--header-height) auto 0 !important;
        }

        .main-canvas.canvas-optionB {
          margin-left: 72px !important;
          padding: 24px 32px;
        }

        @media (max-width: 768px) {
          .main-canvas.canvas-optionA,
          .main-canvas.canvas-optionB {
            margin-left: 0 !important;
            padding: 16px;
            padding-bottom: 110px;
          }
        }
      `}</style>
    </div>
  );
}

export default App;
