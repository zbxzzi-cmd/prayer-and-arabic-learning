# Project Rules & AI Coding Guidelines — Shia Ithna Ashari Revert Prayer & Arabic App

## 1. Mission & Audience
- This is a flagship Shia Ithna Ashari (Ja'fari) prayer and Arabic learning Progressive Web App (PWA) designed primarily for new reverts (and Muslims at every stage of their journey).
- Every feature must feel warm, encouraging, interactive, game-like, and spiritually meaningful—never intimidating or judgmental.

## 2. Communication & Quota Protection (Non-Coder Founder)
- **Plain-English Only:** Explain all technical concepts, errors, and changes in simple everyday language without assuming coding knowledge.
- **Plan Before Code:** Before editing files for any new feature or multi-file refactor, always present a concise 3-to-5 bullet implementation plan, list any ambiguities or missing details, and wait for approval to protect our 5-hour student quota.
- **Read Context Files First:** At the start of new tasks, check `PROJECT_STATUS.md` for current architecture and `FUTURE_ROADMAP.md` for preserved Phase 2/3 specifications (do not build Phase 2/3 features until explicitly requested).
- **Spec & Package Discipline:** Follow EARS-style feature specs in `/specs/` when provided, never add unrequested features outside the stated scope, and never install new `npm` packages or paid external APIs without flagging them for approval first.

## 3. Islamic & Arabic Precision
- Strictly follow Shia Ithna Ashari (Ja'fari) jurisprudence across all prayer steps, Wudu, Tayammum, Najasah/Taharah, Jabirah casts, Shakkiyat (prayer/wudu doubts), Qunut, Tasbihat al-Arba'ah, and Turbah guidelines.
- Never guess or alter Arabic Quranic verses, tashkeel (vowel diacritics), or du'a texts. Always keep `phrases.json` and `guides.json` accurate and verified.

## 4. Technical & Mobile PWA Guardrails
- Keep our React 19 + Vite 7 PWA lightweight, offline-first, and mobile-friendly (especially for iOS Safari memory limits and offline caching).
- Bundle all dependencies locally (never rely on runtime external CDNs that break offline) and always include a WebGL2 fallback for any future 3D components.
- Preserve our verified **Option A Hybrid Engine** in the Pronunciation Lab: non-threaded `tajweed-v2` ONNX Web Worker (primary) + targeted `Wav2Vec2 q4` (`onnx-community/wav2vec2-base-arabic-without-reused-en-token-ids-v1-ONNX`) cross-check strictly for `ح vs هـ` (with sequential/30s idle unload for iOS Safari RAM and skipped on `noSpeechOrTooNoisy` takes) + silence-trimmed MFCC/DTW fallback.
- **Windows PC Environment:** Develop on Windows—always use Windows paths and `winget` (never macOS Homebrew or `/Users/...` paths).
- **Strict "Do Not Touch" & Offline Guardrails:** Never modify verified silence/pause thresholds, scoring weights, or the 11 Golden Tests without explicit approval; any audio/analysis change must preserve **11/11 Golden Tests PASS**; and failed `/api` checks offline (Airplane Mode) must never disable cached audio playback.
- Never let missing optional media (such as unrecorded teacher audio or missing posture photos) crash a screen—always provide graceful fallbacks.

## 5. Verification, Git Safety & Shortcut Coach
- Before marking any feature milestone complete, verify both `npx vite build` (zero errors) and check the live app in the built-in browser for zero console errors and a clean mobile layout. (`/browser` checks must always be run by the main agent—never assigned to `/swarm` sub-agents.)
- **GitHub Backup Rule:** Wait for my explicit go-ahead before staging, committing, or pushing to GitHub (after I verify on my end), and **NEVER** stage, commit, or print `.env.local`, `public/dev_samples/`, temporary tunnel configs, or API keys.
- Also remind the user to update `PROJECT_STATUS.md` and start a fresh Antigravity chat before beginning the next major feature.
- **Shortcut & Skill Coach:** During your short planning step before editing files, proactively tell me if an Antigravity shortcut or saved skill would give a better result—and give me the exact slash command to type:
  - Suggest `/grill-me` before building a brand-new or open-ended feature.
  - Suggest `/browser` after UI changes so you can test `localhost:5173` like a real user.
  - Suggest `/compact` if our chat is getting long, and `/learn` right after I correct a recurring mistake.
  - Suggest `/run-workflow` for repeating the exact same job across many items, or `/swarm` ONLY for large multi-part Phase 2/3 builds (always warning me about 5-hour quota impact before using `/swarm` or `/goal`).
  - Suggest `/boost` ONLY for a single deeply tricky bug or high-stakes task (warning me about higher quota use).
  - Suggest installing/using a relevant skill from `FUTURE_ROADMAP.md` Section 4 (e.g., `webapp-testing`, `emil-design-eng`, `threejs-skills`, `hyperframes`, `watch`) only when the current task actually needs it.
