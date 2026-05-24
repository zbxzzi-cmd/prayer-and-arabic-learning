import { useState } from 'react';
import './App.css';
import AccessibilityToggle from './components/AccessibilityToggle/AccessibilityToggle';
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

function App() {
  const [activeTab, setActiveTab] = useState('journey');
  const [currentSection, setCurrentSection] = useState(null);
  const [currentActivity, setCurrentActivity] = useState(null);
  const [isTeacherMode, setIsTeacherMode] = useState(false);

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

  const handleOpenTeacherMode = () => {
    setIsTeacherMode(true);
    setCurrentSection(null);
  };

  const renderContent = () => {
    if (isTeacherMode) {
      return <TeacherDashboard onBack={() => setIsTeacherMode(false)} />;
    }

    if (currentSection) {
      if (currentActivity) {
        return (
          <div className="activity-view">
            <button className="back-link" onClick={handleBackToHub}>
              <span className="material-symbols-outlined">arrow_back</span>
              Back to {currentSection.title}
            </button>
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
          />
        );
      case 'lab':
        return (
          <div className="tab-placeholder">
            <h1>Pronunciation Lab</h1>
            <p>Perfect your recitation with AI feedback.</p>
            <div className="coming-soon-card">Lab Modules Coming Soon</div>
          </div>
        );
      default:
        return (
          <div className="tab-placeholder">
            <h1>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h1>
            <p>Explore our {activeTab} content.</p>
            <div className="coming-soon-card">Section Under Development</div>
          </div>
        );
    }
  };

  const renderActivity = () => {
    switch (currentActivity) {
      case 'learn':
        return <LearningView section={currentSection} />;
      case 'flashcards':
        return <FlashcardView section={currentSection} />;
      case 'match_game':
        return <MatchGame section={currentSection} />;
      case 'visual_match':
        return <VisualMatchGame section={currentSection} />;
      case 'guided_repetition':
        return <GuidedRepetition section={currentSection} />;
      default:
        return <div className="placeholder-activity">Activity Coming Soon</div>;
    }
  };

  return (
    <div className="app-container">
      <SideNavBar activeTab={activeTab} onTabChange={setActiveTab} />
      
      <div className="main-wrapper">
        <TopNavBar />
        
        <main className="main-canvas">
          {renderContent()}
        </main>
      </div>

      <BottomNavBar activeTab={activeTab} onTabChange={setActiveTab} />
      
      <AccessibilityToggle />

      <style>{`
        .main-wrapper {
          flex: 1;
          display: flex;
          flex-direction: column;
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
          background: var(--color-surface-container);
          border-radius: 24px;
          font-weight: 700;
          color: var(--color-primary);
          border: 2px dashed var(--color-outline);
        }

        .back-link {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--color-primary);
          font-weight: 700;
          margin-bottom: 32px;
          transition: var(--transition-journey);
        }

        .back-link:hover {
          transform: translateX(-5px);
        }

        @media (max-width: 1024px) {
          .main-canvas {
            padding-bottom: 100px;
          }
        }
      `}</style>
    </div>
  );
}

export default App;
