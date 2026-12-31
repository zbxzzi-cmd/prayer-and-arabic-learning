---
trigger: model_decision
description: Sunlit Courtyard UI design system, light/dark theme styling, button hover/press states, botanical overlays, headers, and visual hierarchy across all Salat Journey screens (Focus Mode, Home, Library, Play/Games, Profile)
---

# Salat Journey — Master UI/UX Architecture & Design Spec (`sunlit-courtyard-ui.md`)

> **Single Source of Truth** for Step 3 UI/UX Overhaul (Waves 1–3).
> Any AI agent or developer working on UI in this repository MUST read and follow this document strictly, including the **Retired / Do Not Use** section below.

---

## 1. Product Context & Core Visual Philosophy

* **App:** **Salat Journey** — an offline-first, mobile-first (`390×844` primary target; iOS Safari, Android Chrome, Desktop) Progressive Web App (React 19, Vite 7, Express, `vite-plugin-pwa`) teaching new Muslims and reverts how to pray Salat from scratch.
* **Fiqh & Posture Accuracy:**
  * Supports **Simple (Wajib)** and **Full (Recommended)** curriculum modes across 8 chronological sections:
    1. `Takbiratul Ihram` — Opening phrase to begin prayer
    2. `Surah Al-Fatiha` — The Opening Chapter · 7 Verses
    3. `Surah Al-Ikhlas` — Chapter of Pure Sincerity · 4 Verses
    4. `Rukoo` — Bowing in humility
    5. `Sujood` — Prostration of closeness
    6. `Tashahhud` — Testimony of faith while seated
    7. `Tasbeehat` — Glorification in Rak'ah 3 & 4
    8. `Tasleem (Salam)` — Concluding greetings of peace
  * Prayer posture illustrations follow authentic **Ja'fari** alignment (e.g., arms resting naturally straight by the sides during Qiyam, modest circular clay *turbah* on the prayer mat).
* **Core Philosophy — "Scenic Landmarks, Quiet Workspaces":**
  * **Arrival, Navigation & Discovery screens** (`Home`, `Learn`, `Library`, `Welcome/Auth`, `Celebrations`) carry artisanal, hand-painted ink-and-watercolor nature motifs on warm parchment cream.
  * **Focus & Study Workspaces** (`Prayer Sanctuary`, `Pronunciation Lab`, `Flashcards`, `Match`, `Word Mastery`, `Guided Memorization`) stay ultra-clean, calm, high-contrast, and editorial—inspired by *Apple Journal* and *Pillars*—so Arabic script and *harakaat/tashkeel* remain effortless to read.
* **The "Melted" Watercolor Mandate:**
  * Every illustration (botanical branches, chapter vignettes, prayer posture illustrations) MUST have a **transparent background with soft, feathered edges** that dissolve directly into the warm parchment/card surface.
  * Render illustrations with `object-fit: contain`, **zero rectangular borders, zero box shadows, and zero tinted background frames** around the image itself.
* **Cohesive, Never Copy-Paste:**
  * Each tab plays a distinct architectural role inside the same visual world—never stamp the same layout metaphor across multiple tabs.

---

## 2. Strictly Retired / Do Not Use (Anti-Regression Guardrails)

Do **NOT** propose, build, or reintroduce any of the following discarded ideas:
* ❌ **NO stepping stones** or winding stone garden paths on the Journey Map.
* ❌ **NO arch alcoves, stone staircases, or fantasy/RPG game maps.**
* ❌ **NO OS emojis** (`🎧`, `📖`, `🧠`, `🔥`, `✨`, Brother/Sister emojis, `POSTURE_ICONS` emojis) anywhere in the UI. Use thin monochrome/duotone theme-tinted SVG line icons exclusively.
* ❌ **NO Prayer Times clock dashboard** (do not add Fajr/Dhuhr/Asr/Maghrib/Isha live clock tables—this is a Salat *learning* app).
* ❌ **NO fake/insincere gamification** (remove the bloated `0 Day Streak` / *"top 5% of students"* Home card and broken `0/3` progress ring).
* ❌ **NO cramped 3-tab prayer selector** (`Fajr | Maghrib | Dhuhr/Asr/Isha`) that puts Maghrib out of chronological order or wraps awkwardly at `390px`.
* ❌ **NO heavy stacked double-bordered pill toggles** where minimalist underlined text switchers (`Simple (Wajib) | Full`, `Scroll | Focus`) belong.
* ❌ **NO dark-overlay pop-up modals** for `Create Account` or `Sign In`.
* ❌ **NO floating burgundy microphone button** overlapping text or cards on Home.
* ❌ **NO heavy GIFs** for botanical/swaying animations (use lightweight layered transparent PNGs/SVGs + CSS animations or CSS `mask-image` reveals).

---

## 3. Typography, Icons & Theme Token System

### Typography (`--font-display`, `--font-body`, `--font-arabic`)
* **Editorial Display Serif (`--font-display`) — 100% Offline Bundled via `@fontsource`:**
  * Install **both** packages locally via `npm` (Latin subset only) during Wave 1 for live side-by-side testing:
    * `@fontsource/newsreader` (weights `400`, `500`, `600`) — **default**.
    * `@fontsource/cormorant-garamond` (weights `500`, `600` — intentionally skipping `400` so strokes never look faint on mobile screens).
  * Include a **temporary Superadmin-only** `Newsreader | Cormorant` quick-toggle inside Prayer Sanctuary's `Aa` popover to compare both serifs directly next to live `Amiri` Arabic. Once the final serif is chosen, uninstall the unused package to keep the offline PWA bundle lean.
* **UI Controls & Body (`--font-body` / `--font-headline`):** Keep `Inter` / `Manrope` for crisp small labels, controls, and transliteration.
* **Arabic Script (`--font-arabic`):** Keep `Amiri` large, high-contrast, and completely unobstructed by background art so *tashkeel* stays razor-sharp.
* **App-Wide Serif vs. Sans-Serif Rule:** **Prayer Sanctuary verse cards** keep the all-serif book feel (`--font-display` on posture/Surah titles, transliteration, and italic translation alongside `Amiri` Arabic, with sans-serif only on UI chrome/buttons), while the **rest of the app** (`Learn`, `Library`, `Activity Hub`, `Profile`, `Home`, sheets) uses **Editorial Serif (`--font-display`) strictly for headings/section titles** paired with **clean sans-serif (`Inter`/`Manrope`) for subtitles, body text, buttons, and labels**.

### Multi-Theme Preservation & Botanical Mapping
* **Preserve every existing theme** in `ThemeSwitcher.jsx` and `src/index.css`:
  * Built-in presets (`emerald`, `lavender`, `rosewood`, `pastel`) + user-created custom themes in `localStorage` (`app-custom-themes` via `buildCustomVars`) + `isBackgroundDark()` dark-surface detection.
* **Unified CSS Tokens:** Replace hardcoded colors across tabs with shared CSS variables (`--bg-canvas`, `--bg-card`, `--text-primary`, `--text-muted`, `--accent-primary`, `--accent-gold`, `--accent-success`, `--border-hairline`) so switching themes updates headers, underlines, progress bars, active highlights, waves, and botanical motifs everywhere automatically.
* **Signature Artisanal Palettes & Botanical Families:**
  * **Pomegranate Courtyard** (`#FAF6F0` parchment, `#FFFDF9` card, `#7E3535` burgundy, `#D4A359` sunlit gold, `#4F7256` sage) — *Pomegranate branch & blossoms (including open-fruit variants)*.
  * **Olive Grove** (`#F7F6F0` limestone, `#FFFDF9` card, `#3F5A45` deep olive, `#C89B54` ochre gold) — *Olive branch*.
  * **Warm Fig & Sand** (`#FBF7F2` cream, `#FFFEFA` card, `#5D3754` plum-fig, `#D19D52` honey gold) — *Fig branch*.
  * **Date Palm** *(planned botanical theme)* — *Date palm frond & dates*.

### Technical Implementation Guardrails (Sunlit Courtyard Surface & Touch Interactions)
* **Primary Button Hover & Press States:**
  * Never swap primary buttons to `var(--color-primary-container)` on `:hover`.
  * Keep `var(--color-primary)` at rest. On `:hover` (wrapped in `@media (hover: hover) and (pointer: fine)` so mobile never gets stuck hovered), darken **only** the background using `color-mix(in srgb, var(--color-primary) 88%, black)` so white icons and text stay crisp.
  * On `:active`, use `background: color-mix(in srgb, var(--color-primary) 82%, black)` and `transform: scale(0.985)` for a calm, grounded press feel.
* **Sunlit Courtyard Light-Theme Atmosphere:**
  * Never add yellow-cream washes or `conic-gradient` sunray stripes.
  * Use a clean theme canvas (`var(--color-background)`) plus one single ultra-soft pure-white top-right (`100% 0%`) radial luminance gradient behind `multiply` botanical PNG overlays.
  * Serve the 4 active botanical PNGs from `public/courtyard-leaves/` prefixed with `import.meta.env.BASE_URL` (URL-encoded spaces): `olive tree leaves.png` (`emerald`), `date leaves.png` (`pastel` / custom light fallback), `figs tree leaves.png` (`lavender`), `pomegranete leaves.png` (`rosewood`). Cleanly hide overlays and light-theme sun glows based on the **app's active dark theme** (not only `@media (prefers-color-scheme: dark)`).
* **Control Hierarchy & Headers:**
  * Elevated hero controls (e.g., the main Audio Bar) use borderless soft-white surfaces (`var(--color-surface-container-lowest)`) with a subtle theme-tinted shadow.
  * Locked or secondary icon controls are flat and quietly recessed (`color-mix(in srgb, var(--color-primary) 8%, transparent)`, no border, no drop shadow).
  * Focus Mode headers stay permanently transparent in normal flow (`position: relative; background: transparent; backdrop-filter: none; border: none; box-shadow: none;`) rather than snapping into a solid frosted bar on scroll.
* **Plan-Before-Edit Workflow:** Whenever the user asks for a plan first, never edit any files until the user explicitly approves the plan.

---

## 4. Room-by-Room Screen Architecture

| App Area / Tab | Signature Visual Metaphor | Core Role & Key Elements |
| :--- | :--- | :--- |
| **Prayer Sanctuary** (`FollowAlongPrayer`) | **Editorial Teleprompter** (Soft courtyard outer canvas, 100% clean cards) | Full-screen hands-free prayer tool (`Scroll Guide` grouped posture cards + `Focus Mode`), editorial serif headings, slim docked bottom playback bar, `Aa`/`ع` top popovers, reusable 5-prayer bottom sheet, melted transparent posture art, thin monochrome line icons. |
| **`Learn` Tab** (Journey Map) | **Living Botanical Branch** (Outline → Watercolor bloom) | Functional 8-section roadmap. Clean typographic chapter list on left/center; vertical botanical branch in right margin that fills with watercolor pigment & fruit as sections are completed; underlined `Simple (Wajib) \| Full` switcher; `Continue` CTA + `Follow-Along Prayer` trigger opening `PrayerPickerSheet`. |
| **Activity Hub** (Inside a Section) | **Watercolor Vignette Hero + Quiet Sanctuary Cards** | Unique melted watercolor vignette per chapter on top (sunrise, pomegranate bloom, calm lake, olive sprig, shaded prayer mat, lantern, tasbih, terracotta pot) + serif title + primary CTA; below, 3 subtly elevated `#FFFDF9` cards (`Pronunciation Lab`, `Meanings & Match`, `Guided Memorization`) with monochrome line icons and status badges fitting on one screen. |
| **`Library` Tab** (Guides & Reference) | **Rich Theme-Colored Wavy Header + Vignette List** | Bold theme-filled top header with gentle bottom wave & soft shadow (housing the *"Simple Mode vs. Full Mode"* fiqh explainer); melted watercolor list below (*Wudu Guide*, *8 Prayer Postures*, *Pronunciation Key*, *Duas*). Opening step-by-step guides (`Wudu`, `8 Postures`) uses **Numbered Vertical Timeline Cards** (`1 → 2 → 3 → 4` hairline connector + melted thumbnail). |
| **`Profile` Tab** ("My Account") | **Rich Wavy Hero + Compact 3-Stat Row + Grouped List** | Reuses the theme-colored wavy top header with hero avatar + direct `Edit` badge (deleting the redundant "Your Avatar" card), 1 sleek 3-column horizontal stat strip (`Total Hasanat` \| `Day Streak` \| `Sections Mastered`), and clean iOS-style grouped settings rows (`Learning Level`, `Recitation Voice` Brother/Sister with line icons, `Prayer Mode`, `Change Password`, `Sign Out`). Signed-out state shows a calm invitation card (no empty `0` stat cards). |
| **Focus Study Modes** (`Pronunciation Lab`, `Flashcards`, `Match`, `Word Mastery`, `Guided Repetition`) | **Quiet Manuscript** | High-contrast warm paper cards, zero decorative background behind Arabic script or quiz tiles. Word Mastery active quiz hides `Level 1/2` switcher & disclaimer into 1 sleek top bar (`← Rounds` \| `Round 1` \| `EN ↔ AR`); Round Picker allows 1 faint low-opacity botanical sprig in the open bottom margin (`pointer-events: none`). |
| **`Home` Tab** *(Wave 3)* | **2.5D Watercolor Courtyard Hub** | Inviting full-bleed hand-painted watercolor courtyard matching the fine ink-and-watercolor vignette style (layered transparent branches with gentle CSS breeze sway + sunbeam drift + tappable landmarks routing to *Follow-Along*, *Learn*, *Library/Wudu*, *Play*) plus an unobtrusive 1-tap `Continue · [Section] →` pill for returning users. |
| **Welcome & Full-Page Auth** *(Wave 3)* | **Shaded Tree & Prayer Mat Sanctuary** | Full-page Welcome, `Create Account`, and `Sign In` (no pop-up modals). Clean white/lightly tinted backdrop fading into watercolor grass at bottom, active theme's tree gently swaying on the left or right edge (CSS-animated layers, no GIF), warm sun, and prayer mat in the shade. Create Account puts the swaying canopy across top ~25–30% above a clean form so mobile keyboards never bury the art; Sign In stays ultra-clean with a single corner sprig. |

---

## 5. Phased Implementation Roadmap (Step 3 Waves)

### Wave 1 — Prayer Sanctuary Overhaul + Shared Editorial Foundation + 3 Mobile Fixes *(ACTIVE)*
1. **Shared Font Foundation:**
   * Bundle `@fontsource/newsreader` (`400`, `500`, `600`) and `@fontsource/cormorant-garamond` (`500`, `600`) locally; set `--font-display` default to `Newsreader`.
   * Add temporary **Superadmin-only** `Newsreader | Cormorant` toggle at the bottom of `FollowAlongPrayer`'s `Aa` popover.
2. **Prayer Sanctuary (`FollowAlongPrayer`) Overhaul (`390×844`):**
   * **Editorial Typography & Theme-Token Polish:**
     * Apply `--font-display` (editorial serif) to **prayer titles, posture headings, and Surah/section labels** inside Prayer Sanctuary; keep UI controls in clean sans-serif (`Inter`/`Manrope`) and keep `Amiri` Arabic large, crisp, and untouched.
     * **Zero OS emojis** anywhere inside Prayer Sanctuary (remove unused `POSTURE_ICONS` emoji definitions too); use **thin monochrome SVG line icons** exclusively.
     * Drive 100% of accents, active karaoke highlights, borders, and progress indicators via shared CSS theme variables (respecting `isBackgroundDark()` on custom dark themes) so switching themes updates Prayer Sanctuary automatically.
   * **Outer Canvas Atmosphere (Cards Stay 100% Clean):**
     * Reuse `LearningView`'s subtle Sunlit Courtyard light-theme outer canvas (theme background + gentle top-right luminance + faint top-right corner leaf shadow from `public/courtyard-leaves/`, strictly `pointer-events: none` and auto-hidden on dark themes).
     * Keep the **interior of all Scroll Guide and Focus Mode cards completely solid, high-contrast, and free of decorative foliage** for effortless legibility from 3–5 feet away.
   * **Hide Global App Chrome:** Hide `TopNavBar`, `SideNavBar`, and `BottomNavBar` while inside Prayer Sanctuary (matching `LearningView` focus behavior) so Focus Mode never clips translations.
   * **Slim Docked Bottom Playback Bar (`~56px`):** Replace the blocking 3-row sticky box with a single sleek horizontal bar anchored cleanly at the bottom (`[ ⏮   ▶ Start Follow-Along   ⏭ ]`) with a thin progress line across its top edge. Never overlaps cards while scrolling.
   * **Decluttered Top Bar + Floating Popovers:**
     * Row 1: `←` Back + borderless `Fajr · 2 rak'ahs ▾` (with `2 rak'ahs` in primary dark ink, auto-hiding smoothly in place during Focus Mode playback) on the left | **`Aa`** & **`ع`** buttons on the right.
     * Row 2: Centered underlined **`Scroll | Focus`** tabs with a whisper-thin bottom hairline.
     * `Aa` popover holds `Arabic`, `Transliteration`, `Translation` checkboxes + `-`/`+` size controls, **`Reading order`** (`Arabic first | Transliteration first`, defaulting to `Arabic first`), and the temporary Superadmin `Newsreader | Cormorant` toggle. `ع` popover holds interactive `Pronunciation Key`. Opening one closes the other; outside tap dismisses.
   * **Reusable `PrayerPickerSheet` Component:**
     * Lists all **5 daily prayers in chronological dawn-to-night order** with plain-English time cues (`Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha`), mapping `Dhuhr`, `Asr`, and `Isha` directly to the existing 4-rak'ah step/audio engine.
     * Uses airy white hairline-divided rows, a flat hairline-separated *"New to the 5 daily prayers?"* button, and a dedicated sticky-header *"Five Quiet Meetings With Allah"* guide view.
   * **Melted, Borderless Posture Frames:**
     * Remove hard borders, `border-radius` boxes, drop shadows, **tinted backgrounds**, and `object-fit: cover` from `.posture-dropbox.has-image`; use `object-fit: contain` + a gentle 4-edge rectangular feathered CSS mask (`13%` edge fade, WebKit + standard) so transparent or rectangular scenes dissolve cleanly into light and dark cards without clipping the *turbah*.
     * Give `Closing Takbir (Optional 3×)` its own independent `closing_takbir` posture image slot.
     * Preserve Superadmin drag-and-drop upload and trash/delete controls cleanly (no native `title` tooltips); keep non-superadmin views spotless.
   * **Scroll Guide — Grouped Posture Cards, Verse Tap & Active Highlight:**
     * **Standing (Qiyam, Rak'ah 1 & 2):** One unified Standing card with the standing visual pinned at the top and clean **Surah Al-Fatiha** → **Surah Al-Ikhlas** sub-headers inside; every verse remains an individually tappable, karaoke-highlighted, auto-scrolling row.
     * **Multi-line Postures:** Apply the same clean single-card grouping to **Ruku'**, **Sujood**, **Tashahhud**, and **Tasleem**.
     * **Transitions:** Keep **Takbiratul Ihram**, **Rising from Ruku'** (*Sami'Allahu liman hamidah*), and **Sitting between the two Sujoods** with their own full cards and posture visuals. Mid-prayer **Allahu Akbar** transitions render with standard Scroll Guide posture image sizing and vertically stacked recitation matching the active reading order (`"Allah is Greater than anything we can imagine"`).
     * **Transliteration-First Hierarchy & Quiet Active Highlight:** Use `--font-display` on both transliteration and translation (regular/medium weights), with transliteration as the largest, most prominent line and `Amiri` Arabic visibly smaller with generous `line-height` so *harakaat* never clip. Highlight the active verse with `100%` contrast + a tiny `6px` theme dot (zero inner box/border and zero `X / 53` counter pills), dimming inactive rows to `~55%` opacity while playing and `~78%` when paused.
   * **Focus Mode — Hands-Free Prayer Teleprompter:**
     * Full-height card with pinned posture meta bar + `1px` hairline divider (`Standing` / `Raka'at X · Seated` etc., no `X / 53` counter pill), chapter-opener Surah titles (`Surah Al-Fatiha`, `Surah Al-Ikhlas`) on Verse 1 only, enlarged posture illustration (`max-height: 230px`), and recitation synced to `Reading order`.
   * **Rak'ah 3 & 4 Choice Flow (`Tasbihat 1×`, `Tasbihat 3×`, `Al-Fatiha`):**
     * One-time `Rak3ChoiceSheet` on first 3- or 4-rak'ah prayer (`Maghrib`, `Dhuhr`, `Asr`, `Isha`; never on `Fajr`), synced in `localStorage` via `PrayerModeService` across `Aa` and the inline underlined switcher on Rak'ah 3 & 4 Standing cards (auto-hidden during Focus Mode playback).
     * All 3 options render in full (no shorthand placeholders): 7 full Al-Fatiha verses, 1 full Tasbihat, or 3 sequential Tasbihat rows (`1st`, `2nd`, `3rd`).
3. **3 Pre-Existing Mobile Cleanups (`390×844`):**
   * Fix the `~5px` horizontal `body` overflow (`overflow-x: clip` on `html` + fix non-wrapping `.journey-header` / `.cta-left` flex rows).
   * Fix the nested `<main className="focus-area">` inside `<main className="main-canvas">` in `GuidedRepetition.jsx`.
   * Eliminate the Card 1 sticky-bar overlap via the docked Prayer Sanctuary playback bar.
4. **Roadmap Update (`FUTURE_ROADMAP.md`):**
   * Log **"Animated Posture Transitions in Prayer Sanctuary Focus Mode"** under Phase 2/3.

---

### Wave 2 — Living Branch (`Learn`), Upgraded Activity Hub, Wavy-Header `Library` & `Profile`, Word Mastery & Icon Sweep
1. **Global Icon Sweep:** Replace every remaining OS emoji across the rest of the app with consistent thin monochrome/duotone SVG line icons driven by theme CSS variables.
2. **Living Botanical Branch (`Learn` / Journey Map):**
   * Serif `Salat Journey` heading, crisp underlined `Simple (Wajib) | Full` switcher, palette icon, compact `Continue · [Section]` CTA + slim `Follow-Along Prayer` row opening `PrayerPickerSheet`.
   * Clean editorial list of all 8 Salat sections on left/center + vertical Living Botanical Branch (`branch_outline.png` + `branch_painted.png` with CSS `mask-image` progress reveal) in right margin.
3. **Activity Hub Overhaul:** Melted chapter vignette hero + centered serif title + primary CTA + 3 subtly elevated `#FFFDF9` cards with monochrome line icons and status badges fitting on one phone screen.
4. **`Library` Tab (`GuidesTab`) Overhaul:** Theme-colored wavy header housing the *"Simple Mode vs. Full Mode"* explainer (including a note that raising hands on mid-prayer *Takbirs* is *mustahab*, while *Takbiratul Ihram* is *wajib*, plus a warm explanation of Rak'ah 3 & 4 options: `Tasbihat 1×`, `Tasbihat 3×`, or `Al-Fatiha`) + melted vignette list + **Numbered Vertical Timeline Cards** (`1 → 2 → 3 → 4`).
5. **`Profile` / "My Account" Overhaul:** Theme-colored wavy top hero + direct `Edit` badge + 1 compact 3-column stat strip + iOS-style grouped settings list.
6. **Word Mastery (`Level 2`) Cleanup:** Hide `Level 1 / Level 2` switcher during active quiz into 1 sleek row (`← Rounds` | `Round X` | `EN ↔ AR`) + tighten Round Picker + faint bottom-margin sprig (`pointer-events: none`).

---

### Wave 3 — 2.5D Watercolor Courtyard `Home` & Full-Page Scenic Auth
1. **`Home` Tab:** Full-bleed hand-painted watercolor courtyard with layered CSS-swaying branches, soft sunbeam drift, quiet tappable landmarks, and unobtrusive `Continue · [Section] →` quick-resume pill.
2. **Full-Page Welcome, `Create Account` & `Sign In`:** Full-page scenic views replacing dark-overlay pop-up modals (no GIFs, keyboard-safe on mobile, no Brother/Sister OS emojis). Onboarding captures the user's **Learning Level** (*Starting from Scratch*, *Knows Some Basics*, *Already Praying / Polishing*) so defaults and helper copy adapt automatically (e.g., beginners default to Simple Mode + `Tasbihat 1×` with brief plain-English hints, while experienced learners get Full Mode + `Tasbihat 3×` with streamlined labels).

---

## 6. Asset Production & Offline PWA Standards

* **Asset Style Consistency:** All new illustrations must match the fine hand-inked botanical & watercolor pigment wash style of the existing chapter vignettes (transparent/feathered edges, zero hard boxes).
* **Lightweight Offline Caching:** Compress all transparent PNGs/WebPs tightly (target `<80–150 KB`) so `vite-plugin-pwa` caches them reliably offline.
* **Pointer & Readability Rule:** Every decorative botanical layer or background wash MUST use `pointer-events: none` and `user-select: none`, and MUST NEVER sit behind Arabic script, *harakaat/tashkeel*, or small Match/Word Mastery tiles.

---

## 7. Untouchable Engineering Guardrails (100% Off-Limits Across All Waves)

* `src/services/AudioAnalysisService.js`
* ONNX / Wav2Vec2 workers & phoneme scoring thresholds
* `wavRecorder.js`
* All 11 Golden Tests (must continue passing)
* `phrases.json` audio/chunk logic
* `server/users_store.json`
* `FollowAlongPrayer.jsx`'s existing `new Audio()` playback ref & timing engine (keep playback behavior intact during Wave 1 layout overhaul)

---

## 8. Voice & Copywriting Rules (All Waves)

* **Warm, Human & Encouraging Tone:** Write like a kind, encouraging friend or gentle teacher welcoming a beginner—never like a dry textbook, a corporate SaaS app, or a rigid list of obligations.
* **Warmth Through Phrasing, Not Punctuation Overload:** Convey encouragement through inviting, comforting word choice (e.g., *"Your midday reset"*, *"And here's the best part"*). Use exclamation marks naturally when a moment genuinely calls for warmth, relief, or celebration (typically 1–2 per screen/sheet max—never spam them).
* **Minimal Em-Dashes (Anti-AI Tell):** Avoid em-dashes (`—`) by default. Prefer clean periods, commas, colons, or middots (`·`) in titles and labels. Only use an em-dash when it is genuinely the strongest grammatical choice, and never stack multiple em-dashes on the same screen.
* **Plain-Spoken & Reassuring:** Keep fiqh and prayer explanations simple, warm, and reassuring so new learners never feel overwhelmed.
* **Terminology & Transliteration Rule:** UI labels always use **`Rik'a` / `Rik'as`** (e.g., `2 rik'as`, `Rik'a 1`, `Rik'as 3 & 4`), while **`3`** is reserved exclusively for actual Arabic recitations and dhikr names (e.g., `Tasbihat al-Arba3a`, `3alameen`, `aq3ud`).
