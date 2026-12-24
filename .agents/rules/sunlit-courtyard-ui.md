---
trigger: model_decision
description: Sunlit Courtyard UI design system, light/dark theme styling, button hover/press states, botanical overlays, headers, and visual hierarchy across all Salat Journey screens (Focus Mode, Home, Library, Play/Games, Profile)
---

# Sunlit Courtyard UI & Workflow Rules

1. **Primary Button Hover & Press States:**
   - Never swap primary buttons to `var(--color-primary-container)` on `:hover` (causes neon jumps on Emerald/Lavender and washed-out contrast on Sage & Peach).
   - Keep `var(--color-primary)` at rest. On `:hover` (wrapped in `@media (hover: hover) and (pointer: fine)` so mobile never gets stuck hovered), darken **only** the background using `color-mix(in srgb, var(--color-primary) 88%, black)` so white icons and text stay crisp.
   - On `:active`, use `background: color-mix(in srgb, var(--color-primary) 82%, black)` and `transform: scale(0.985)` for a calm, grounded press feel.

2. **Sunlit Courtyard Light-Theme Atmosphere:**
   - Never add yellow-cream washes or `conic-gradient` sunray stripes.
   - Use a clean theme canvas (`var(--color-background)`, or `#F2F5F0` on Sage & Peach and `#F5F2EA` on Emerald) plus one single ultra-soft pure-white top-right (`100% 0%`) radial luminance gradient behind `multiply` botanical PNG overlays.
   - Serve the 4 active botanical PNGs from `public/courtyard-leaves/` prefixed with `import.meta.env.BASE_URL` (URL-encoded spaces): `olive tree leaves.png` (`emerald`), `date leaves.png` (`pastel` / custom light fallback), `figs tree leaves.png` (`lavender`), `pomegranete leaves.png` (`rosewood`). Cleanly hide overlays and light-theme sun glows based on the **app's active dark theme** (not only `@media (prefers-color-scheme: dark)`).

3. **Control Hierarchy & Headers:**
   - Elevated hero controls (e.g., the main Audio Bar) use borderless soft-white surfaces (`var(--color-surface-container-lowest)`) with a subtle theme-tinted shadow (`0 6px 20px color-mix(...)`).
   - Locked or secondary icon controls (e.g., `Listen 3 times to unlock`, `ⓘ`) are flat and quietly recessed (`color-mix(in srgb, var(--color-primary) 8%, transparent)`, no border, no drop shadow).
   - Focus Mode headers stay permanently transparent in normal flow (`position: relative; background: transparent; backdrop-filter: none; border: none; box-shadow: none;`) rather than snapping into a solid frosted bar on scroll.

4. **Plan-Before-Edit Workflow:**
   - Whenever the user asks for a plan first, never edit any files until the user explicitly approves the plan.
