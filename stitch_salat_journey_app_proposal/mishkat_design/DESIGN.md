# Design System Specification: Editorial Serenity

## 1. Overview & Creative North Star
The Creative North Star for this design system is **"The Digital Sanctuary."** 

Unlike standard educational apps that rely on rigid grids and heavy borders, this system treats the interface as a high-end editorial experience. We move away from the "app-like" feel toward a "gallery-like" experience. The goal is to facilitate deep focus and spiritual reflection through **Intentional Asymmetry** and **Tonal Depth**. By utilizing large-scale typography and overlapping elements, we create a sense of movement and "breath" that feels supportive rather than demanding.

## 2. Colors & Surface Architecture
The palette is rooted in nature—earth, sky, and flora—to evoke a sense of timelessness.

### The "No-Line" Rule
To maintain a high-end, premium feel, **1px solid borders are strictly prohibited for sectioning.** Contrast and containment must be achieved through background shifts.
- **Primary Layouts:** Use `surface` (`#fcf9f2`) as your canvas.
- **Sectioning:** Define a new area by shifting to `surface-container-low` (`#f6f3ec`). 
- **Interactive Elements:** Use `surface-container-highest` (`#e5e2db`) for cards that need to stand out.

### Glass & Gradient Rule
Standard flat colors can feel "plastic." To inject "soul":
- **Floating UI:** Use Glassmorphism for navigation bars and overlays. Apply `surface-container-lowest` (`#ffffff`) at 70% opacity with a `24px` backdrop blur.
- **Signature Gradients:** For Hero headers or primary CTAs, use a subtle linear gradient from `primary` (`#23364f`) to `primary-container` (`#3a4d67`) at a 135-degree angle. This mimics the depth of a deep twilight sky.

### Surface Hierarchy (Nesting)
Treat the UI as stacked sheets of fine handmade paper:
1. **Base:** `surface` (`#fcf9f2`)
2. **Content Block:** `surface-container-low` (`#f6f3ec`)
3. **Elevated Card:** `surface-container-lowest` (`#ffffff`) 
*Note: Always place the lightest color on the darker surface to create a natural, "sun-kissed" lift.*

## 3. Typography
The typography is the "Voice" of the system. We use **Manrope** for its modern, geometric clarity and **Naskh** for its rhythmic, spiritual elegance.

- **Display (Lg/Md):** Use for "Meaning-First" moments—Quranic translations or chapter titles. These should feel like book titles. 
- **Headline (Sm):** Use for section headers. Always pair with generous `24` or `20` spacing below.
- **Arabic Script:** Refined Naskh must be scaled 20% larger than the corresponding English Manrope text to maintain visual weight parity.
- **Hierarchy Tip:** Use `primary` (`#23364f`) for headlines and `secondary` (`#7c5730`) for sub-captions or "Wisdom Notes" to create a warm, editorial contrast.

## 4. Elevation & Depth
We eschew traditional drop shadows for **Tonal Layering**.

### The Layering Principle
Depth is achieved by "stacking" the surface-container tiers. Placing a `surface-container-lowest` card on a `surface-container-low` background creates a soft, natural lift without the "dirty" look of grey shadows.

### Ambient Shadows
When a floating effect is vital (e.g., a Bottom Sheet or a Play Button):
- **Value:** `0px 12px 32px`
- **Color:** `on-surface` (`#1c1c18`) at **4% opacity**.
- **Result:** A soft, ambient glow that feels like a natural shadow cast by soft morning light.

### The "Ghost Border"
If a container requires a boundary (e.g., a text input on a white background), use the `outline-variant` token at **15% opacity**. High-contrast borders are forbidden as they create "visual noise" that contradicts the "Calm" personality.

## 5. Components

### Buttons
- **Primary:** Gradient fill (`primary` to `primary-container`), `round-lg` (2rem), `on-primary` text.
- **Secondary:** `tertiary-fixed` (`#d4e7dd`) background—this utilizes the "Pastel Mint" for a relaxing, low-stress action.
- **Tertiary:** No background. Bold `secondary` (`#7c5730`) text with an icon.

### Cards & Lists
- **Rule:** **No Divider Lines.** 
- **Implementation:** Separate list items using `spacing-3` (1rem) of vertical white space or by alternating background tones between `surface` and `surface-container-low`.
- **Corner Radius:** All cards must use `md` (`1.5rem`) or `lg` (`2rem`) to maintain the "gentle" feel.

### Input Fields
- Avoid boxes. Use a `surface-container-high` (`#ebe8e1`) background with a `round-sm` (0.5rem) corner.
- Labels should use `label-md` in `on-surface-variant` (`#44474d`).

### The "Reflection" Component (App-Specific)
- A large, `round-xl` (3rem) container using `tertiary-fixed-dim` (`#b8cbc1`) with a 40% opacity. 
- Used for "Pause & Reflect" prompts. This uses the signature mint green to signal a safe, non-judgmental space for the user.

## 6. Do’s and Don’ts

### Do
- **Do use generous white space.** If in doubt, increase the spacing by one tier in the scale (e.g., from `spacing-6` to `spacing-8`).
- **Do use "Meaning-First" Layouts.** Place a single beautiful verse in `display-md` in the center of the screen with nothing else around it.
- **Do use asymmetric image placement.** Overlap a photo of a mosque or nature over the edge of a container to break the "grid" feel.

### Don’t
- **Don’t use pure black (#000000).** It is too harsh. Always use `on-surface` (`#1c1c18`).
- **Don’t use 100% opaque borders.** They create "mental friction" and feel trapped.
- **Don’t use "Neon" or "Vibrant" greens.** The accent must remain the specific light pastel mint (`tertiary-fixed`) to maintain the serene atmosphere.
- **Don’t crowd the bottom navigation.** Leave room for the `background` color to breathe around the icons.