# Prayer & Arabic Learning App

## Project Overview
A React + Vite web application for learning Islamic prayer (Salat) and Arabic pronunciation. Target users are English-speaking Muslims learning to correctly recite prayer phrases with proper Tajweed.

## Tech Stack
- **Framework**: React 18 + Vite
- **Styling**: CSS Modules per component, no UI library (all custom)
- **State**: Local `useState` in App.jsx — no global state manager
- **Persistence**: `localStorage` via `ProgressionManager.js`; teacher audio stored server-side via `/api/` endpoints (Express backend assumed at proxy)
- **Audio**: Web Audio API (no external library) — recording via `MediaRecorder`, DSP analysis in `AudioAnalysisService.js`
- **Fonts**: Manrope/Outfit (headline), Inter (body), Noto Sans Arabic / Amiri (Arabic script)
- **Icons**: Google Material Symbols Outlined

## Design System
- **Colors**: Sage Green `#8CAE96` (primary), Terracotta `#E8B490` (secondary), Soft Beige `#FDFBF7` (background), Dark Brown `#4A4036` (on-surface)
- **CSS variables** defined in `src/index.css` under `:root`
- **Layout**: SideNavBar (desktop ≥1024px), BottomNavBar (mobile), TopNavBar always visible
- **Responsive**: `@media (max-width: 1024px)` is the main breakpoint

## Project Structure
```
src/
  App.jsx                          # Root router — manages activeTab, currentSection, currentActivity, isTeacherMode
  data/phrases.json                # All prayer sections and phrases with Tajweed metadata
  index.css                        # Global CSS variables and base styles
  services/
    AudioAnalysisService.js        # Client-side DSP: compares user recording to reference (duration, envelope, ZCR)
    AudioManager.js                # API calls to Express backend for saving/getting teacher recordings
    ProgressionManager.js          # localStorage: Hasanat points, streaks, avatars
  components/
    Navigation/                    # TopNavBar, SideNavBar, BottomNavBar
    SectionSelector/               # Journey dashboard: Journey Map, CTA, BentoStats, RewardHeader
    ActivityHub/                   # Activity picker per section (5 activities)
    LearningView/                  # Main learn flow: listen 3x → record → DSP feedback
    FlashcardView/                 # Flashcard quiz
    Games/MatchGame                # Arabic→English word matching game
    Games/VisualMatchGame          # Image→verse matching game
    GuidedRepetition/              # 1-2-1+2 memorization method
    TeacherDashboard/              # Teacher records reference audio, manages recordings
    AudioPlayer/                   # Plays audio src with ended callback
    Recorder/                      # MediaRecorder wrapper, calls AudioAnalysisService
    RewardHeader/                  # Shows Hasanat + streak in header
    Dashboard/BentoStats           # Stats grid on journey dashboard
    PronunciationLab/              # Planned feature (Coming Soon)
    AccessibilityToggle/           # Accessibility features toggle
```

## Data Model (phrases.json)
Each `section` has: `id`, `title`, `description`, `phrases[]`
Each `phrase` has: `id`, `arabic`, `transliteration`, `translation`, `audio` (path), optional `image`, `segments[]`, `feedback_guide` (key_points, common_errors, tajweed_rules, definitions, youtube_links)

## Key Behaviors
- **Learn flow**: User must listen to a phrase 3 times before recording is unlocked
- **Pass threshold**: Score ≥ 95% to pass (set in `AudioAnalysisService.js:generateDeepFeedback`)
- **DSP scoring**: 30% duration + 40% envelope rhythm + 30% spectral ZCR
- **Teacher mode**: Accessible via floating button on journey dashboard; teacher records reference `.wav` files saved server-side as `rec_{phraseId}.wav`
- **Progression**: Journey map nodes are locked/current/completed (currently hardcoded: index < 2 = completed, index === 2 = current)
- **Hasanat unlocks**: Avatar at 100 pts, floral avatar at 300 pts

## Sections in phrases.json
- `takbir` — Takbiratul Ihram ("Allahu Akbar")
- `fatiha` — Surah Al-Fatiha (7 verses)
- `ikhlas` — Surah Al-Ikhlas
- `ruku` — Ruku dhikr
- `sujood` — Sujood dhikr

## Running the App
```bash
npm run dev    # Vite dev server (frontend)
# Backend (Express) must also run for audio save/load features
```
