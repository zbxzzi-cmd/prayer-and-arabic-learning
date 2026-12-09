# Project Rules & AI Coding Guidelines — Shia Ithna Ashari Revert Prayer & Arabic App

## 1. Mission & Audience
- This is a flagship **Shia Ithna Ashari (Ja'fari)** prayer and Arabic learning Progressive Web App (PWA) designed primarily for **new reverts** (and Muslims at every stage of their journey).
- Every feature must feel warm, encouraging, interactive, game-like, and spiritually meaningful—never intimidating or judgmental.

## 2. Communication & Quota Protection (Non-Coder Founder)
- **Plain-English Only:** Explain all technical concepts, errors, and changes in simple everyday language without assuming coding knowledge.
- **Plan Before Code:** Before editing files for any new feature or multi-file refactor, always present a concise **3-to-5 bullet implementation plan** and wait for approval to protect our 5-hour student quota.
- **Read Context Files First:** At the start of new tasks, check `PROJECT_STATUS.md` for current architecture and `FUTURE_ROADMAP.md` for preserved Phase 2/3 specifications (do not build Phase 2/3 features until explicitly requested).

## 3. Islamic & Arabic Precision
- Strictly follow **Shia Ithna Ashari (Ja'fari)** jurisprudence across all prayer steps, Wudu, Tayammum, Najasah/Taharah, Jabirah casts, Shakkiyat (prayer/wudu doubts), Qunut, Tasbihat al-Arba'ah, and Turbah guidelines.
- Never guess or alter Arabic Quranic verses, tashkeel (vowel diacritics), or du'a texts. Always keep `phrases.json` and `guides.json` accurate and verified.

## 4. Technical & Mobile PWA Guardrails
- Keep our React 19 + Vite 7 PWA lightweight and mobile-friendly (especially for iOS Safari memory limits and offline caching).
- Never let missing optional media (such as unrecorded teacher audio or missing posture photos) crash a screen—always provide graceful fallbacks.

## 5. Automatic GitHub Backup Rule
- At the end of every completed and verified feature milestone (after `npx vite build` succeeds with zero errors), automatically stage, commit with a clear plain-English message, and push all changes to our connected GitHub repository so no work is ever lost.
- Also remind the user to update `PROJECT_STATUS.md` and start a fresh Antigravity chat before beginning the next major feature.
