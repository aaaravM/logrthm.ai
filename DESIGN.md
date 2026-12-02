# DESIGN SYSTEM

The rules every component and page follows. Tokens live in `app/styles/tokens.css` as CSS variables, exposed to Tailwind v4 through `@theme`. Tailwind's default palette, radii, shadows, fonts and type sizes are switched off, so only the values below exist. `npm run check` runs `scripts/check-tokens.mjs`, which fails on hex colours or arbitrary `[...]` values inside components.

**Status:** provisional.

---

## 1. Colour (sampled from `brand/logo.png`, measured with a script)

| Token | Hex | Role | Contrast |
|---|---|---|---|
| `ink` | `#11110F` | The page. The logo's background, exactly. | — |
| `ink-2` | `#1A1A17` | Raised panels: terminal, palette, menu, cards. | — |
| `ink-3` | `#22221F` | Pressed or hover surface on `ink-2`. | — |
| `paper` | `#F3F3F2` | Text, and the receipt and source-slip stock (with `ink` text on it). | 17.0 on ink, 15.7 on ink-2 |
| `dim` | `#93928A` | Secondary text, derived warm grey (hue 60°, from ink). | 6.05 on ink, 5.10 on ink-3 |
| `rule` | `#2A2A26` | Hairlines that group things. Decorative only, never the only boundary of a control. | 1.31 (non-essential) |
| `ui-line` | `#6B6A63` | Borders that *are* a boundary (inputs, focusable chips). | 3.48 on ink (≥ 3:1) |
| `lime` | `#A4C162` | **Only** the loop, the primary CTA fill, and live-state dots. | 9.35 on ink; ink on lime 9.35 |
| `lime-2` | `#CFE689` | **Only** "log" in the wordmark and the primary CTA's hover. | 13.8 on ink |
| `lime-tone` / `lime-light` / `lime-dark` | `#AFC467` / `#A9C566` / `#A1BD5E` | Inside the loop's brush texture and its particles only. | — |

Rules:
- At most one lime fill on screen at a time. While the hero CTA is in view, the header CTA is paper-outlined.
- No gradients, glows or glass. Shadows: one token (§6), for floating layers only.
- No new hues. Error and success are written as words with an icon; they are not colour-coded. Error text is `paper`, marked with a Lucide `circle-alert`, and sits next to the field.

## 2. Type

| Role | Face | Use | Notes |
|---|---|---|---|
| Display | **Newsreader** 400 + italic (OFL), optical size 24–72 | H1, H2, build names, the founder paragraph at ≥ 24px, big counters | The browser sets the optical size from the font size, so headings get the display cut. Tabular lining figures by default. Never below 24px. The wordmark is never typed in it: the nav uses the traced logo. |
| Text | **Geist** variable (OFL) | Body, UI, nav, buttons, form fields | `font-variant-numeric: tabular-nums` by default. |
| Data | **Martian Mono** variable, `wdth` 87.5 (OFL) | Numbers, and labels of four words or fewer: `build 003`, entry-strip values, the counter, the terminal | Labels lowercase; data values keep their own case (`Finalist`, `Jun–Jul 2026`). Never a paragraph, never all-caps-tracked. |

All three are self-hosted, latin subset, `font-display: swap`. Geist and Martian Mono come from `@fontsource-variable/*`. Newsreader is cut from `@fontsource-variable/newsreader` by `scripts/brand/make-fonts.py` (weight 400 only, optical size 24–72: about 40 KiB per style instead of 132–147 KiB) into `app/styles/fonts/`. The display face and the text face are preloaded.

**Scale.** Tokens are `--text-*`, with line height and tracking paired.

| Token | Size | Leading | Tracking | For |
|---|---|---|---|---|
| `label` | 12px | 1.4 | +0.01em | mono labels |
| `sm` | 14px | 1.5 | 0 | captions, meta |
| `base` | 17px | 1.55 | 0 | body (Geist) |
| `lg` | 20px | 1.5 | -0.005em | lead paragraphs |
| `xl` | 26px | 1.25 | -0.005em | serif small headings (H3), founder paragraph |
| `2xl` | clamp(32px, 3.2vw, 44px) | 1.12 | -0.01em | H2 small, build names in lists |
| `3xl` | clamp(36px, 4.1vw, 60px) | 1.04 | -0.012em | H2 |
| `display` | clamp(40px, 5.3vw, 92px) | 1.0 | -0.015em | H1 |

The two display steps are about 0.82 of their first values, because Newsreader is about a quarter wider than the face they were set for. Its descenders are longer too, so display leading is 1.0, not 0.95.

- **Measure:** body ≤ 66ch, lead ≤ 56ch, H1 ≤ 18ch per line where the layout allows.
- **Wrapping:** `text-wrap: balance` on headings and `text-wrap: pretty` on body. No orphans: the last line of a heading has at least two words, enforced by balance plus a `&nbsp;` in data where needed.
- **Italic** is a voice, not emphasis. It's used only for the brand line, captions and asides, always for a whole line. Never italicise single words.
- **Wordmark moments** use the traced `brand/wordmark.svg` (or the serif with `log` in `lime-2` at nav size), and never another colour.

## 3. Space and layout

- **Base unit:** 4px (`--spacing: 4px`). Allowed steps are 1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48 (4–192px). Nothing else.
- **Grid:** 12 columns.
  - Content max width **1440px**.
  - Page margin `clamp(20px, 4vw, 64px)`.
  - Gutter `clamp(16px, 2vw, 28px)`.
  - Phones (< 768px) use 4 columns, tablets 8.
- **Vertical rhythm:**
  - Sections pad `clamp(96px, 14svh, 168px)` top and bottom.
  - Inside a section: heading → intro gap 24px, intro → content gap 48px.
  - Related items sit 12–16px apart and unrelated groups 48px+ apart. **Grouping is done with space, not boxes.** A border or panel must earn its place: the terminal, the form, the palette and cards in the carousel.
- **Alignment:** everything is left-aligned to the grid. No centred sections; the 404 line and loader counter are the only centred text. Optical fixes:
  - Big serif headings get `margin-inline-start: -0.02em` (`display-optical`) to cancel Newsreader's side bearing. Measured with `scripts/dev/optical-edge.mjs`: every heading's ink starts within 2px of its column.
  - Icons next to text sit on the text's x-height (`translate-y` of 0.06em at 16px).
  - Play triangles are nudged right by 8% of their width.
- **Breakpoints:** `sm` 640, `md` 768, `lg` 1024, `xl` 1440, `2xl` 1920. Screenshots are reviewed at 390 / 768 / 1440 / 1920.

## 4. Radius

| Token | Value | For |
|---|---|---|
| `none` | 0 | hairline structures (title block, entry strip, proof rows) |
| `sm` | 6px | chips, small inputs, keys in the palette |
| `md` | 12px | fields, terminal, palette, menu panel |
| `lg` | 20px | cards and plates |
| `pill` | 999px | buttons |

**Nested rule:** inner radius = outer radius − padding, never below 0. Components compute it: `--r-inner: max(0px, calc(var(--r-outer) - var(--pad)))`. A `lg` card (20px) with 8px padding gives its plate a 12px radius.

## 5. Icons

- **Lucide only.** Stroke width **1.5**, sizes **16 / 20 / 24**. 16 sits with `sm` text, 20 with `base` and UI, 24 is standalone.
- An icon never stands alone without an accessible name. Decorative icons get `aria-hidden`.
- No arrows appended to button labels. A link that leaves the site gets Lucide `arrow-up-right` at 16px, which carries the meaning "opens elsewhere".

## 6. Elevation

- **One shadow:** `--shadow-float: 0 24px 64px -24px rgb(0 0 0 / 0.65)`, for the palette, the menu and the receipt only.
- Everything else is flat on ink. Depth comes from the 3D scene, not from UI chrome.

## 7. Motion

| Token | Value | For |
|---|---|---|
| `--dur-1` | 120ms | press feedback |
| `--dur-2` | 220ms | hover, toggles, small state changes |
| `--dur-3` | 420ms | panels, reveals, page cover |
| `--dur-4` | 900ms | headline reveals, the loader hand-off |
| `--ease-enter` | `cubic-bezier(.22,1,.36,1)` | things arriving (decelerates) |
| `--ease-exit` | `cubic-bezier(.55,0,1,.45)` | things leaving (accelerates) |
| spring (interactions) | `{ stiffness: 320, damping: 30, mass: 1 }` in Motion | lean, drag settle, knob, hold rollback |
| brush speed | 300 centerline points/s (a full lap is 0.8s) | every loop draw; may run slower when tied to loading, never faster |

- **One orchestrated moment per page:** the loader on the home page, and the stamp plus plate reveal on build pages.
- **Section headings** get a single clip-path reveal style: the line rises inside a mask padded for descenders, using `--dur-4` and `--ease-enter`.
- Body text fades only, never moves or blurs. Cards do not fade in one by one.
- Hover and press give useful feedback only: CTA hover goes to `lime-2`; press scales 0.98 over `--dur-1`.
- **Reduced motion:** no smooth scroll, no flythrough, no particles, no genie. Reveals become 150ms fades. The loop is the static SVG. The loader shows the finished loop and the counter at 100.

## 8. Focus and accessibility

- Focus is shown to keyboard users only (`:focus-visible`): a 2px `paper` outline offset 3px, on the wrapper wherever a clip-path would cut it.
- A skip link comes first in the DOM. Every page has one `h1`, and headings are in order.
- Every canvas has a semantic DOM twin: the carousel is DOM anyway, and the hero loop's arcs are links in an `<ol>`.
- Contrast is measured (table §1), not judged by eye. Body text is ≥ 4.5:1 and large text ≥ 3:1.
- Targets are ≥ 44×44px on touch. Nothing auto-advances without a pause control.

## 9. The component kit (only these)

All in `app/components/kit/`. Pages compose them and never restyle them.

| Component | What it is | Variants and props |
|---|---|---|
| **Button** | `<button>` or `<a>`, pill | `primary` (lime fill, ink text: one per screen) · `secondary` (paper outline) · `quiet` (text only) · sizes `md` (44px) and `lg` (56px) · `icon` slot (Lucide, 20) |
| **Link** | inline text link | `inline` (underline 1px, offset .22em; 2px on hover) · `nav` (lowercase, scramble on hover/focus) · `external` (adds arrow-up-right) |
| **Label** | mono data label | `as` element · `tone` dim or paper · always lowercase, tabular |
| **Card** | surface for one thing | `ink-2`, radius `lg`, padding 8 (32px) or 4 (16px); exposes `--r-inner` for its plate |
| **Section** | `<section>` with an id, heading, intro and grid | `heading` (H2 serif, clip reveal), `intro`, `width` (`full` / `content`), rhythm built in |
| **Counter** | number display | `variant` `serif` (Newsreader's tabular figures) or `mono`, `digits` (zero-padded), `value`, animates only when told |
| **Field** | label, control, hint and error | `input` / `textarea` / `custom` (knob), `label`, `hint`, `error` (wired with `aria-describedby`), `ui-line` border, radius `md` |

Composed from the kit (not new primitives): `SourceNote` (Link + Label + paper slip), `EntryStrip` (Label rows), `BuildPlate` (Card + image), `Terminal` (Card + Label), `Receipt`, `HoldButton` (Button + loop draw), `TitleBlock` (Label rows).

## 10. Voice (copy rules)

- Plain, specific and a little dry. Say what it is, for whom and what happens next.
- Banned: supercharge, next-gen, seamless, unlock, revolutionize, cutting-edge, plus "innovative", "powerful", "leverage", "empower", "solutions" used as a noun on its own.
- Sentence case everywhere. CTAs are verbs that say exactly what happens ("Ask for an app", "Hold to send", "Copy email").
- Errors say what went wrong and how to fix it, in the interface's voice, without apologising.
- Every claim traces to a source. Unknowns are stated once and plainly ("Not recorded: build time.").
