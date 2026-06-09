# Blaise Pascal Run Club — Design System

> A dawn running club for people who chase horizons — and the occasional departing 737.
> Warm, editorial, and built like a vintage field guide for aviators who run.

**Blaise Pascal** is a (fictional) running club with an abiding love of planes. The brand
borrows the romance of mid-century aviation — insignia roundels, departure boards, dashed
flight paths, instrument readouts — and grounds it in a warm, scholarly, paper-and-ink
editorial system. Think *Pensées* meets a pre-flight checklist.

This project is a **design system**: design tokens, reusable React components, foundation
specimen cards, and a 7-slide **deck template** (the primary deliverable).

---

## Sources & provenance

Designed **from scratch** — no codebase, Figma, or brand assets were provided. The brief was
a one-liner: *"a running company that likes planes,"* with a warm editorial aesthetic chosen
from reference swatches. Everything here is original to this project.

> ⚠️ **Substitutions to confirm** (see CAVEATS at bottom): all three typefaces are Google Fonts
> stand-ins, and the logo roundel + paper-plane marks are simple originals. Swap for licensed
> faces / a real logo when available.

---

## Content fundamentals — how Blaise Pascal writes

The voice is **warm, witty, and quietly literary** — a knowledgeable running buddy who also
happens to love aircraft, not a hype brand or a tech company.

- **Person:** Mostly **"we"** for the club and **"you"** for the runner. Inclusive, never
  preachy. ("*We run where the planes take off.*" / "*Pick your altitude.*")
- **Tone:** Confident and unhurried. Short declaratives with a turn at the end.
  ("*Lace up. Look up. Let's run.*")
- **Wit:** Dry, affectionate, aviation-flavoured. Puns are allowed when they're earned
  ("*short haul / long haul,*" "*now boarding,*" "*wheels up at six*") — never groan-worthy.
- **Casing:** Sentence case for headlines and body. **ALL-CAPS only** for mono eyebrows,
  labels, and badges (with wide tracking) — these read like a departure board.
- **The aviation metaphor** is the connective tissue: runs are *departures*, start lines are
  *gates*, the finish is *arrivals*, paces are *altitudes*, splits are *instrument readouts*.
  Use it for flavour, not on every line.
- **The Pascal wink:** the club's namesake earns the odd literary nod (adapted *Pensées*
  quotes on the wall). Smart, never pretentious.
- **Numbers** are a feature: distances, paces, elevations, member counts. Render them in mono
  like a cockpit gauge. Be specific ("*Up from 80 at our first dawn meetup*").
- **Emoji:** none. The brand expresses warmth through typography and the ↗ glyph, not emoji.

**Good:** "*A club that left the ground running.*" · "*Coffee and a croissant on landing.*"
**Avoid:** "*Unlock your potential!*" · "*Game-changing run experiences*" · exclamation spam.

---

## Visual foundations

**Overall feel** — a warm paper field-journal crossed with aviation insignia. Editorial,
restrained, and tactile. High contrast between cream paper and warm near-black ink, punctuated
by a single vivid **vermillion** signal and a deep **midnight-sky** alternate surface.

- **Color** — Two anchor surfaces: warm **paper** (`#F4EEE1`, cream) and **midnight sky**
  (`#14283A`). Text is warm **ink** (`#161310`), never pure black. One accent does the
  signalling: **vermillion** (`#C8472E`) — the roundel red, the CTA, the underline.
  Supporting roles: **runway amber** (`#E0A23F`) for highlights on dark, **horizon blue**
  (`#5E86A3`) for quiet accents. Imagery, when used, should be **warm** — golden-hour, slight
  grain, never cold or bluish. Avoid bluish-purple gradients entirely.
- **Type** — Three voices. **Newsreader** (editorial serif, incl. *italic*) for display,
  headlines, and pull-quotes — characterful and humane. **Archivo** (grotesque sans) for body,
  UI, and departure-board labels. **Space Mono** for all data, eyebrows, coordinates, and
  badges — the instrument-panel voice. Display is set tight (`-0.02em`), large, and confident.
- **Backgrounds** — Almost always flat paper or flat midnight. No photographic hero washes by
  default. The one recurring texture is **concentric topographic / radar rings** (a faint
  echo of the roundel) bleeding off a corner — subtle, decorative, never loud. No gradients on
  fills; the rings are the only "pattern."
- **Motion** — Calm and grounded, like an aircraft settling onto a glide path: confident in,
  gentle out (`--ease-glide`, `--ease-out`). Short fades and small translates. **No bounce,
  no spring, no infinite loops** on content. Durations 120–640ms.
- **Hover** — Primary buttons **darken** (vermillion 500→600); secondary buttons **invert**
  (ink outline fills with ink, text goes paper); ghost buttons gain a faint vermillion **tint**.
  No scaling-up on hover.
- **Press** — A 1px downward nudge (`translateY(1px)`) and a darker shade. Tactile, minimal.
- **Borders & rules** — Hairline (`1px`) in paper-200/300 for dividers; a confident `2px` ink
  rule to anchor data tables and lists (departure-board top rule). Dashed `1px` ink-400 for
  **flight-path** connectors.
- **Shadows** — Soft, low, and **warm-tinted** (rgba of ink `#211D17`), never blue or harsh.
  Three steps: sm / md / lg. Cards rest on `shadow-sm`. Elevation is whispered, not shouted.
- **Corner radii** — On the tight, classical side. Pills (`999px`) for buttons, badges, and
  gate tags; `12px` for cards and panels; `4–7px` for small chips. Nothing is overly rounded.
- **Cards** — Paper-50 surface, `1px` paper-200 border, `shadow-sm`, `12px` radius. A **night**
  variant flips to midnight-sky with amber eyebrows. Eyebrow (mono, vermillion) → serif title →
  sans body → hairline-separated footer.
- **Transparency & blur** — Used sparingly. The ring textures use low-opacity strokes; no
  glassmorphism, no heavy backdrop blur.
- **Layout** — Generous margins (slides: `56–80px`). Strong left alignment for editorial
  slides; centered only for the quote and closing. A persistent small **roundel + wordmark**
  appears top-left (or as a corner mark). Data lays out on visible grids with ruled separators.

---

## Iconography

The system is deliberately **light on UI icons** — it leans on typography, the ↗ glyph, and
two brand marks rather than a dense icon set.

- **Brand marks** (in `assets/`, original SVGs):
  - `logo-roundel.svg` — the primary mark. A vintage **aviation roundel** (concentric ink +
    vermillion rings, paper centre, upward pace chevron). Use as the logo lockup mark and as a
    corner stamp. Reproduces on paper and midnight.
  - `mark-plane.svg` — a small two-tone **paper plane** used as the travelling marker on
    dashed flight-path connectors, and as an accent glyph.
- **Wayfinding glyph** — the Unicode **↗ (U+2197, north-east arrow)** is the house "icon": it
  marks departures, list bullets on dark panels, CTAs ("*Join the next dawn patrol ↗*"), and
  ascent/altitude. Used in mono. The "·" middot separates mono metadata.
- **Quotation marks** — set in big Newsreader serif (`"`) as a graphic element on quote slides.
- **No emoji.** No Unicode pictographs beyond ↗ and typographic marks.
- **UI icons (recommended substitution):** for product UI that needs functional icons (plane,
  navigation, mountain, timer, compass, map-pin), use **[Lucide](https://lucide.dev)** via CDN
  — its even ~2px stroke and rounded line terminals match this system's restraint. This is a
  *recommendation*, not yet wired in; confirm before adopting, or supply a preferred set.
  ```html
  <script src="https://unpkg.com/lucide@latest"></script>
  <i data-lucide="plane"></i> <script>lucide.createIcons();</script>
  ```

---

## Index — what's in this project

**Foundations**
- `styles.css` — global entry point (import this one file). `@import`s everything below.
- `tokens/colors.css` — paper / ink / vermillion / sky / amber + semantic aliases.
- `tokens/typography.css` — families, weights, type scale, tracking, roles.
- `tokens/spacing.css` — 4px grid, slide rhythm, containers.
- `tokens/elevation.css` — radii, border widths, warm shadows, dashed flight-path stroke.
- `tokens/motion.css` — durations + glide easings.
- `tokens/fonts.css` — Google Fonts import (Newsreader · Archivo · Space Mono).

**Components** (`window.BlaisePascalDesignSystem_9ffd3a.<Name>`)
- `components/core/Button` — pill action button (primary / secondary / ghost; sm/md/lg; icon).
- `components/core/Badge` — uppercase mono tag (accent / neutral / outline / sky / amber).
- `components/core/Card` — editorial content card (eyebrow / serif title / text / media / footer; night variant).
- `components/data/Stat` — instrument-style metric readout (value / unit / label / delta; sizes; tones).

**Slides** (`group="Slides"`, 1280×720 each)
- `slides/deck.html` — **the deck template**: a navigable 7-slide deck (the headline deliverable).
- `slides/title.html` · `section.html` · `stat.html` · `quote.html` · `comparison.html`
  · `content.html` · `closing.html` — each slide type as a standalone specimen.

**Foundation cards** (`guidelines/*.card.html`) — the swatches/specimens shown in the Design System tab.

**Assets** (`assets/`) — `logo-roundel.svg`, `mark-plane.svg`.

**Skill** — `SKILL.md` makes this folder usable as a downloadable Agent Skill.

---

## CAVEATS / to confirm

1. **Fonts are Google Fonts substitutes** — Newsreader, Archivo, Space Mono. They establish
   the intended voices (editorial serif / grotesque / instrument mono) but aren't licensed
   brand faces. Supply real `.ttf/.woff2` files to swap in.
2. **Logo is an original placeholder** — the roundel + paper-plane marks are simple, on-brand
   originals, not a commissioned identity. Replace with a real logo when ready.
3. **Lucide is a recommendation, not yet used** — confirm the icon library before building
   product UI that needs functional icons.
