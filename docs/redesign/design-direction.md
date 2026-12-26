# Design direction — abdhilabs.com redesign

**Status:** proposal for owner review · 2026-12-26
**Scope:** design only. Implementation contract: [`spec.md`](spec.md). Implementer brief: [`handoff.md`](handoff.md).
**Evidence base:** [`research/`](research/) (codebase inventory, Apple source capture + measured CSS, current-state screenshots and critique), [`contrast-report.md`](contrast-report.md), [`screenshots/`](screenshots/).

---

## The direction, in one paragraph

**Native Restraint.** The site should feel the way a well-built iOS app feels: a quiet light canvas, a thin translucent bar that stays where you left it, real type hierarchy, grouped lists with hairlines instead of boxes inside boxes, one blue used only where something can be done, and motion that exists to explain a change. On top of that iOS-plausible shell sits an editorial reading experience — a 680px column, New York/Georgia serif at 19px for prose, system sans for headings and metadata, and code blocks as the one deliberate dark material. The distinguishing move is the **spec strip**: instead of a marketing hero and decorative cards, the home page answers the hiring manager's first four questions with labelled facts (4 years, NBS, 5 domains, Swift · SwiftUI), and the project pages repeat that spec-sheet grammar. It is Apple's web language used as a *system for clarity*, not as costume.

---

## What the research established

Three independent research streams ran before any direction was proposed. Their outputs are preserved, not paraphrased away.

### 1. The codebase today (inventory)
- Every route is built from one shell: `Layout` → collapsible `Sidebar` (desktop) / `Header` (mobile) → page. Styling lives almost entirely in Tailwind utility strings inside JSX; `src/index.css` only defines fonts, shadcn HSL variables and base body font; `src/App.css` adds smooth scrolling, a custom scrollbar, `.line-clamp-*`, a few `.prose` overrides and a global `a:focus-visible { outline: 2px solid #2563eb }`.
- Type today: one family (`iA Writer Quattro`) at 16px body, 24px mobile / 24px–30px desktop article H1, list excerpts 14px, metadata 11px. `Geist Mono` for code.
- Palette today: Tailwind `gray-*` directly in components (`text-gray-400` for metadata), `blue-600` links; no semantic token layer.
- Read the full component tree, route map and inconsistencies in [`research/codebase-inventory.md`](research/codebase-inventory.md).

### 2. Apple's measured web language
Original HTML and CSS were captured from apple.com and the HIG on 2026-12-26 (hashes in [`research/apple-sources/MANIFEST.md`](research/apple-sources/MANIFEST.md)). The values that actually drove tokens were **measured in the downloaded CSS**, not remembered:

| Evidence (source: `research/apple-sources/css/`) | Value | Where it is used |
|---|---|---|
| Type ramp: display / tile headline | 56px · 1.07 · 600 · −0.005em, then 48 → 40 → 32 | `--type-display`, `--type-title-1/2` |
| Body | 17px · 1.47 · 400 · −0.022em | `--type-body` |
| Subhead / callout | 21px · 1.19 · 400 · +0.011em | `--type-subhead` |
| Small | 14px · 1.43 | `--type-footnote`, metadata |
| Canvas | `#ffffff`, gray band `#f5f5f7`, ink `#1d1d1f`, secondary `#6e6e73`, tertiary `#86868b`, hairline `#d2d2d7`, fills `#e8e8ed` | colour tokens |
| Blue | `#0071e3` primary fill, `#006edb` hover, `#2997ff` on dark | accent roles |
| Layout | localnav content max **980px** with ~22px side padding; global nav max 1024px | `--content-max`, `--gutter` |
| Radius | 8px button radius, 22px tile radius, 980px pill | `--radius-*` |
| Focus | `outline: 2px solid #0071e3; outline-offset: 1–3px` | focus tokens |
| Motion | 320ms `cubic-bezier(0.4,0,0.6,1)` curtain; 240ms `cubic-bezier(0.28,0.11,0.32,1)` hover; 300ms `cubic-bezier(.25,.1,.3,1)` transform | motion tokens |

HIG pages (typography, color, layout, materials, motion, accessibility, buttons, touch targets) were saved in full; their guidance is cited where it matters in [`research/apple-principles.md`](research/apple-principles.md). The measurement extraction is reproducible from [`research/apple-measured-values.md`](research/apple-measured-values.md).

### 3. The current site, rendered
Real captures of every route at 1440×900 and 390×844 are in [`screenshots/before/`](screenshots/before/) with a first-pass critique in [`research/baseline-critique.md`](research/baseline-critique.md). The findings the direction directly answers:

| Observation (measured on the running site) | Consequence | Response in this direction |
|---|---|---|
| At 1440px there is **no navigation until you click a 40px toggle**; the sidebar is closed by default (`navVisible: false`) | Destinations are hidden from every first-time visitor; the menu button is the only clue | Persistent 48px translucent top bar with the four destinations always visible on ≥768px; 44px menu on mobile |
| `/blog` and `/reads` show a **two-column layout whose right side says “Select a post to read”** | Half a 1440px viewport is empty placeholder; the list looks like an unfinished app | Index pages are a single reading-width column of year-grouped rows; article pages own their own back-link + contents rail |
| `/blog/swift-concurrency` at 390px has **scrollWidth 450px** (60px overflow; article heading ~426px) | Horizontal scrolling while reading on a phone | `min-width: 0` on every grid/flex child, `max-width: 100%` on pre/table/img, code scrolls inside its own block. Prototype measured at 390px: scrollWidth = 390 |
| Metadata is **11px `#9CA3AF`** on white (≈2.54:1) | Fails WCAG 1.4.3 for the dates and read times people scan first | Metadata is 14px `#6e6e73` (5.07:1 on white, 4.66:1 on `#f5f5f7`); 12px only where secondary caption is decorative and still ≥4.5:1 |
| **No `<footer>` on any route**; social links live inside the closed sidebar | No persistent way to reach social/contact, no site map at the bottom | A footer on every page: identity, Site links, Elsewhere links, ©, type credits |
| Tiny hit areas: some measured controls at **14px** on mobile | Missed taps | 44×44 menu button, 44px buttons, 56px mobile nav rows, 44px resume contact rows, invisible hit-area expansion on standalone text links |
| Everything is one typeface at one weight range; project icons are bare emoji; cards are ordinary bordered boxes | Pages feel like the same template with different text; little sense of craft or subject | System sans hierarchy (56/48/32/24/21/17/14/12) + serif reading face; app-icon tiles; grouped lists, spec strip, one accent |
| Calm, low-distraction, text-first character; code blocks visually separate examples from prose | **Worth keeping** | Kept: restrained palette, code blocks stay a distinct material (now `#1d1d1f` ink), chronological indexes |

No user research was run. All of the above is inspection of the codebase, the rendered site and the Apple sources; it describes conditions and likely consequences, not measured user behaviour.

---

## The central idea: Native Restraint

Apple's web language is easy to copy badly: big centered hero, gradient, three glassy cards, blue button. That is the costume. The design system underneath is stricter and more useful for a personal site:

1. **Chrome that stays put.** The bar lives at the top on every route (48px, `rgba(255,255,255,.72)` + blur, hairline). Current section is marked with an ink underline, not color. On mobile the same bar collapses to a 44px menu that opens a full-height list with 56px rows.
2. **Hierarchy from type, not decoration.** One display sentence on the home page (56px, 600, tight tracking), page titles at 48px, section heads at 32px, row titles at 21px, metadata at 14px. Sans for interface and headings; **serif (New York → Georgia) for article prose only**. Sizes, leading and tracking are tokens, not choices made per screen.
3. **Bands, not cards-in-cards.** Full-width white and `#f5f5f7` sections alternate with 64px (mobile) / 96px (desktop) vertical padding. Grouping inside a band uses hairlines and white rows — the iOS grouped-list grammar — rather than a shadow on every block.
4. **The spec strip.** A four-cell row of labelled facts under the hero. This is the “product page” instinct applied honestly: no invented statistics, no fake screenshots — only claims that already exist in `src/data/mock.js` and `resumeData`. It gives the home page a memorable shape and gives a hiring manager the four facts they need before scrolling.
5. **One accent, semantic only.** Blue `#0071e3` is for filled primary actions and focus; text links use the darker `#0066cc` (5.57:1). Amber appears only on the “AI-written, curated by Abdhi” provenance badge. There is no decorative color.
6. **Reading is the product.** The article view is built first in the prototypes and every token is tuned to it: 680px measure, 19px/1.58 serif (18px on mobile), 560-ish words of comfortable line length, sans headings at 32/24, dark code blocks, an “On this page” rail at ≥1200px, a quiet reading tip that tells people a word can be tapped, and a closing “More in Writing / Reads” list.
7. **States are designed, not defaulted.** Every component in [`spec.md`](spec.md) has default/hover/active/focus-visible/disabled, and every list has loading/empty/error. The definition popup has six explicit states. The prototypes show them frozen in [`prototypes/states.html`](prototypes/states.html).
8. **Motion explains change.** 120ms press, 240ms hover/color, 320ms sheet/popover — Apple's measured curves. No scroll reveals, no parallax, no animated numbers. Reduced motion removes movement, not feedback.

### Why the name

“Native” because the audience is iOS engineers and hiring managers who will recognise grouped lists, large titles, translucent bars and 44pt targets immediately — the site speaks their visual language without pretending to be an app. “Restraint” because the craft signal is in what is *not* there: no gradients, no stock imagery, no confetti, no card carousel.

---

## How it fits an iOS engineer's portfolio

- **Hiring managers** get a role, a location, a current employer, a four-cell fact strip and links to work in the first viewport; the resume is one click away and still reads like a document.
- **Engineers** see the stack at a glance: every project row lists its tech as quiet chips (`SwiftUI`, `The Composable Architecture (TCA)`, `SwiftData`), and each project links to its live surface and GitHub.
- **The writing** is where the site earns trust. Prose is serif, measured, uncluttered, with predictable heading rhythm and legible code. The Reads section keeps its provenance honest: the badge is visible on the index, under the title, and again at the end.
- The **tap-to-define** feature — already the site's most distinctive interaction — is upgraded from a generic white card to a native-feeling callout (translucent, 18px radius, soft shadow; bottom sheet on phones) with clearer provenance labelling (“AI definition · in context” vs “Dictionary result — may not match this sentence”).

---

## What we rejected, and why

| Rejected | Reason |
|---|---|
| **Keeping the collapsible left sidebar as primary navigation** | It is closed at 1440px (nav not visible until clicked), consumes 256px when open, and makes the site feel like a docs tool. Five destinations don't need a rail; the reading pages gain back the width. |
| **Keeping the two-column “Select a post to read” index** | The right pane is empty until a post is chosen. Index and article are separate routes; the index should not imitate a split-view app. |
| **A big centered product hero with app screenshots or device mockups** | We have no real app screenshots or marketing imagery in the repo; inventing them would be fabrication. The hero is typographic (left-aligned, 56px), and the proof is real facts in the spec strip and real project data below. |
| **Keeping iA Writer Quattro as the universal typeface** | One face for nav, titles, buttons and prose flattens hierarchy, and it is a writing-tool face, not a reading face. Apple's editorial split — system sans for interface + serif for long reading — is more legible and more characteristic. *This is the one open aesthetic decision*: `--font-reading` swaps it back in one line if the owner prefers. |
| **Dark mode as part of v1** | Owner's direction: light is the default. Shipping dark doubles the surface area to verify (and the current dark theme depends on Tailwind `dark:` pairs scattered through JSX). v1 ships light-only; the tokens are structured so a dark set can be added later behind a class. |
| **Gradients, glass cards, glowing borders, scroll-triggered reveals, animated counters, confetti** | None of them help someone read, scan a project or find the resume. Motion is limited to state transitions and the popover/sheet. |
| **A resume timeline with dots and a vertical line** | Decorative; the same information reads better as hairline-separated entries with role, organisation, period. |
| **Amber/colored tints for whole Reads pages or cards** | Provenance is a fact, not a category; one quiet badge carries it. |
| **Light code blocks** | Dark code blocks were the one strong material moment in the baseline; keeping them (now `#1d1d1f`, 12px radius, Geist Mono) preserves contrast against the white reading column. |
| **Bundling a full custom font family for UI** | Apple devices already have SF Pro; Windows/Linux get Inter (one 48KB variable woff2, SIL OFL) as an explicit fallback. No other webfont is added. |

---

## Open decisions for the owner (none block implementation)

1. **Reading face.** Default: New York on Apple devices → Georgia on Windows → Noto Serif/Charter on Linux. Alternative: keep `iA Writer Quattro` for `.prose` only by pointing `--font-reading` at it; everything else still works.
2. **Home copy.** The headline “I build iOS apps that feel like they belong on the device.”, the subhead stating “Four years…”, and the four spec-strip cells are **proposed copy**, built only from facts in `src/data/mock.js` / `resumeData`. All other text comes verbatim from the repo (config descriptions, posts, project and resume data).
3. **Nav label.** “Writing” is used as the visible nav label for `/blog` (the page's own `<h1>` is already “Writing”). The URL stays `/blog`.
4. **Inter fallback.** Recommended `yarn add @fontsource-variable/inter` (one 48KB woff2) so Windows/Linux render close to SF Pro; if the owner prefers zero new dependencies, delete `"Inter"` from `--font-sans` and accept Segoe UI/Roboto.
5. **Dark mode.** Deferred by design. Keep the existing `ThemeProvider` but default to light and hide the toggle until dark tokens are designed and checked.

---

## Honest limits of this direction

- No usability testing or analytics were available; claims about “what a hiring manager needs first” are informed judgements, not measurements.
- The prototypes are static HTML rendered in headless Chromium on Linux: they show Inter (fallback) and the Linux serif, not SF Pro/New York. Apple-device rendering was not verified.
- Contrast ratios in [`contrast-report.md`](contrast-report.md) are computed from token hex values with the WCAG 2.2 formula; they do not account for anti-aliasing, translucency over varying backdrops, or OS display settings. The translucent nav (`rgba(255,255,255,.72)`) sits over white sections only.
- Apple source values are a snapshot of apple.com CSS on 2026-12-26 and may change upstream.
- Keyboard traversal, screen-reader announcements and Safari/Firefox rendering were not exercised in a browser here; [`verification.md`](verification.md) records exactly what was and was not checked.
