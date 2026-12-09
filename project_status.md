# Project Status — Salat Journey (Prayer & Arabic Learning)

*Last updated: 2026-12-09*

## 1. Tech Stack
- **Language:** JavaScript (ES Modules), HTML, CSS
- **Frontend:** React 19 + Vite 7 (configured as an installable offline-capable PWA via `vite-plugin-pwa`)
- **Backend:** Node.js + Express 5 + Multer (`server/index.js`, `server/auth.js`)
- **Audio & Storage:** Browser Web Audio API (DSP pitch-shifting + live microphone recording/scoring), JSON file stores (`server/users_store.json`, `server/progress_store.json`), and user-scoped browser `localStorage`

## 2. Completed Features
- **Step-by-Step Prayer Journey:** 6 sections (*Takbiratul Ihram*, *Surah Al-Fatiha*, *Surah Al-Ikhlas*, *Rukoo*, *Sujood*, *Tasbihat*) with **Simple Mode** (wajib) and **Full Mode** (complete with mustahab acts).
- **5 Learning Activities per Section:** Learn, Flashcards, Match Game, Visual Match Game, and Guided Memorization (1-2-1+2).
- **Interactive Follow-Along Prayer Guide:** Fajr (2), Maghrib (3), and Dhuhr/Asr/Isha (4) Raka'at; *Allahu Akbar* transitions, *Standing after Ruku*, *Sitting between Sujood*; **Scroll-Down Karaoke Mode** (auto-scroll + highlight) and **Focus Mode**; posture image drop boxes; Arabic/Transliteration/Translation toggles & font-size controls; Pronunciation Key (`H=ح`, `h=ه`, `3=ع`) with audio playback & superadmin recording.
- **Pronunciation Lab & Teacher Voice Transformation:** Live microphone feedback and a superadmin-only Teacher Dashboard that generates Brother (male) and Sister (female) voice variants while preserving Tajweed and timing.
- **Auth, Custom Avatars & Onboarding:** Registration/login, email verification & password reset, role-based access (`student` vs. `superadmin` with `zbazzi199@gmail.com` seeded), pure-SVG customizable avatars, user-scoped Hasanat/streaks, and a 2-step starting-level diagnostic.
- **Guides, Games Hub & Themes:** Wudu/Salat/Qunut guides, theme switcher, and large-text accessibility mode.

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

## 5. Top 3 Recommended Next Steps
1. Record all prayer phrases & Pronunciation Key explanations (`H`, `h`, `3`) via the superadmin Teacher Dashboard and upload posture images in the Follow-Along Guide.
2. Migrate `users_store.json` and progress persistence to a production database (e.g., PostgreSQL/Supabase) and connect an email service (e.g., Resend/SendGrid).
3. Deploy frontend + backend online and run mobile user testing with beginners and teachers.
