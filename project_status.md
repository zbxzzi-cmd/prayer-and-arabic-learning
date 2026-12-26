# Project Status — Salat Journey (Prayer & Arabic Learning)

*Last updated: 2026-12-26*

## 1. Tech Stack
- **Language:** JavaScript (ES Modules), HTML, CSS
- **Frontend:** React 19 + Vite 7 (configured as an installable offline-capable PWA via `vite-plugin-pwa`)
- **Backend:** Node.js + Express 5 + Multer (`server/index.js`, `server/auth.js`)
- **Audio & Storage:** Browser Web Audio API (DSP pitch-shifting + live microphone recording/scoring), JSON file stores (`server/users_store.json`, `server/progress_store.json`), and user-scoped browser `localStorage`

## 2. Completed Features
- **Step-by-Step Prayer Journey:** 6 sections (*Takbiratul Ihram*, *Surah Al-Fatiha*, *Surah Al-Ikhlas*, *Rukoo*, *Sujood*, *Tasbihat*) with **Simple Mode** (wajib) and **Full Mode** (complete with mustahab acts).
- **5 Learning Activities per Section:** *(Superseded — see 3-Step Loop below.)*
- **Completed — Games Consolidation (Step 1):** Standardized `ProgressService` to 3 clean activity IDs (`pronunciation`, `meanings`, `guided_memorization`); built unified 2-stage `Meanings & Match` (Card Flip with `"Still Learning"` re-queue + Simple-Mode-safe Tap-to-Match); streamlined `ActivityHub` to the 3-step loop; repurposed Play tab (`GamesHub`) into quick standalone cross-section Tap-to-Match.
- **Completed — `GuidedRepetition` Overhaul (Step 2):** Pair-Bridge + Milestone (`V1–V3`) + Final Full Run playlist; `AudioManager` + Brother/Sister voice + `<audio playsInline>` + Teacher Dashboard dedicated continuous clip slots (`_link_`, `_milestone_1_3`, `_full`); hands-free `"Your turn"` rhythm (`× 1.15 + 1.0s`, min `3.0s`, visible countdown, auto-pause on `Tap to peek`/`Record`, `Replay` button resuming countdown); `Hide Text: On` across all step types with per-card peek; optional local-only `MediaRecorder`; inline top-right `<ThemeSwitcher inHeader />`; smooth 7-verse scrolling; all multi-verse cards consistently bordered.
- **Completed — Surah Al-Fatiha `chunks` Prototype:** Added verified spoken meaning-chunks to `fatiha_1`–`fatiha_7` in `phrases.json` (verbatim Quranic script/tashkeel, *Tafsir al-Mizan* notes for *Ar-Rahman*/*Ar-Rahim*, standalone noun meanings, `walad-doll-leen`, full `fatiha_7` translation); built portal-safe `ChunkBreakdownSheet` (Tap-to-Reveal, `Seen before · <Word>`, 2-line plain-English footnote, gentle `"Test these words"` mini-drill); built dynamic `7 + 7 + 7` Verse-in-Context `Level2Mastery` (`Listen to verse` preview → `FindThePieceGame` with full verse transliteration + translation miss hints, direction toggle, idempotent `+10 × 3` Hasanat, and `★ Mastered` gated on all rounds while keeping `ActivityHub` strictly `out of 3`); added `Match Whole Verses | Find the Meaning` mode switch in `GamesHub` (`allowMastery={false}`).
- **Completed — Copy & Early UI Polish:** Updated feedback text and prompts across `Meanings & Match` and `GuidedRepetition` to be warmer and more encouraging (no dry trailing periods), plus early typography/color alignment across Flashcards, `MatchGame`, and `GuidedRepetition` (full Sunlit Courtyard visual pass remains Step 3).
- **Interactive Follow-Along Prayer Guide:** Fajr (2), Maghrib (3), and Dhuhr/Asr/Isha (4) Raka'at; *Allahu Akbar* transitions, *Standing after Ruku*, *Sitting between Sujood*; **Scroll-Down Karaoke Mode** (auto-scroll + highlight) and **Focus Mode**; posture image drop boxes; Arabic/Transliteration/Translation toggles & font-size controls; Pronunciation Key (`H=ح`, `h=ه`, `3=ع`) with audio playback & superadmin recording.
- **Pronunciation Lab & Teacher Voice Transformation:** Option A Hybrid Arabic AI (`tajweed-v2` 25.9 MB primary phoneme model + targeted `Wav2Vec2 q4` `ح/هـ` cross-check + MFCC fallback, **11/11 Golden Tests PASS** on Desktop, Motorola Chrome, and iPhone Safari), true Airplane Mode offline playback/recording/grading (108-entry Workbox precache + offline audio metadata fallback), iOS Safari `MediaRecorder` (`audio/mp4`) + `{ audio: true }` mic preamp fix (`peak` `0.0079` → `0.20–0.28`, `Max mid-pause: 30ms`, `W2V2` cleanly separating `90%` clean vs. `76%` `ح → هـ`), `AudioPlayer` progress reset + inline SVG Pause icon + sticky-hover fix, `غ → خ` detection, `Fatiha 1:7` natural breath pacing, warm encouraging tier feedback (`<80%`, `80–89%`, `90%+`), 100%-offline coaching cards (*Harakat*, *Shaddah*, *Madd*, *Sun/Moon Letters*, *Hamzat al-Wasl*, *Two H Letters*, *'Ayn*, *Tafkheem*), and a superadmin Teacher Dashboard that generates Brother (male) and Sister (female) voice variants.
- **Auth, Custom Avatars & Onboarding:** Registration/login, email verification & password reset, role-based access (`student` vs. `superadmin` with `zbazzi199@gmail.com` seeded), pure-SVG customizable avatars, user-scoped Hasanat/streaks, and a 2-step starting-level diagnostic.
- **Guides, Games Hub & Themes:** Wudu/Salat/Qunut guides, theme switcher, and large-text accessibility mode.
- **Sunlit Courtyard Focus Mode UI (`LearningView` — commit `90f6717`):**
  - **Theme-Mapped Botanical Shadow Overlays (`public/courtyard-leaves/`):** `olive tree leaves.png` → Emerald (`emerald`), `date leaves.png` → Sage & Peach (`pastel` + custom light fallback), `figs tree leaves.png` → Lavender (`lavender`), `pomegranete leaves.png` → Rosewood (`rosewood`); dark themes cleanly hidden. Backup drafts are saved outside `public/` in `backup courtyard leaves/`.
  - **Reusable Focus Mode Design Rules:** Permanently transparent normal-flow 48px header (`position: relative`, zero cutoff seam), single pure-white top-right radial luminance gradient (no yellow tint or stripes), borderless elevated white Audio Bar (`InlineAudioBar`), quietly recessed borderless theme-tinted `Listen 3 times to unlock` pill & `ⓘ` circle, optically centered `Break down the verse` pill (3-column CSS grid, original border/fill restored), `color-mix` darken-on-hover (`88%`) + tactile `:active` press (`scale(0.985)`) wrapped in `@media (hover: hover) and (pointer: fine)`, resting-verse no-scrollbar `calc(100dvh - 24px - env(safe-area-inset-bottom, 0px))` layout, and `clamp(1.08rem, 4.4vw, 1.22rem)` (~`17.5px`) translation typography.
  - **Audio / Safety Status:** All audio, recording, ONNX workers, scoring math, `PronunciationLab.css`, 11 Golden Tests, and `.agents/rules/ios-safari-audio.md` guardrails remain untouched. `npx vite build` passes cleanly with **112 Workbox PWA precache entries**.

## 3. Main Folder Structure
- `src/components/` — UI views (`SectionSelector`, `LearningView`, `FollowAlongPrayer`, `GuidedRepetition`, `FlashcardView`, `Games`, `PronunciationLab`, `TeacherDashboard`, `GuidesTab`, `Auth`, `Avatar`, `ProfileTab`, `Navigation`)
- `src/services/` — Core logic (`AuthService`, `AudioManager`, `VoiceTransformationService`, `ProgressService`, `ProgressionManager`, `PrayerModeService`, `AvatarService`)
- `src/data/` — `phrases.json` and `guides.json`
- `server/` — Express API (`index.js`, `auth.js`) and JSON stores (`users_store.json`, `progress_store.json`)
- `public/` — Uploaded teacher audio (`custom_audio/`) and visual assets (`assets/`)

## 4. Incomplete or Placeholder Parts
- Some default `/audio/...` and `/assets/visuals/...` paths in `phrases.json` are not yet recorded/uploaded.
- Accounts and progress currently use local JSON files and `localStorage` rather than a production cloud database or live email provider.
- One unused fallback (`Activity Coming Soon`) remains in `src/App.jsx`.

## 5. Top Recommended Next Steps
1. **Roll out verified `chunks` to remaining 5 prayer sections** (*Takbiratul Ihram*, *Surah Al-Ikhlas*, *Rukoo*, *Sujood*, *Tasbihat*) using the proven Surah Al-Fatiha schema and `7 + 7 + 7` Verse-in-Context mastery rounds.
2. **Step 3 — Unified Sunlit Courtyard UI Polish:** Apply the Sunlit Courtyard design system across remaining screens (`ActivityHub`, `Meanings & Match`, `GuidedRepetition`, Play tab) and replace placeholder artwork with calm wordless visual anchors.
3. Run real-world background noise & live revert testing on the 11/11 Hybrid Pronunciation Lab, then proceed to Phase 3 mistake-specific audio explanations and cloud database migration.
