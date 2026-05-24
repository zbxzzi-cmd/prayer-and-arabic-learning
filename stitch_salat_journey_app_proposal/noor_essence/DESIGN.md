# Design System Specification: A Journey of Tranquility

## 1. Overview & Creative North Star
The Creative North Star for this design system is **"The Sacred Manuscript."** 

We are moving away from the "app-as-a-utility" look and toward "app-as-an-experience." This system treats the digital screen like a modern, premium editorial layout—think of a high-end coffee table book or a contemporary art gallery dedicated to Islamic heritage. 

To achieve this, we reject the rigid, boxed-in nature of standard mobile frameworks. We embrace **intentional asymmetry**, where text may overlap subtle organic shapes, and **tonal depth**, where elements breathe through white space rather than lines. The goal is to induce a state of *khushu* (devout focus) through a UI that feels quiet, expensive, and deeply spiritual.

---

## 2. Colors: The Palette of Devotion
Our colors are not just functional; they are atmospheric. We use a "Deep Emerald" for authority, "Soft Cream" for comfort, and "Radiant Gold" for moments of enlightenment.

### The "No-Line" Rule
**Explicit Instruction:** Do not use 1px solid borders to define sections. 
Boundaries must be created through background color shifts. For example, a card should be `surface-container-lowest` sitting on a `surface` background. The transition between the two is the "border." This creates a seamless, infinite feel that mimics the continuity of a spiritual journey.

### Surface Hierarchy & Nesting
Treat the UI as a series of layered fine papers.
- **Base Layer:** `surface` (#fbf9f5).
- **Secondary Sectioning:** `surface-container-low` (#f5f3ef).
- **Interactive Cards:** `surface-container-lowest` (#ffffff).
- **Active/Highlighted Areas:** `surface-container-highest` (#e4e2de).

### The "Glass & Gradient" Rule
To avoid a "flat" corporate look, use glassmorphism for floating navigation bars or prayer time overlays. Use `surface` at 80% opacity with a `20px` backdrop-blur. 
For primary CTAs (e.g., "Start Lesson"), apply a subtle linear gradient from `primary` (#003325) to `primary-container` (#024c39) at a 135-degree angle. This adds "soul" and a jewel-like quality to the interface.

---

## 3. Typography: The Editorial Voice
We use a high-contrast scale to create an editorial hierarchy.

- **Display (Manrope):** Large, airy, and sophisticated. Use `display-lg` (3.5rem) for prayer times or chapter titles to create a sense of scale and awe.
- **Headline (Manrope):** Strong and authoritative. Used for lesson headings.
- **Body & Labels (Inter):** Chosen for its exceptional legibility. At `body-md` (0.875rem), Inter ensures that even long-form tafsir (exegesis) remains readable without eye strain.
- **Arabic Script (Naskh):** Must be set 20-30% larger than the English counterpart to maintain visual weight parity. Ensure generous line-height (`leading-loose`) to allow the diacritics (harakat) room to breathe.

---

## 4. Elevation & Depth: Tonal Layering
Traditional shadows are too heavy for a spiritual app. We use **Ambient Light** principles.

- **The Layering Principle:** Depth is achieved by stacking. A `surface-container-lowest` card placed on a `surface-container-low` background creates a natural, soft lift.
- **Ambient Shadows:** For floating elements (like a "Zakat Calculator" modal), use an extra-diffused shadow: `0 20px 40px rgba(43, 105, 84, 0.06)`. Note the use of a tinted shadow (using the `surface-tint` hue) rather than a neutral grey.
- **The "Ghost Border" Fallback:** If a border is required for accessibility, use `outline-variant` (#bfc9c5) at **15% opacity**. It should be felt, not seen.

---

## 5. Components: Functional Elegance

### Buttons
- **Primary:** Gradient fill (`primary` to `primary-container`), `xl` (1.5rem) rounded corners. Text in `on-primary`.
- **Secondary:** `surface-container-highest` fill with `secondary` (Gold) text. No border.
- **Tertiary:** Purely typographic using `label-md`, with a `secondary` color.

### Cards & Lists
- **Rule:** Forbid divider lines. 
- **Execution:** Separate list items using `spacing-4` (1.4rem) of vertical white space. If items must be grouped, use a subtle background shift to `surface-container-low`.
- **Shape:** All cards must use `lg` (1rem) or `xl` (1.5rem) corner radius to evoke softness.

### Input Fields
- **Style:** Understated. Use `surface-container-lowest` for the field background with a soft `md` (0.75rem) corner radius. 
- **Focus State:** Instead of a heavy border, use a 2px `secondary` (Gold) underline or a soft `primary` outer glow.

### Specialized Component: The Progress "Halo"
For prayer tracking or lesson completion, use a circular "Halo" progress indicator using the `secondary` (Gold) color with a subtle outer glow to signify "light" and achievement.

---

## 6. Do's and Don'ts

### Do
- **Do** use generous white space (Scale `12` and `16`) to separate major learning modules.
- **Do** use the `secondary` (Gold) color sparingly—only for moments of success, key icons, or "Aha!" moments in learning.
- **Do** ensure the Arabic text is always vertically centered relative to English text in the same row.

### Don't
- **Don't** use pure black (#000000) for text. Use `on-surface` (#1b1c1a) to maintain a soft, organic feel.
- **Don't** use "harsh" animations. All transitions should be slow and easing (e.g., `cubic-bezier(0.4, 0, 0.2, 1)`).
- **Don't** use standard Material Design icons. Use "Thin" or "Light" weight stroke icons to match the elegance of the typography.
- **Don't** use 100% opaque borders. Refer to the "Ghost Border" rule.

---

## 7. Spacing & Rhythm
The spacing scale is built on a `0.35rem` base to create a non-standard, rhythmic flow.
- Use `spacing-10` (3.5rem) for page margins to create a "contained" manuscript feel.
- Use `spacing-3` (1rem) for internal component padding.
- Use `spacing-24` (8.5rem) to separate major thematic sections, allowing the user's mind to rest before moving to the next lesson.