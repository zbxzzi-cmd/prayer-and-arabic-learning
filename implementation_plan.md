# Implementation Plan — Salat Journey App (Logic-First)

Complete all core application logic before UI polish. Based on a full audit of every file in the codebase.

## User Review Required

> [!IMPORTANT]
> This plan focuses exclusively on **logic and functionality**. No UI/styling changes are included. Once all phases are approved and implemented, we'll do a separate UI polish pass.

> [!WARNING]
> **Empty Data:** Three sections in `phrases.json` (Surah Al-Ikhlas, Rukoo, Sujood) have empty `phrases: []` arrays. These must be populated before any activity can work for those sections.

## Open Questions

> [!IMPORTANT]
> 1. **Audio files**: We need an efficient, free way to record audio inside the web app (teacher audio feature). The browser’s native MediaRecorder API provides client‑side recording with no server cost. We will keep the raw user recording for pronunciation analysis and, optionally, allow a later voice‑conversion step (male↔female) using a client‑side WebAssembly voice‑changer or a free TTS service. For now we defer the voice‑swap implementation and record the original voice.
> 
> 2. **Visual images**: Add a lightweight image‑upload component (HTML `<input type="file">`) so teachers can attach pictures to phrases. As a quick fallback, generate placeholder PNGs (e.g., via placeholder.com) when no image is provided.
> 
> 3. **Follow‑Along Prayer mode**: (unchanged) – keep as‑is for now.
> 
> 4. **Profile page**: Defer implementation until after Phase 3; placeholder entry will remain.

---

## Proposed Changes

### Phase 1 — Data Foundation ✅ COMPLETE

Fix the data layer so every feature has content to work with.

#### [MODIFY] [phrases.json](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/data/phrases.json)
- ✅ Populated empty `phrases` arrays for Surah Al-Ikhlas (4 verses), Rukoo (3 phrases), and Sujood (3 phrases)
- ✅ Each phrase has: `id`, `arabic`, `transliteration`, `translation`, `audio` path, `feedback_guide` with key_points, common_errors, tajweed_rules, definitions, youtube_links
- ✅ Added `image` and `visual_description` fields to all sections (including Takbir)
- ✅ Added `description` field to all sections
- ✅ Added word-level `segments` to all new phrases
- ✅ JSON validated, Vite build passes (60 modules, 0 errors)

---

### Phase 2 — Persistent Progress System ✅ COMPLETE

Currently progress resets on every page reload. Build a localStorage-based persistence layer.

#### [NEW] [ProgressService.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/ProgressService.js)
- ✅ Implemented `markActivityComplete`, `markPhraseComplete`, `isSectionComplete`, `isActivityComplete`, `getSectionProgress`, `getOverallProgress`
- ✅ Added alias normalization (`flashcards` -> `flashcard`, `match_game` -> `match`, etc.)
- ✅ All state persisted to `localStorage` under `salat-journey-progress` with global `progress-update` event dispatch

#### [MODIFY] [ProgressionManager.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/ProgressionManager.js)
- ✅ Integrated with `ProgressService`
- ✅ Replaced browser `alert()` calls on avatar unlocks with `toast-notification` events
- ✅ Added `completeActivity(amount, sectionId, activityType)`

#### [MODIFY] [SectionSelector.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/SectionSelector/SectionSelector.jsx)
- ✅ Replaced hardcoded progress numbers and Bento card values with dynamic `ProgressService` data
- ✅ Connected linear progression unlock logic to real activity completion

#### [MODIFY] [ActivityHub.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/ActivityHub/ActivityHub.jsx)
- ✅ Displays live section completion progress bar
- ✅ Activity cards display completed checkmark chips ("Done") and toggle between "Start" and "Review"

#### [MODIFY] [App.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/App.jsx)
- ✅ Passes `onComplete` activity callback to all 5 activities

---

### Phase 3 — Fix Existing Activities ✅ COMPLETE

#### [MODIFY] [LearningView.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/LearningView/LearningView.jsx)
- ✅ Removed hardcoded Takbir description; uses dynamic `section.description`
- ✅ Awards 25 Hasanat on mastering a phrase, marks phrase complete in `ProgressService`
- ✅ Awards 50 Hasanat and marks `learn` activity complete upon finishing all verses
- ✅ In-app completion card replaces `alert()`
- ✅ "Save for later" stores progress with notification

#### [MODIFY] [FlashcardView.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/FlashcardView/FlashcardView.jsx)
- ✅ Added "Still Learning" and "I Know This!" self-assessment buttons
- ✅ Tracks known vs learning status with colored dots
- ✅ Summary screen shows "You've marked X of Y cards as known"
- ✅ Awards 30 Hasanat and marks `flashcard` complete in `ProgressService`
- ✅ Clean "Review Again" restart without page reload

#### [MODIFY] [MatchGame.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/Games/MatchGame.jsx)
- ✅ Replaced `window.location.reload()` with clean React state reset
- ✅ Awards 50 Hasanat and calls `ProgressService.markActivityComplete(section.id, 'match')`

#### [MODIFY] [VisualMatchGame.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/Games/VisualMatchGame.jsx)
- ✅ Added empty visual phrases fallback UI (no infinite "Loading...")
- ✅ Replaced `window.location.reload()` with in-place restart
- ✅ Awards 100 Hasanat and marks `visual` complete in `ProgressService`
- ✅ Aligned CSS styling with Noor Essence theme tokens

#### [MODIFY] [GuidedRepetition.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/GuidedRepetition/GuidedRepetition.jsx)
- ✅ Removed unused `AudioPlayer` import
- ✅ Safe audio fallback to prevent hanging when audio files are pending
- ✅ In-app victory screen replaces `alert()`
- ✅ Awards 40 Hasanat and marks `repetition` complete in `ProgressService`
- ✅ Aligned CSS styling with Noor Essence theme tokens

---

### Phase 4 — Wire Up Navigation Tabs ✅ COMPLETE

Currently tabs `guides`, `games`, `profile` show "Coming Soon". Build minimal functional versions.

#### [NEW] [GuidesTab.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/GuidesTab/GuidesTab.jsx) & [guides.json](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/data/guides.json)
- ✅ Structured data for Wudu steps, Salat postures, and Qunut
- ✅ Interactive guide pills with step accordions, Arabic script, transliterations, translations, and practical fiqh instructions

#### [NEW] [GamesHub.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/GamesHub/GamesHub.jsx)
- ✅ Dedicated play arena for Match Translation and Visual Anchor Match
- ✅ Interactive section selector to play games across any prayer section
- ✅ Displays completed status chips and rewards

#### [MODIFY] [PronunciationLab.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/PronunciationLab/PronunciationLab.jsx)
- ✅ Replaced static mockup with fully functional interactive lab
- ✅ Allows choosing any section & verse to listen to reference audio and record with microphone
- ✅ Live DSP acoustic score evaluation with halo SVG, duration/rhythm/clarity breakdown, Tajweed cards & YouTube links

#### [NEW] [ProfileTab.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/ProfileTab/ProfileTab.jsx)
- ✅ Displays live user stats (Total Hasanat, Day Streak, Sections Mastered)
- ✅ Unlocked avatar badges selection based on Hasanat milestones
- ✅ Respects deferral of complex cloud profile settings

#### [MODIFY] [App.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/App.jsx)
- ✅ Wired all tabs (`journey`, `guides`, `modules`, `lab`, `games`, `profile`, `achievements`) to functional components

---

### Phase 5 — Notifications & Reward Polish ✅ COMPLETE

#### [NEW] [ToastNotification.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/ToastNotification/ToastNotification.jsx)
- ✅ Replaced disruptive browser `alert()` popups with styled, non-blocking toast notifications
- ✅ Supported types: `success`, `info`, `warning`, `achievement` (with custom icons & animations)
- ✅ Auto-dismiss after 3.5s with manual dismiss button
- ✅ Mounted at root application level in `App.jsx`
- ✅ Integrated with `ProgressionManager.js` for avatar unlocks and milestones

---

### Phase 6 — Backend Alignment ✅ COMPLETE

#### [MODIFY] [server/index.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/server/index.js)
- ✅ Added `GET /api/guides` endpoint to serve guides data
- ✅ Added `GET /api/progress` and `POST /api/progress` endpoints for local server progress persistence
- ✅ Added path sanitization using `path.basename` across all audio file endpoints to prevent path traversal

---

### Phase 7 — Simple vs Full Prayer Mode (Wajib-Only / Wajib + Mustahab) ✅ COMPLETE

Add a user-selectable prayer learning mode so beginners can learn the absolute minimum required acts first, then optionally upgrade to the full recommended version.

> [!NOTE]
> **Simple Mode (Wajib-only)**: Teaches only the obligatory acts of prayer — e.g. "Subhanallah" ×3 in Rukoo/Sujood, no Salawat after dhikr, Surah Al-Fatiha once in Rak'ah 3 & 4 (or Tasbeehat Al-Arba' ×1).
> **Full Mode (Wajib + Mustahab)**: Teaches the complete recommended prayer — e.g. "Subhana Rabbiyal Adheem wa bihamdih" ×3 in Rukoo, Salawat on the Prophet and his family after dhikr, Tasbeehat Al-Arba' ×3 in Rak'ah 3 & 4, Qunut, etc.

#### [MODIFY] [phrases.json](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/data/phrases.json)
- ✅ Added `mode` (`simple`, `full`, `all`) and `category` (`wajib`, `mustahab`) fields to all phrases
- ✅ Added alternative wajib-only phrases:
  - Rukoo: "Subhanallah" ×3 (simple) vs "Subhana Rabbiyal Adheem wa bihamdih" + Salawat (full)
  - Sujood: "Subhanallah" ×3 (simple) vs "Subhana Rabbiyal A'la wa bihamdih" + Salawat + Istighfar (full)
  - Rak'ah 3 & 4 (`tasbihat`): Fatiha alone (simple) vs Tasbeehat Al-Arba' ×1 or ×3 + Istighfar (user choice)
- ✅ Added Salawat phrases (`ruku_salawat`, `sujood_salawat`) with comprehensive `feedback_guide`, `segments`, and translations

#### [NEW] [PrayerModeService.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/PrayerModeService.js)
- ✅ `getMode()` & `setMode(mode)` — persists `simple` vs `full` in `localStorage['salat-prayer-mode']` and fires `prayer-mode-change`
- ✅ `getRak3Option()` & `setRak3Option(option)` — persists Rak'ah 3 & 4 recitation choice (`fatiha`, `tasbihat_1x`, `tasbihat_3x`)
- ✅ `filterPhrases` & `getPhrasesForSection` — dynamically filters phrases for any section based on active mode & options
- ✅ `isWajib` & `isMustahab` fiqh helper predicates

#### [MODIFY] [LearningView.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/LearningView/LearningView.jsx) & [LearningView.css](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/LearningView/LearningView.css)
- ✅ Mode switcher banner directly in header: "Simple (Wajib Only)" vs "Full (Recommended)"
- ✅ Dynamic Rak'ah 3 & 4 choice pills in `tasbihat` section
- ✅ Live Fiqh status badges: Wājib (Obligatory) vs Mustaḥabb (Recommended)
- ✅ Dynamic re-filtering of recitation steps and automatic index safety clamping

#### [MODIFY] [SectionSelector.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/SectionSelector/SectionSelector.jsx) & [ActivityHub.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/ActivityHub/ActivityHub.jsx)
- ✅ Mode toggle pills in dashboard and activity hub header
- ✅ Supported 6th section `tasbihat` icon (`format_quote`)

#### [MODIFY] Activity Views
- ✅ `FlashcardView.jsx`, `MatchGame.jsx`, `VisualMatchGame.jsx`, `GuidedRepetition.jsx` all updated to use `PrayerModeService.getPhrasesForSection(section)`
- ✅ Production build verified with 0 errors (`✓ 73 modules transformed`)

---

### Phase 8 — Teacher Voice Transformation System (Male/Brother & Female/Sister) ✅ COMPLETE

Enable teachers to record recitation once with their exact Tajweed, elongation (Madd), stops (Waqf), and timing, and transform the vocal timbre into Brother (male) and Sister (female) voices with 0% loss or alteration of pronunciation.

#### [NEW] [VoiceTransformationService.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/VoiceTransformationService.js)
- ✅ Granular SOLA pitch-shifting with Hann windowing for sample-accurate time-invariance (duration and Tajweed 100% identical)
- ✅ Parametric Biquad formant filters (chest resonance vs head voice clarity & brightness)
- ✅ Presets for Male $\to$ Sister (+5 semitones + feminine formants) and Female $\to$ Brother (-5 semitones + baritone chest resonance)
- ✅ Native 16-bit PCM WAV encoder returning downloadable & uploadable audio blobs
- ✅ Reciter voice preference management (`salat-student-reciter-voice`) and teacher base identity (`salat-teacher-base-gender`)

#### [MODIFY] [server/index.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/server/index.js)
- ✅ `/api/check-audio/:id` supports `?voice=male` & `?voice=female` with automatic fallback to original recordings and returns available voice variants

#### [MODIFY] [AudioManager.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/AudioManager.js)
- ✅ `saveRecording(phraseId, blob, voice)`: saves `rec_{id}_male.wav` and `rec_{id}_female.wav`
- ✅ `getRecordingDetails`, `getRecording`, `hasRecording`, `checkVoices` support voice variants

#### [MODIFY] [TeacherDashboard.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/TeacherDashboard/TeacherDashboard.jsx) & [TeacherDashboard.css](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/TeacherDashboard/TeacherDashboard.css)
- ✅ Teacher Base Identity Card: set whether recording as Brother or Sister
- ✅ Per-phrase voice badges showing Brother and Sister recording statuses
- ✅ Dedicated **Voice Studio Modal**:
  - Original audio playback
  - Brother & Sister live preview buttons
  - Individual save buttons & one-click "Generate & Save Both Voices"
  - Fine-tuning pitch slider (-8 to +8 semitones)
  - One-click batch generator for all recorded verses

#### [MODIFY] [AudioPlayer.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/AudioPlayer/AudioPlayer.jsx), [LearningView.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/LearningView/LearningView.jsx), [ProfileTab.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/ProfileTab/ProfileTab.jsx)
- ✅ In-player quick toggle: `[ 🧔 Bro ] [ 🧕 Sis ]`
- ✅ Reciter Voice selection pill in `LearningView` header
- ✅ Preferred Recitation Voice card in `ProfileTab`
- ✅ Automatic client-side DSP fallback if voice variant is not pre-rendered on disk

---

### Phase 9 — Authentication, Customizable Avatars & Onboarding Diagnostic ✅ COMPLETE

Full account system with gender-driven personalization (Brother/Sister voice & avatar track), customizable inline SVG avatars, user-scoped progress persistence, and a post-auth starting-level diagnostic.

#### [NEW] [server/auth.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/server/auth.js) & [MODIFY] [server/index.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/server/index.js)
- ✅ 9 `/api/auth/*` endpoints: `register`, `login`, `verify-email`, `resend-verification`, `forgot-password`, `reset-password`, `me`, `update-profile`, `logout`
- ✅ Native Node `crypto.scryptSync` password hashing and JSON store (`server/users_store.json`)
- ✅ `updateProfile` persists `avatarConfig`, `level`, `learningGoal`, and `onboardingCompleted`

#### [NEW] [AuthService.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/AuthService.js) & [AvatarService.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/AvatarService.js)
- ✅ Client-side session management, token refresh, and automatic gender $\to$ `VoiceTransformationService` sync
- ✅ Avatar palettes: skin tones, eye colors, glasses styles, hijab styles/colors, hair styles/colors, and beard styles

#### [NEW] [AuthModal.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/Auth/AuthModal.jsx), [Avatar.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/Avatar/Avatar.jsx), [AvatarCustomizerModal.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/Avatar/AvatarCustomizerModal.jsx), [OnboardingFlow.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/Auth/OnboardingFlow.jsx)
- ✅ 5-view `AuthModal` (login, signup with Brother/Sister preview, 6-digit email verification, forgot password, reset password)
- ✅ Pure SVG `Avatar` + live-preview `AvatarCustomizerModal`
- ✅ 2-step `OnboardingFlow` diagnostic redirecting users to Guides/Wudu, Journey (Learn or Guided Repetition), Pronunciation Lab, or Games Hub

#### [MODIFY] [App.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/App.jsx), [TopNavBar.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/Navigation/TopNavBar.jsx), [ProfileTab.jsx](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/components/ProfileTab/ProfileTab.jsx), [ProgressService.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/ProgressService.js), [ProgressionManager.js](file:///c:/Users/drbaz/OneDrive/Prayer%20and%20Arabic%20Learning/src/services/ProgressionManager.js)
- ✅ Wired auth state, `TopNavBar` avatar/sign-in button, `ProfileTab` account/avatar/level controls, and user-scoped `localStorage` progress keys

---

## Verification Plan

### Automated Tests
```bash
# After each phase, verify the dev server runs without errors:
npm run dev

# Verify backend endpoints respond:
curl http://localhost:3001/api/audio/list
curl http://localhost:3001/api/progress
```

### Manual Verification
After each phase:
1. **Phase 1**: Open app → navigate to Al-Ikhlas, Rukoo, Sujood sections → verify phrases load
2. **Phase 2**: Complete a section activity → refresh page → verify progress is preserved
3. **Phase 3**: Complete all 5 activities for a section → verify section marked complete → verify Hasanat awarded → verify no crashes with missing audio/images
4. **Phase 4**: Click each nav tab → verify functional content appears (not "Coming Soon")
5. **Phase 5**: Complete an activity → verify toast notification appears (no `alert()`)
6. **Phase 6**: Test backend endpoints with curl/browser
7. **Phase 7**: Toggle between Simple and Full mode → verify correct phrases appear for each section → verify mode persists across page reload → switch mode mid-section and verify seamless transition

### Regression Checks
- Theme switching still works after all changes
- Accessibility toggle still works
- Teacher Dashboard still records/plays/deletes audio
- Bottom nav and side nav still route correctly

---

## Execution Order

| Order | Phase | Est. Complexity | Dependencies |
|-------|-------|----------------|--------------|
| 1 | Phase 1 — Data Foundation ✅ | Low | None |
| 2 | Phase 2 — Progress System ✅ | Medium | Phase 1 |
| 3 | Phase 3 — Fix Activities ✅ | Medium | Phase 2 |
| 4 | Phase 4 — Navigation Tabs ✅ | Medium | Phase 2 |
| 5 | Phase 5 — Notifications ✅ | Low | Phase 3 |
| 6 | Phase 6 — Backend ✅ | Low | Phase 2 |
| 7 | Phase 7 — Simple vs Full Prayer Mode ✅ | Medium | Phase 1 + Phase 3 |
| 8 | Phase 8 — Teacher Voice Transformation ✅ | Medium | Phase 6 + Web Audio DSP |
| 9 | Phase 9 — Auth, Custom Avatars & Onboarding ✅ | High | Phase 2 + Phase 6 + Phase 8 |
