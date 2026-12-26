# Handoff: Play Tab & Memory/Games Consolidation

*Last updated: 2026-12-24*

## 1. Locked Decisions
- **3-Step Activity Loop:** `ActivityHub` now shows **Pronunciation Lab → Meanings & Match → Guided Memorization** (down from 5 activities).
- **Clean Activity IDs (No Legacy Aliases):** Since the app has not launched to real users yet, `ProgressService.js` now tracks strictly `['pronunciation', 'meanings', 'guided_memorization']` (total = 3).
- **2-Stage Unified "Meanings & Match" Round:**
  - **Stage 1 (Card Flip):** Front shows Arabic + transliteration + `AudioManager` play button + optional visual scene (`onError` fallback if artwork is missing); back shows the English translation. Spiritual reflections are intentionally deferred until written.
  - **Stage 2 (Tap-to-Match):** Reuses the fixed `MatchGame` component at the end of the cards and marks `meanings` complete.
- **Play Tab (`GamesHub`) Role:** Stays visible as a **quick standalone Tap-to-Match mode** across sections, reusing the fixed `MatchGame` component. Dead-end `VisualMatchGame` entry removed from `ActivityHub`, `GamesHub`, and `App.jsx`.
- **Scope Boundary:** `GuidedRepetition.jsx` received **only** the activity ID sync (`'repetition'` → `'guided_memorization'`). Its audio playback and repetition logic remain untouched for Step 2. Sunlit Courtyard UI overhaul of these tabs is deferred until functionality is verified.

## 2. Files Changed in This Pass
- `src/services/ProgressService.js` — Switched `ACTIVITY_TYPES` to `['pronunciation', 'meanings', 'guided_memorization']` and removed legacy alias mapping.
- `src/App.jsx` — Updated `isLearningView` and `renderActivity()` to the 3 new activity IDs; removed unused `MatchGame` and `VisualMatchGame` imports from `App.jsx`.
- `src/components/ActivityHub/ActivityHub.jsx` — Streamlined `ACTIVITIES` from 5 cards down to the 3-step loop.
- `src/components/Flashcard/Flashcard.jsx` — Added `AudioManager` play button, optional visual scene with `onError` fallback, and reset flip state when switching cards.
- `src/components/FlashcardView/FlashcardView.jsx` — Converted into the 2-stage **Meanings & Match** flow (Card Flip → embedded `MatchGame`), marking `meanings` complete on finish.
- `src/components/Games/MatchGame.jsx` & `MatchGame.css` — Fixed the **Simple Mode completion bug** (victory check now uses `totalPairs` from `PrayerModeService.getPhrasesForSection(section)`), added transliteration + `AudioManager` button, added brief mismatch shake/highlight state (blocking clicks during reset), and added `onError` fallback for images.
- `src/components/GamesHub/GamesHub.jsx` — Converted to quick standalone cross-section Tap-to-Match cards reusing `MatchGame`.
- `src/components/GuidedRepetition/GuidedRepetition.jsx` — **1-line ID sync only** (`'repetition'` → `'guided_memorization'`, 2 call sites). Audio/rep logic untouched.

## 3. Remaining Risks & Open Questions
- **Old `localStorage` data in your local browser:** If your test browser has saved progress under the old keys (`learn`, `flashcard`, `match`, `visual`, `repetition`), those old entries won't count toward the new 3-step percentage until cleared or re-completed.
- **Standalone `VisualMatchGame.jsx` file:** Still exists in `src/components/Games/` as an unused file (not deleted in this pass) in case you want to reference its layout later before deleting.
- **Manual verification needed (per user request, `/browser` was skipped):**
  - Confirm **Simple Mode** vs **Full Mode** both finish `MatchGame` and award `+50 Hasanat`.
  - Confirm `AudioManager.getRecordingDetails(phraseId)` plays cleanly on both Flashcard and MatchGame cards on desktop & iOS Safari.
  - Confirm `ActivityHub` progress percentage moves `0% → 33% → 67% → 100%`.

## 4. Build Verification
- `npx.cmd vite build`: **PASS** (0 errors, **112 Workbox PWA precache entries**).
- Note: Fixed `AudioManager` import in `Flashcard.jsx` and `MatchGame.jsx` to use the named export `{ AudioManager }` and `getRecordingDetails(phraseId)` (with fallback to the phrase's static `audio` path).

## 5. Post-Test CSS & Mobile Layout Fix (`MatchGame.css` / `MatchGame.jsx`)
- **Root cause:** The open `localhost:5173` dev tab showed completely unstyled raw HTML (giant full-width images, inline Arabic+transliteration text, default grey speaker button) because removing the top-level `MatchGame` import from `App.jsx` while Vite dev was live caused HMR to drop `MatchGame.css` until a hard refresh (`Ctrl+Shift+R`).
- **Additional layout fixes applied in `MatchGame.css`:**
  - Constrained `.card-visual img` (`width: 100%; height: 84px; max-height: 84px; object-fit: cover;`) and `72px` on mobile so images never stretch cards.
  - Stacked `.game-header` cleanly (`flex-direction: column; text-align: center;`).
  - Scoped `--font-arabic` to `.match-arabic-text` so Latin transliteration (`.match-translit`) uses `--font-body` cleanly.
  - Cleaned up duplicate `.game-card.mismatch` / shake rules and added missing `.victory-card` / `.hasanat-reward` / `.reset-btn` styles.
  - Added audio cleanup on unmount/section change in `MatchGame.jsx`.

## 6. Flashcard "Still Learning" Re-Queue (Option A)
- **`src/components/FlashcardView/FlashcardView.jsx`:** Marking any card **"Still Learning"** now puts it into a follow-up **Review Round** after the current pass finishes. It loops through only the remaining `'learning'` cards until they are marked **"I Know This!"**, then unlocks Stage 2 (Tap-to-Match). Includes a subtle *"Skip straight to Match Check →"* link during review rounds so users never feel stuck.

## 7. Teacher Audio Fix (Brother/Sister Voice + Preloaded Blob URL) & Stage 1→2 Bridge
- **Root cause of silent Listen buttons:** `Flashcard.jsx` and `MatchGame.jsx` called `AudioManager.getRecordingDetails(phraseId)` without the user's selected `voiceKey` (`male`/`female`), and awaited `fetch` inside the click handler (which also breaks iOS Safari synchronous `.play()`).
- **Fix:** Both `Flashcard.jsx` and `MatchGame.jsx` now mirror `AudioPlayer.jsx`—listening to `reciter-voice-change`, passing `voiceKey` (`'female'` for Sister, `'male'` for Brother), preloading the audio as an in-memory Blob URL inside `useEffect`, and calling `.play()` synchronously on tap (with clean `ObjectURL` cleanup).
- **Stage 1 → Stage 2 transition:** Added a lightweight functional bridge screen (`stage === 'transition'`) in `FlashcardView.jsx` (*"Stage 1 Complete! Next up: a quick Tap-to-Match check"* with **Review Cards Again** and **Start Match Check →**). Visual polish stays deferred to Step 3 (Sunlit Courtyard UI).

## 8. Gentle Mismatch Feedback (`MatchGame`)
- Removed aggressive red border + horizontal shake animation (`matchShake`).
- Replaced with a calm, theme-aware soft amber highlight + gentle reserved inline message (*"Not quite — give another pair a try."*) fading smoothly over `850ms` with zero layout shift.

## 9. Step 2 — `GuidedRepetition.jsx` Hardening
- Migrated from raw `new Audio()` to `AudioManager.getRecordingDetails(phrase.id, voiceKey)` with preloaded Blob URLs (Brother/Sister voice + offline Cache API fallback + iOS Safari safe playback).
- Added adjustable repetition pills (`3×` / `5×` / `10×`, defaulting to `3×`) instead of hardcoded `10×`.
- Fixed the stale-closure `link` queue bug by replacing reactive `audioQueue` state with a clean ref-driven `playStepFromRef()` / `playClipAt()` sequence + proper timeout/audio cleanup on pause, step change, and unmount.
- Added transliteration display and a gentle inline notice whenever audio is missing/unrecorded instead of silently skipping.
- Consistently uses `PrayerModeService.getPhrasesForSection(section)` for empty-state and playlist building, and reports completion under `'guided_memorization'`.
- **Arabic diacritic spacing fix (`GuidedRepetition.css`):** Increased `.arabic-text.large` `line-height` from `1.5` → `2.15`, added `gap: 1.15rem` to `.step-content.single`, responsive font sizing (`clamp(1.95rem, 6.5vw, 2.75rem)`), and tighter mobile container padding so *shaddah/fatha/kasra* marks never overlap the `VISUAL ANCHOR` banner or transliteration line.
- **Next Steps:**
  - **Step 2:** Isolated pass on `GuidedRepetition.jsx` (`AudioManager` migration, adjustable rep counts, iOS Safari safety).
  - **Step 3:** Apply Sunlit Courtyard UI overhaul across the verified screens.

## 10. Focus Mode Chrome Removal (`App.jsx` & `GuidedRepetition.css`)
- Added `isFocusActivity = Boolean(currentSection && currentActivity)` in `src/App.jsx` so **all 3** focused activities (`pronunciation`, `meanings`, `guided_memorization`) hide the Top, Side, and Bottom navigation bars and keep only the clean `← Back to [Section]` bar (while leaving `isLearningView` / Pronunciation Lab styling completely untouched).
- Compacted `GuidedRepetition.css` on mobile (`max-width: 600px`): smaller visual anchor (`max-height: 120px`), tighter vertical gaps, and single-row `Prev | Start Loop | Next` controls so the entire screen fits cleanly without scrolling.

## 11. GuidedRepetition Full-Screen Polish
- Removed redundant `Guided Memorization (1-2-1+2)` title and `Memorize Phrase X` subtitle (leaving clean `3× | 5× | 10×` pills + `Step X of Y` badge).
- Removed the dark `VISUAL ANCHOR` banner overlay from the image and widened the image to full card width (`object-fit: cover`, `max-height: 205px` mobile / `260px` desktop).
- Set `.guided-repetition-container` on mobile to `min-height: calc(100dvh - 76px - env(safe-area-inset-bottom, 0px))` with `justify-content: space-between` so content fills the screen evenly with no empty bottom space.

## 12. GuidedRepetition Major Upgrade & Inline ThemeSwitcher
- **`src/App.jsx`:** Changed `<ThemeSwitcher />` → `<ThemeSwitcher inHeader />` inside `.activity-top-bar` only (matching `LearningView.jsx` line 591), affecting no other screen.
- **`src/components/GuidedRepetition/GuidedRepetition.jsx` & `GuidedRepetition.css`:**
  - **Linking formula:** Implemented **Pair-Bridge + Milestone Snowball (`V1–V3`, `1×`) + Final Full Run (`1×`)** with `3× / 5× / 10×` rep selector.
  - **Text order & hierarchy:** Arabic (top, smaller & calm) → **Transliteration (middle, biggest & bold)** → Translation (below, medium & clear). Link/Milestone/Full steps use vertically stacked cards with a centered `↓` connector showing all 3 layers.
  - **Active speaking loop:** Uses inline `<audio playsInline preload="auto" />` + `AudioManager` + Brother/Sister `voiceKey` + preloaded Blob URLs, followed by a calm **"Your turn — say it out loud"** pause (with **"Done, next →"** tap-to-skip) and optional **Fade/Peek** hint on the final repetition.
  - **Optional local-only `"Record & hear myself"` button:** Native `MediaRecorder` (`{ audio: true }`, `audio/mp4` preferred on iOS Safari, zero ONNX/MFCC, zero auto-mic), revoking prior object URLs on re-record/step-change/unmount and explicitly calling `track.stop()` on every mic track so loudspeaker playback restores cleanly.
  - **Touch safety:** Wrapped `:hover` rules in `@media (hover: hover) and (pointer: fine)` per `.agents/rules/ios-safari-audio.md`.

## 13. GuidedRepetition Polish Tweaks
- Progress bar now stays at `0%` before the loop starts, filling to `1/3` (etc.) only once playback begins.
- `"Record & hear myself"` row now appears **only** during the `"Your turn"` phase (or while actively recording/playing back), keeping the initial screen uncluttered.
- Typography tuned: Arabic enlarged slightly (`clamp(1.7rem, 5.4vw, 2.2rem)`) in primary theme color (`var(--color-primary)`), transliteration bold in `--color-on-surface`, and translation nudged slightly larger (`clamp(1.02rem, 3.5vw, 1.15rem)`).

## 14. Linked & Milestone Continuous Audio Slots (`TeacherDashboard` + `GuidedRepetition`)
- **Zero existing audio touched:** Added strictly separate IDs (`{sectionId}_link_{i}_{i+1}`, `{sectionId}_milestone_1_3`, `{sectionId}_full`) inside `TeacherDashboard.jsx` using the exact existing `renderControls()` / Brother-Sister / iOS Safari pipeline.
- **Milestone & Full Run reps:** Now repeat `Math.min(targetReps, 3)` times (so `3×` on `3×`/`5×`/`10×` modes).
- **Exact playback priority:** `GuidedRepetition.jsx` checks `audioUrlsRef.current[step.audioId]` first for any continuous linked/milestone/full recording and plays it seamlessly with zero pause; if not yet recorded, it falls back cleanly to playing individual phrases back-to-back.

## 15. GuidedRepetition Logic & UX Polish (4 Fixes + Edge-Case Guardrails)
- **Dynamic `"Your turn"` timer & countdown bar:** Removed the hard `7000ms` cap. Resets `lastAudioDurationMsRef` at the start of each single repetition, checks `Number.isFinite(el.duration) && el.duration > 0` (iOS Safari safe), and computes `Math.max(3000, Math.round(durationMs * 1.15 + 1000))` with fallback `Math.max(3000, Math.round(wordCount * 650 + 1000))`. Added a subtle `3px` countdown bar under `"Your turn — say it out loud"` driven by a `100ms` interval that cleans up on pause/step-change/unmount.
- **Auto-pause + compact `Replay` button:** Tapping **`Tap to peek`** or **`Record`** auto-pauses the countdown. Added a compact **`Replay`** button (`replay` icon + label) next to `Pause` and `Record` during `"Your turn"` — stops `Record` so they never overlap, and **resumes the countdown automatically** after replay finishes.
- **First-time micro-tip auto-dismiss:** Automatically dismisses (`salat-gr-turn-tip-seen`) when the first `"Your turn"` finishes even if the user never tapped `Got it` or `Next →`.
- **Per-card `Hide Text: On` for Milestone & Full Run:** Replaced single boolean `isPeeking` with `peekedIds` map (reset when entering `phase === 'turn'`). Labels read **`Listen without reading · Tap to peek`** during final-rep listening and **`Try from memory · Tap to peek`** during `"Your turn"`.
- **Cleared stuck highlight & 7-verse `full` scroll:** Only applies `stack-card--focus` while listening/idle (clears on `"Your turn"`). Added `.stack-list--full` (`max-height: 46dvh` while listening, `58dvh` inside `.is-turn`, smooth touch scrolling) so bottom controls never clip on small phones.

## 16. Live Browser Verification & Replay Resume Fix
- **Replay countdown resume (`GuidedRepetition.jsx`):** Added per-play completion guard + `150ms` end-of-track watchdog (per `.agents/rules/ios-safari-audio.md`) and guaranteed `resumeCountdown()` fires on `ended`, `onerror`, and `play().catch()`.
- **Multi-card border on `"Your turn"`:** Changed `stack-card--focus` so **all** cards on `link`, `milestone`, and `full` steps display the primary border during `"Your turn"`.
- **Live mobile (`390×844`) test results on `http://localhost:5173/`:**
  - Console errors: **PASS (0 errors)**.
  - Countdown bar shrinking on `"Your turn"`: **PASS** (`99.27px → 62.76px` over 800ms).
  - `Replay` → resumes countdown & restores `Pause` button: **PASS** (held steady at `268px` during replay, then resumed `268px → 246.01px → 222.02px → 197.37px → 176.71px → 154.72px` over 2s; button reverted `Stop → Replay` and `Resume → Pause`).
  - Step 3 Link `"Your turn"` both cards bordered: **PASS** (both cards got `stack-card stack-card--focus`).
  - First-time micro-tip: Not shown because the shared browser session already had `salat-gr-turn-tip-seen = '1'` in `localStorage` (clear that key to re-test).
- **Build:** `npx.cmd vite build` **PASS** (0 errors, **112 Workbox PWA precache entries**).

## 17. Flashcard Stage 1 UI Alignment with Guided Repetition
- **`src/components/FlashcardView/FlashcardView.jsx` & `FlashcardView.css`:**
  - Removed the large `<h2>{section.title} — Meanings & Match</h2>` title; kept the compact theme-tinted `Stage 1 of 2 · Card X of Y` pill.
  - Removed the redundant `Next` button (`Still Learning` and `I Know This!` advance directly as a balanced 2-button row).
  - Kept a quiet `← Previous` link just above the bottom-anchored progress dots (hidden on Card 1).
  - Stretched `.flashcard-view--stage1` to `min-height: calc(100dvh - 96px - env(safe-area-inset-bottom, 0px))` so progress dots anchor cleanly near the bottom with no awkward dead white space.
- **`src/components/Flashcard/Flashcard.jsx` & `Flashcard.css`:**
  - Matched Guided Repetition's exact visual anchor framing (`width: 100%`, `object-fit: cover`), 3-layer typography hierarchy (Arabic `var(--color-primary)` / bold Transliteration / calm back Meaning with centered divider), and inline `<audio playsInline />` playback.
  - Replaced the hardcoded teal `Listen` button with theme-matched tokens (`--color-primary`), and styled `Tap card to reveal meaning` cleanly in muted `--color-primary`.
  - Wrapped `:hover` states in `@media (hover: hover) and (pointer: fine)` per `.agents/rules/ios-safari-audio.md`.

## 18. Warm & Encouraging Copy Pass
- Updated feedback copy across `MatchGame.jsx` (3 rotating mismatch hints, warmer victory title/body; header subtitle kept as is), `FlashcardView.jsx` (`Quick Refresh`, warm Stage 1 → 2 bridge, `Let's Match! →`), and `GuidedRepetition.jsx` (exact custom strings for Link, Milestone, Final Run, Hide Text ON/OFF toasts, missing/unavailable/autoplay notices, `"Your turn — say it out loud!"`, and victory screen; `Listen carefully...` kept as is). Zero dry trailing periods.
