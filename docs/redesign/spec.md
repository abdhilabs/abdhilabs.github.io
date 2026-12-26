# Implementation contract — abdhilabs.com redesign

**Read first:** [`design-direction.md`](design-direction.md) for the idea; [`tokens.css`](tokens.css) and [`tailwind-theme.proposal.js`](tailwind-theme.proposal.js) for every value; [`prototypes/`](prototypes/) for the rendered reference. If this document and a prototype disagree, the prototype plus `tokens.css` win — and tell the owner so the spec can be corrected.

**Rule of the job:** match the prototypes at 1440px and 390px, then apply the responsive and state rules below to every route. Static prototypes are HTML/CSS references; the production app is React 19 + React Router 7 + Tailwind 3.4 + Radix as configured in `AGENTS.md`. Do not edit files outside `src/` (plus `package.json` if adding `@fontsource-variable/inter`). Never touch `public/` content, `worker/`, `wrangler.toml`, `scripts/`, or `.github/`.

---

## 1. Routes and prototypes

| Route | Page | Prototype | Reference width shots |
|---|---|---|---|
| `/` | Home | `prototypes/home.html` | `screenshots/after-mockup/home-1440.png`, `home-390.png` |
| `/blog` | Writing index | `prototypes/writing.html` | `blog-1440.png`, `blog-390.png` |
| `/blog/:slug` | Writing article | `prototypes/article.html` (Embracing Swift Concurrency) | `blog-swift-concurrency-*.png` |
| `/reads` | Reads index | `prototypes/reads.html` | `reads-1440.png`, `reads-390.png` |
| `/reads/:slug` | Reads article | `prototypes/read.html` (Knowing is not doing) | `reads-knowing-is-not-doing-*.png` |
| `/projects` | Projects | `prototypes/projects.html` | `projects-1440.png`, `projects-390.png` |
| `/resume` | Resume | `prototypes/resume.html` | `resume-1440.png`, `resume-390.png` |
| in-article | Definition lookup | `prototypes/states.html` § “Definition lookup” | `states-1440.png` |
| all states | Token/state sheet | `prototypes/states.html` | `states-1440.png`, `states-390.png` |

Routes, URL slugs and `public/**` content stay exactly as they are. Visible nav label for `/blog` is **Writing** (page title is already “Writing”); the Reads name, slug, intro, badge, `listAuthor`, `backLabel`, `emptyText` all still come from `src/data/agentSection.json`.

---

## 2. Foundations the implementer wires once

### 2.1 Tokens
1. Add `docs/redesign/tokens.css` (or its contents) to the app as `src/styles/tokens.css` and import it **before** `@tailwind base` in `src/index.css`, **or** paste the `:root` blocks into `src/index.css`. Keep the custom-property names exactly.
2. Merge `tailwind-theme.proposal.js` into `tailwind.config.js` (`screens` + `extend`). Existing shadcn HSL keys stay so unused `src/components/ui/*` still compile.
3. Components consume tokens/theme utilities only; no raw hex values and no `gray-*` / `blue-*` Tailwind palette classes in JSX for new UI. (The unused `ui/` primitives may keep theirs.)

### 2.2 Fonts
- **UI/display:** `--font-sans` = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. Apple devices resolve SF Pro; everything else uses **Inter** (recommended: `yarn add @fontsource-variable/inter`, import latin only — one 48KB woff2, SIL OFL). If the owner declines the dependency, drop `"Inter"` and accept the OS fallback.
- **Reading:** `--font-reading` = `"New York", ui-serif, Georgia, "Noto Serif", Charter, "Bitstream Charter", serif`. Applies to `.prose` text only.
- **Mono:** `Geist Mono`, already bundled via `@fontsource/geist-mono`. Keep the existing import.
- **Retire `iA Writer Quattro`** from base and title styles (leave the font files and `assets/` in the repo; do not delete). One-line reversal: point `--font-reading` at it (owner decision #1).
- Set `font-display: swap` for Inter; do not preload more than Inter's variable file. `html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; scroll-padding-top: calc(var(--nav-height) + var(--space-6)); }` with `scroll-behavior: auto` under reduced motion.

### 2.3 Base styles
- `body`: `--color-bg`, `--color-ink`, `--font-sans`, `--type-body` (17px/1.47/400/−0.022em), antialiased, `text-rendering: optimizeLegibility`.
- `::selection { background: var(--color-selection-bg); color: inherit; }`
- Reset margins for headings, `p`, lists, `figure`, `dl/dd/dt`.
- `img, svg, video { max-width: 100%; height: auto; }`
- **`* { min-width: 0 }` is not needed globally, but every grid/flex child that holds text, code, tables or images must have `min-width: 0`** — this is the fix for the 390px article overflow.

### 2.4 Focus
- Global visible focus: `outline: var(--focus-ring)` (`2px solid #0071e3`), `outline-offset: var(--focus-offset)` (3px), `border-radius: var(--radius-xs)` (component may set its own). Inside ink surfaces (`.on-ink`, code blocks, dark tiles) use `var(--focus-ring-on-ink)` (`#2997ff`).
- `:focus:not(:focus-visible) { outline: none }`; never remove `:focus-visible`.
- List rows use an inset ring (`outline-offset: -2px`) so the ring is not clipped by neighbouring hairlines.
- Delete the old `a:focus-visible, button:focus-visible { outline: 2px solid #2563eb }` rule in `src/App.css`.

### 2.5 Reduced motion
Global rule (from tokens.css): under `prefers-reduced-motion: reduce`, transitions/animations run at 0.01ms and transforms are none. State changes (color, background, underline, outline) must remain. Scroll behavior becomes `auto`.

### 2.6 Skip link
First focusable element in `Layout`: `<a class="skip-link" href="#main">Skip to content</a>`; visible when focused (white card, `--color-link` text, `--shadow-2`, top 12px). `<main id="main" tabIndex={-1}>`.

---

## 3. Global chrome

### 3.1 Header / navigation (replaces the collapsing `Sidebar`)
- **Desktop (≥768px):** sticky top bar, height `48px` (`--nav-height`), full width, background `rgba(255,255,255,.72)`, `backdrop-filter: saturate(180%) blur(20px)` (plus `-webkit-`), bottom border `1px solid rgba(0,0,0,.08)`. Content inside a `max-width: 980px` container with `24px` inline padding.
  - Left: wordmark link `Abdhi` → `/` — 17px/600/−0.02em ink. `aria-current="page"` when on `/`.
  - Right: four links in a `<nav aria-label="Primary">` list with `gap: 32px`: Writing `/blog`, Reads `/reads`, Projects `/projects`, Resume `/resume`. Each is 48px tall, 14px, `rgba(29,29,31,.8)`; hover ink; active (`NavLink`, non-`end` so it stays active on `/blog/:slug` and `/reads/:slug`) ink + 500 weight + a 2px ink bar sitting on the bar's bottom edge. The bar is ink, **not** accent blue.
- **Mobile (<768px):** same 48px bar; wordmark + a 44×44 menu button (20px icon) flush to the right gutter (visually offset `margin-right: -10px`). No nav links inline.
  - Tapping opens a full-height panel anchored under the bar: fixed `inset: 48px 0 0 0`, background `rgba(255,255,255,.97)` + same blur, padding `8px 20px 48px`, scrolls internally.
  - Rows: Home, Writing, Reads, Projects, Resume — each ≥56px tall, 21px/600, hairline bottom, trailing 14px chevron in `--color-ink-tertiary`; current route in `--color-link`; footer of panel shows GitHub · X · LinkedIn · Email as text links.
  - Behaviour: button `aria-expanded`, `aria-controls="mobile-menu"`, label toggles “Open menu”/“Close menu”, icon swaps menu/close; focus moves to first link on open; Tab is trapped inside the panel; Escape and any navigation close it and return focus to the button; body scroll locked while open. Use Radix Dialog for the trap, or implement the same behaviour and test it.
- No sidebar, no hamburger on desktop, no theme toggle in the bar in v1.
- Delete the `Sidebar` component usage and sidebar context (`SidebarProvider`/`useSidebar`), `localStorage.sidebarExpanded`, and the `lg:ml-64 / lg:pl-16` layout shift.

### 3.2 Footer (new — every page)
- `<footer class="site-footer">` on `--color-bg-secondary`, top hairline border, padding `64px 0 32px`, text 14px `--color-ink-secondary`.
- ≥768px: 3-column grid `1.5fr 1fr 1fr`, column gap 48px. Mobile: stacked, gap 40px.
  - Col 1: “Abdhi” (17px/600 ink) + short identity line: “Muhamad Riza Abdhi Purnama — iOS Engineer in Bandung, Indonesia. Writing about Swift, SwiftUI, and the craft around them.” (max-width 300px).
  - Col 2 heading “Site”: Writing, Reads, Projects, Resume.
  - Col 3 heading “Elsewhere”: GitHub, X, LinkedIn, Email (same hrefs as `profileData.social`, `mailto:` for email).
  - Headings: 12px/600 uppercase, `letter-spacing: .06em`, secondary. Links: 14px secondary, min-height 36px, hover ink + underline; focus ring.
- Bottom row (hairline top, margin-top 48, padding-top 20, flex space-between, wraps): left `© {current year} Muhamad Riza Abdhi Purnama`; right the type credit `Type: SF Pro (system) with Inter fallback · New York / Georgia for reading · Geist Mono for code`. 12px caption.

### 3.3 Layout primitives
- `.container`: `width:100%; max-width: 1028px` (980 content + gutters), `margin-inline:auto`, `padding-inline: var(--gutter)` (20px mobile, 24px ≥768). Narrow variant for index lists: `max-width: 808px` (760 + gutters).
- `.band`: `padding-block: var(--section-y)` — 64px mobile, 96px ≥1024. `.band--alt` = `--color-bg-secondary`. `.band--hairline` = top hairline.
- Section header: `display:flex; align-items:baseline; justify-content:space-between; gap:16px; margin-bottom:32px`; left `h2` at `--type-title-2` (32 desktop / 28 mobile, 600); right a `.link-arrow`.
- Section/label style (`.t-label`): 13px/1.38/600, uppercase, `letter-spacing:.06em`, secondary ink. Used for `FEATURED`, `EXPERIENCE`, `EDUCATION`, `SKILLS`, `MORE IN WRITING`, `ON THIS PAGE`, `ABOUT THIS PIECE`.

### 3.4 Links, buttons, chips, badge
- **Primary button** `.btn`: inline-flex, min-height **44px**, padding `0 22px`, `border-radius: var(--radius-pill)` (980px), background `--color-accent` (#0071e3), text `--color-on-accent` #fff, 17px/1.2/−0.022em, no border. Hover background `--color-accent-hover` #006edb; active `--color-accent-press` #0062c2 + `transform: scale(.98)`; focus ring; disabled `background: var(--color-fill); color: var(--color-ink-secondary); cursor: not-allowed` (no transform). Includes an optional 12px arrow-up-right for external links.
- **Arrow link** `.link-arrow`: inline-flex, 15px (17px inside the hero actions), color `--color-link` #0066cc, trailing 14px chevron; hover `--color-link-hover` #004f9e + underline + chevron shifts 2px; active same color; focus ring; hit area expanded with an `::after` inset `-10px -6px` so its target is ≥44px tall without changing layout.
- **Text link** in prose/body: `--color-link`, underlined (`text-decoration-thickness: 1px`, `text-underline-offset: 2px`, `text-decoration-color: rgba(0,102,204,.45)`), hover `--color-link-hover` + solid underline. Standalone contact links (home contact band) get the same 44px hit-area expansion.
- **Chip** `.chip`: inline-flex, padding `4px 10px`, radius 8px, background `--color-fill` #e8e8ed, text `--color-ink` 13px/1.4. Never secondary gray text on the fill (fails 4.5:1).
- **Provenance badge** `.badge-agent`: inline-flex, gap 6px, padding `4px 10px`, pill radius, background `--color-agent-bg` #fdf3df, 1px border `--color-agent-border`, text `--color-agent-ink` #7a4a00, 13px/1.35/500, 14px bot icon (decorative). Text = `AGENT_SECTION.badge` (“AI-written, curated by Abdhi”).
- **App-icon tile**: 64×64 (cards) or 72×72 (projects page, radius 22px), centered emoji at 30px / 34px, background `--color-bg-secondary`, 1px `rgba(0,0,0,.08)` border, radius 18px (cards). The emoji keeps `role="img"` with `aria-label={project.name}`, as today.
- **Hairline**: `1px solid var(--color-separator)` #d2d2d7 — decorative dividers only. Control boundaries that must be perceived (inputs, secondary outlined buttons if ever added) use `--color-boundary` #86868b (3.62:1). Inputs are not part of v1.

---

## 4. Page anatomy

### 4.1 Home `/` — `prototypes/home.html`
Single column of full-width bands, content in `.container`.

1. **Hero (white)** — `padding-top: 96px; padding-bottom: 80px` desktop (64/64 mobile).
   - Identity row (`margin-bottom: 24px`): 44px circular avatar (`profileData.avatar`), name 14px/600 ink, meta 14px secondary `iOS Engineer · Bandung, Indonesia`.
   - `h1.t-display` (56/1.07/600/−0.005em desktop; 48 at 768; 36 mobile), max-width 820px, `text-wrap: balance`: **proposed copy** “I build iOS apps that feel like they belong on the device.”
   - Subhead `t-subhead` (21px), secondary, max-width 620px, `margin-top: 20px`: **proposed copy** “iOS Engineer at NBS. Four years building Swift and SwiftUI apps for banking, e-commerce, fintech, media, and news.”
   - Actions (`margin-top: 32px`, flex wrap, gap 20/32): primary `.btn` “See selected work” → `/projects`; `.link-arrow` “Read the writing” → `/blog` (17px).
   - **Spec strip** (`margin-top: 64px; padding-top: 24px; border-top: hairline`): 4 cells — value then label:
     | Value (`--type-title-3`, 600) | Label (12px secondary, `margin-top:4px`) |
     |---|---|
     | 4 years | Shipping iOS in production |
     | NBS | Mobile Engineer, iOS · since 2021 |
     | 5 domains | Banking, e-commerce, fintech, media, news |
     | Swift · SwiftUI | Daily stack, with TCA and SwiftData |
     Mobile: 2×2 grid, row-gap 24; ≥768: 4 equal columns with 1px left hairlines between cells and 20px left padding (first cell no border/padding).
2. **Selected work** (`.band--alt`, `#f5f5f7`) — section head “Selected work” + “All projects” → `/projects`; 3-column grid ≥900px (1 col below, gap 20px).
   - Project card: white, radius 18px, 1px `rgba(0,0,0,.10)` border, padding 24px, flex column gap 20px; hover/focus-within border `rgba(0,0,0,.18)` + `--shadow-1` (240ms). Left: app-icon tile, title `t-title-3` 24px + tagline 17px secondary, stack line 12px secondary `margin-top:auto` (e.g. “iOS · SwiftUI · TCA · SwiftData”), footer row: “View project” blue text + chevron (left) and “GitHub ↗” 13px link (right).
   - **Whole card is clickable** via a stretched link on the title (`::after { inset:0; z-index:1 }`); the GitHub link sits above it (`z-index:2`) and is a separate 44px-height target. New tab: `target="_blank" rel="noopener noreferrer"` + sr-only “(opens in a new tab)”.
   - Data: `projectsData.filter(p => p.featured)`; stack string derived from each project's real `tech` (iOS, SwiftUI, TCA, SwiftData / iOS & macOS, SwiftUI, TCA, SQLite / iOS & macOS, Swift, WebSocket). No invented features.
3. **Recent writing** (white) — narrow container (760px); section head “Recent writing” + “All writing” → `/blog`; 4 most recent posts via `useBlogPosts()` → rows (§4.7). Below the list, footnote line: “Longer pieces, written by an AI agent and curated by Abdhi: **Reads**.” with text link → `/reads`.
4. **Get in touch** (white, top hairline, padding-block 96/64) — `h2.t-title-2` “Get in touch”; subhead 21px secondary `margin-top:12px` “The fastest way to reach me is email.”; email link `t-title-3` 24px/600 accent, `margin-top:20px` (`mailto:profileData.social.email`); social row `margin-top:24px`, gap 20/28: GitHub, X, LinkedIn (14px text links).
5. **Footer** (§3.2).

### 4.2 Writing index `/blog` — `prototypes/writing.html`
- Page head (white): `padding-top: 96px; padding-bottom: 48px` desktop (64/40 mobile). `h1.t-title-1` (48 desktop / 40 tablet / 32 mobile) “Writing”; subhead `t-subhead` secondary, max-width 600px, `margin-top:16px` = `BLOG_CONFIG.description` (“Articles on iOS development, Swift, and software engineering.”) — keep the existing config string.
- List in narrow container, bottom padding 96px.
- **Year groups**: newest year first (`2025`, `2024`). Group heading: year at 24px/600 tabular + a hairline rule filling the remaining width (`display:flex; align-items:center; gap:16px; ::after { flex:1; height:1px; background: var(--color-separator) }`), `margin-bottom:12px`. Groups separated by 64px.
- **Post row** (§4.7). Data order: `posts` sorted as the hook returns them (newest first) grouped by `year`; date formatted “Jun 15, 2025”; read time from `post.readTime` (“1 min read” — accurate for the short posts, do not fake longer times); title, excerpt.
- No right-hand pane, no “Select a post to read” empty state. If there are zero posts: empty state (§5.7).
- `Writing` is the active nav item.

### 4.3 Reads index `/reads` — `prototypes/reads.html`
Same structure as Writing, with three differences:
1. Heading = `AGENT_SECTION.name` (“Reads”); subhead = `AGENT_SECTION.intro` (“Longer reads that build on posts Abdhi found worth sharing. Written by an AI agent and curated by Abdhi.”); below it (`margin-top:20px`) the provenance badge.
2. Every row's meta line includes the compact badge after the read time.
3. Years currently 2026 only; same year-group treatment.

### 4.4 Article view `/blog/:slug` and `/reads/:slug` — `prototypes/article.html`, `prototypes/read.html`
One shared `ArticlePage` implementation driven by the section config, not two copies.

- **Layout**: `.article-layout` container grid; single column max-width 680px (`--measure`), centred with `justify-content:center`; at ≥1200px add a second column `var(--toc-width)` (200px) with column-gap 64px, whole grid centred in the 980px content box. `padding-top: 48px`; `padding-bottom: 80px`. The article column must be `min-width:0`.
- **Kicker** (link back to section index, present at all widths): 13px/600 uppercase secondary + 14px left chevron; hover ink; `margin-bottom:20px`. Text “Writing” or “Reads”.
- **Header** (inside 680px):
  - `h1.t-title-1` article title, `text-wrap: balance`.
  - Deck (if `post.excerpt`): `t-subhead` secondary, `margin-top:16px`.
  - Meta row (`margin-top:20px`, flex wrap, gap 8×12, 14px secondary): `<time dateTime={post.date}>` formatted long (“November 5, 2024”); 3px dot separator (`aria-hidden`); clock icon 16px + `post.readTime`; for Writing: dot + “By Abdhi”; for Reads: the provenance badge (replacing “By…”).
  - **Reading tip** (`margin-top:20px`): inline chip, background `--color-bg-secondary`, radius 8px, padding 6px 10px, 13px secondary, info icon 16px tertiary: “Select a word to look it up in context.” On Reads, badge and tip share one wrapping row (gap 12px). This is the only affordance explaining tap-to-define; keep the wording.
- **Prose** (`.prose`) — wrap the whole article in `<DefinableArticle>` as today so any word is tappable; keep `data-define-ignore` on the meta row and links:
  - Reading face: `--font-reading`, 19px/1.58/−0.003em desktop; 18px mobile; colour ink. `margin-top: 64px` desktop (48 mobile).
  - `p`: `margin: 0 0 1.15em`; `strong` 700; `em` italic.
  - `h2`: sans, `--type-title-2` (32 desktop / 28 mobile), 600, letter-spacing .002em, `margin: 1.9em 0 .55em`; `h3`: sans 24/21px 600, `margin: 1.6em 0 .5em`. Both get `scroll-margin-top: calc(var(--nav-height) + var(--space-6))` and stable `id`s (slugified text) for the contents rail.
  - `a`: text link style above; external links open in new tab only when the markdown URL is external (current markdown links are external — add `target="_blank" rel="noopener noreferrer"` + sr-only note).
  - `code` inline: Geist Mono, `0.82em`, background `--color-bg-secondary`, 1px `rgba(0,0,0,.06)` border, padding 2px 6px, radius 6px, `overflow-wrap: break-word`.
  - `pre`: background `--color-ink-surface` #1d1d1f, text `#f5f5f7`, radius 12px, padding 20px, `margin: 1.6em 0`, Geist Mono 15px/1.6, `overflow-x: auto; max-width: 100%`; inner `code` resets background/border/padding and `white-space: pre`. **Code scrolls inside the block; the page must not scroll horizontally at 320–390px.**
  - `blockquote`: 2px left border `--color-separator`, 20px left padding, italic, secondary colour, `margin: 1.5em 0`.
  - `ul/ol`: `margin: 0 0 1.15em; padding-left: 1.35em`; `li { margin-bottom: .45em }`; markers tertiary. Lists inside syntax must not reset numbering (the current markdown uses ordered lists; render real `<ol>`).
  - `hr`: hairline, `margin: 2.4em 0`.
  - `table`: sans 15px, collapsed, horizontal scroll wrapper (`display:block; overflow-x:auto; max-width:100%`), th/td bottom hairline, padding 10px 12px 10px 0, left aligned.
  - `img`: `max-width:100%; height:auto; border-radius:12px`; `figcaption` 14px secondary.
- **Contents rail** (≥1200px only): `<nav aria-label="On this page">` sticky `top: calc(var(--nav-height) + 32px)`, border-left hairline, padding-left 20px; title `ON THIS PAGE`; links to each `h2` in order, 13px secondary, padding 5px 0; hover ink; current section ink + 600 (set `aria-current="true"` from an IntersectionObserver; if that is skipped, the rail is still usable without an active state). Hidden below 1200px — no mobile TOC drawer in v1.
- **Article end** (`margin-top: 64px; padding-top: 24px; border-top: hairline`):
  - Writing: label “More in Writing” + up to 3 other posts as mini rows (title 17px/600 ink, meta line date · read time 14px secondary, trailing chevron; hairline top/bottom; whole row link; hover title→link blue) + `← Back to Writing` arrow link.
  - Reads: label “About this piece” + one secondary 14px line: “Written by an AI agent and curated by Abdhi. Original thread by {source_author} on X; the link is in the piece above.” (source_author from front matter — real data), then the badge, then “More in Reads” + 3 reads + `← Back to Reads`.
- **SEO/metadata:** keep the existing `Helmet` logic in `PostView` (title suffix, description fallback, `author`, `og:*`, `twitter:*`, `noindex` + canonical for missing slug) unchanged. Only markup changes.
- **Loading / error / not found:** §5.7.

### 4.5 Projects `/projects` — `prototypes/projects.html`
- Page head: `h1.t-title-1` “Projects”; subhead 21px secondary = current page copy “A collection of apps and open source projects I have built over the years.” (max 600px).
- Label `FEATURED` (`t-label`, secondary, `margin-bottom:0`; the first project's top hairline follows).
- Each project is a full-width `.project-feature`: top hairline, `padding-block: 48px` mobile / 64px desktop; ≥768px grid `72px minmax(0, 680px)` with column-gap 32px. Column 1: app-icon tile (72px, radius 22px). Column 2 (`min-width:0`):
  - `h2` 32px/600 (28 mobile), tagline `t-subhead` secondary `margin-top:8px`, description 17px `margin-top:16px` max-width 620px, tech chips row `margin-top:20px`, actions `margin-top:24px` (flex wrap, gap 16/24).
  - Actions: primary `.btn` (44px) “Open project ↗” → `project.link`; if `project.github !== project.link`, secondary `.link-arrow` “Source on GitHub ↗” → `project.github`. When they are the same URL (Socgent), only the primary button, label “Open project” (it goes to GitHub). External links: new tab + rel + sr-only note.
- If non-featured projects exist (`projectsData.filter(p => !p.featured)`), render a second group with label `OTHER PROJECTS` using the same feature anatomy. Currently none — still implement the condition; do not delete the grouping logic.
- No cards-in-grids on this page; the spec-row rhythm is the point.

### 4.6 Resume `/resume` — `prototypes/resume.html`
- Container grid, single column mobile; ≥900px: `240px minmax(0, 680px)`, column-gap 96px. Padding `96px 0 80px` desktop (64px 0 80px mobile).
- **Aside** (sticky `top: calc(var(--nav-height) + 32px)` on ≥900px): name 24px/600; role 17px secondary; location 14px secondary; primary `.btn` “Get in touch” → `mailto:` (`margin-top:24px`); contact list (`margin-top:32px`, hairline rows 44px min-height): Email, GitHub, LinkedIn, X — 14px secondary with 12px arrow-up-right, hover ink. Order and labels as prototype.
- **Main**: `h1.t-title-1` “Resume”; subhead 21px secondary = existing copy “A summary of my professional experience and education.”; three sections (`margin-top:64px`): `EXPERIENCE`, `EDUCATION`, `SKILLS`.
  - Entries (`resumeData.experience` / `.education`): top hairline, last also bottom hairline, `padding-block: 24px`. Header row (flex wrap, space-between, align baseline): left `h3` 24px/600 + org 17px secondary (margin-top 2px); right period 14px secondary, tabular numerals, nowrap. Experience description 17px secondary `margin-top:12px`; highlights `<ul>` `margin-top:16px`, 17px ink, `li margin-bottom: 8px`, marker tertiary. (No dot/line timeline.)
  - Skills: wrap row of chips from `resumeData.skills` (all 15, unchanged order).
- Remove the old icon-prefixed section headings and the `Button` variant dependency; render the same `Get in touch` as `.btn`.
- Print stylesheet is **out of scope for v1** (optional follow-up; if added, verify separately).

### 4.7 Shared post row (Writing/Reads indexes + home)
Grid: mobile `1fr 20px` with areas `date arrow / body arrow`; ≥768 `112px 1fr 20px` (`date body arrow`), align baseline, gap 20px. Padding 20px 12px (24px 16px desktop) with `margin-inline: -16px` so the hover block bleeds past the hairline column while text stays aligned; radius 12px.
- Date column: 14px secondary, tabular, nowrap, “Jun 15, 2025” (`formatDate(post.date, { month:'short', day:'numeric', year:'numeric' })`).
- Body: title `t-headline` (21px desktop / 19 mobile, 600); excerpt 17px secondary `margin-top:4px` (can wrap to 2 lines; no clamp needed at 680px, clamp at `-webkit-line-clamp: 2` only if a real excerpt exceeds two lines at 390px); meta row `margin-top:8px`, 14px secondary: clock + `post.readTime`, and for Reads the compact badge.
- Arrow: 14px chevron in `--color-ink-tertiary`, vertically centred; hover shifts 2px and turns ink.
- Whole row is one `<a>`; hover background `--color-bg-secondary` (240ms); active background `--color-fill`; focus-visible inset ring; visited state is not styled differently.
- Hairlines: `ul.row-list` has top border; each `li` bottom border; hover background sits over them (separators remain).

### 4.8 Definition lookup (`/api/define` UI) — in `DefinableArticle` / `DefinitionPopup`
Keep **all logic** in `DefinableArticle`, `useWordDefinition`, `defineClient`, `fallbackProviders`, `text.js`, `defineCache` unchanged. Restyle and restructure `DefinitionPopup.jsx` only; keep `role="dialog"`, `aria-labelledby`, `tabIndex={-1}`, focus-in/focus-return, Escape / outside / close-button closing, `data-define-ignore`, `data-testid="fallback-badge"`, and every string the tests assert (`Looking up…`, `AI-generated…`, `Dictionary result — may not match this sentence`, `CC BY-SA 3.0`, `No definition found.`).

**Desktop card** (≥768px): fixed 340px (or `100vw−32px`), padding 20px, radius 18px, background `rgba(255,255,255,.94)` + blur, 1px `rgba(0,0,0,.10)` border, `--shadow-2`. Anchored to the word: above with an 8px gap; flips below if there is less than 8px above; clamped 8px from viewport edges (existing positioning logic can stay, including `z-index` 60).
**Mobile sheet** (<768px): fixed bottom, full width, radius 20px top corners, max-height 70vh, `overflow-y:auto`, padding `8px 20px calc(24px + env(safe-area-inset-bottom))`, `--shadow-sheet`, same translucent white; grabber 36×5 `--color-separator`; backdrop `rgba(0,0,0,.4)` (already exists), tap outside closes.
**Close button**: 44×44 circle top-right (6px inset), transparent, 14px × icon in secondary; hover background `--color-fill` + ink; focus ring; `aria-label="Close definition"`.

**Anatomy (same for both shapes):**
| Element | Content / style |
|---|---|
| Kicker (12px/600 uppercase, `.06em`, secondary; amber `--color-agent-ink` for fallback) | loading: `In context` · llm: `AI definition · in context` · fallback: `Dictionary result — may not match this sentence.` (amber; `data-testid="fallback-badge"`) · notfound: `In context` · invalid: `In context` |
| Head row (`padding-right: 36px` so text never runs under close) | word: 20px/1.2/600/−0.01em ink (`lemma || word` for llm). llm only: part of speech in `--font-reading` italic 15px secondary. |
| Body | **loading:** word above + row with 16px spinner + “Looking up…” 15px secondary. **llm:** meaning 15px/1.5; example (if present) italic serif 15px secondary; Indonesian row. **fallback:** ordered senses list 15px/1.45 with italic serif POS prefix; Indonesian row (if present). **notfound:** “No definition found.” 15px. **invalid:** “Can’t look this up.” 15px. |
| Indonesian row | `Indonesian` 600 + ` — {translation}` (15px). Only when `translation` exists. |
| Links row (13px, gap 4/16; 28px min-height each; external icon 12px; new tab) | “Translate this sentence”, “Wiktionary”. Rendered for fallback and notfound (as in current logic), not for llm/invalid/loading. |
| Foot (12px secondary, hairline top, `margin-top:12px`, `padding-top:12px`) | llm: `AI-generated, may be imperfect.` · fallback with senses: `Definitions from Wiktionary (CC BY-SA 3.0).` · others: none. |

Status announcements: the body region keeps `aria-live="polite"` (already present); the loading word remains visible so the card never appears empty. A new tap while open replaces content (existing hook aborts the old request). Tap-to-define must not fire on links, buttons, code (`data-define-ignore` + `isIgnoredTarget`, unchanged). Keyboard: select 1–4 words then `d` or Enter (unchanged).

---

## 5. Component states (all components)

Notation: D default · H hover · A active/pressed · F focus-visible · X disabled · L loading · E empty · Err error.

| Component | D | H | A | F | X / L / E / Err |
|---|---|---|---|---|---|
| Nav link | 14px `rgba(29,29,31,.8)` | ink #1d1d1f (240ms colour) | ink, 500 weight | 2px #0071e3 ring, 3px offset | active route: ink + 500 + 2px ink bottom bar. No disabled state. |
| Mobile menu button | 44×44, ink icon | `--color-bg-secondary` bg, radius 8 | `--color-fill` bg | ring | expanded: close icon, `aria-expanded="true"`, panel open |
| Mobile menu panel | — | row hover bg `--color-bg-secondary` | row active `--color-fill` | ring on row | closes on Escape, route change, or close button; focus returns to button; scroll locked |
| Primary button | #0071e3 / #fff | #006edb | #0062c2 + scale(.98) | ring | disabled: `--color-fill` bg, secondary text, no hover/transform, `disabled` or `aria-disabled` |
| Arrow link | #0066cc | #004f9e + underline, chevron +2px | #004f9e | ring | no disabled variant — omit action instead |
| Text link | #0066cc underline | #004f9e solid underline | — | ring | — |
| Post row | transparent | bg `--color-bg-secondary`, chevron ink +2px | bg `--color-fill` | inset ring −2px | — |
| Project card | white, border .10 | border .18 + `--shadow-1` (also on `:focus-within`) | — | ring on title link (and `:focus-within` border) | GitHub link independently hover/focus |
| Chips / badge | static | — | — | — | not interactive; badge carries icon + text, never colour alone |
| Footer links | secondary | ink + underline | — | ring | — |
| Writing/Reads list | rows | as post row | — | ring | **loading:** 3 skeleton rows (12px-tall `--color-fill` bars: date bar 60% column, title 90%, excerpt 60%), `aria-hidden`, one `role="status"` “Loading posts”; **empty:** hairline-bordered dashed panel “No posts yet” + copy (see below); **error:** `--color-danger-bg` notice “Couldn’t load posts.” + “Check your connection and try again.” + `.btn` “Try again” (re-runs fetch); **not found slug:** “Post not found” panel + link to the section index, Helmet `noindex`, canonical to section. |
| Definition card | see §4.8 | close hover fill | — | ring on close + links; focus enters card on open, returns to trigger on close | loading / llm / fallback / notfound / invalid all specified in §4.8; no “Retry” — the next tap is the retry |
| Skip link | off-screen | — | — | visible card top-left | — |
| Resume contact rows | 44px hairline rows, secondary | ink | — | ring | — |

Empty-state copy (verbatim, keep it plain):
- Writing: “No posts yet” / “New writing will show up here. In the meantime, take a look at projects.” (link → `/projects`).
- Reads: “No reads yet” / “New reads will show up here. In the meantime, browse Writing.” (link → `/blog`).
- Not found: “Post not found” / “This post doesn’t exist or has been moved. Browse Writing.” (or “Browse Reads.”).
- Error notice title: “Couldn’t load posts.” (Reads: “Couldn’t load reads.”).

---

## 6. Responsive behaviour

Breakpoints: **base < 768** · **md ≥ 768** · **lg ≥ 1024** · **xl ≥ 1200**. Mobile is not a shrunken desktop.

| Element | < 768 | 768–1023 | 1024–1199 | ≥ 1200 |
|---|---|---|---|---|
| Gutter | 20px | 24px | 24px | 24px |
| Header | bar + 44px menu; panel overlay | full 48px bar with links | same | same |
| Display H1 (home) | 36px | 48px | 56px | 56px |
| Page/article H1 | 32px | 40px | 48px | 48px |
| Section H2 / article H2 | 28px | 32px | 32px | 32px |
| Subhead | 19px | 21px | 21px | 21px |
| Prose | 18px/1.6 | 19px/1.58 | 19px/1.58 | 19px/1.58 |
| Section padding | 64px | 64px | 96px | 96px |
| Home spec strip | 2×2 grid | 4 cols w/ hairlines | 4 cols | 4 cols |
| Home work cards | 1 col | 1 col | 3 cols | 3 cols |
| Post row | date above title, arrow right | date 112px column | same | same |
| Writing/Reads list width | full − 40px | 760px | 760px | 760px |
| Article column | 100% | 680px | 680px | 680 + 200 rail, gap 64 |
| TOC rail | hidden | hidden | hidden | sticky, visible |
| Project feature | icon above content | 72px icon + 680 content | same | same |
| Resume | stacked (aside above) | stacked | 240px sticky aside + 680 | same |
| Footer | stacked, gap 40 | 3 cols | 3 cols | 3 cols |
| Definition lookup | bottom sheet + backdrop | 340px anchored card | same | same |

Also required: usable at **320px** width (no horizontal page scroll; code/tables scroll internally); 200% text zoom on a 1280px viewport must not clip content or require horizontal scrolling of prose (WCAG 1.4.4 / 1.4.10); long titles (e.g. “Seven mental models for clearer thinking”) wrap without pushing the row chevron off-screen; project chip rows wrap; footer type-credit line wraps; no fixed heights on text containers (`min-height` only).

---

## 7. Accessibility contract (WCAG 2.2 AA scope)

Design intent is AA for the redesigned pages; the implementer must verify, not assume. Criteria that shaped the design and must be checked on the built site:

- **1.4.3 / 1.4.6 contrast:** body, links, metadata, badges, chips and code meet the ratios in [`contrast-report.md`](contrast-report.md). Never use `--color-ink-tertiary` (#86868b) or `--color-separator` (#d2d2d7) for small text.
- **1.4.11 non-text contrast:** control boundaries (menu button hover surface is supplementary; its icon is ink; focus ring 4.70:1; input borders if added use `--color-boundary`).
- **1.4.4 / 1.4.10 reflow & zoom:** verified at 320px and at 200% zoom / 1280px.
- **1.3.1 / 2.4.6 structure:** one `h1` per page; logical h2/h3; nav landmarks labelled “Primary”, “Mobile”; `<article>`, `<time dateTime>`, lists as lists; contents rail as `<nav aria-label="On this page">`.
- **2.4.1 bypass blocks:** skip link.
- **2.4.7 / 2.4.11 focus:** visible ring on every interactive element; sticky header must never hide the focused element or anchor target (`scroll-padding-top`, `scroll-margin-top`).
- **2.1.1 / 2.1.2 keyboard:** all controls reachable and operable; mobile panel traps focus and Escape closes; definition popup is a non-modal dialog: focus moves in, Escape closes, focus returns; keyboard lookup (selection + `d`/Enter) preserved.
- **2.4.3 focus order:** DOM order matches visual order (header → main → footer; aside before resume main is fine).
- **2.5.8 target size (minimum 24px):** all controls ≥44px where practical; standalone links expanded to 44px hit area; inline prose links exempt; spacing prevents overlap of expanded hit areas.
- **3.2.2 / 3.3.2:** no unexpected context change; visible labels name the action (“Open project”, “View source on GitHub”, “Get in touch”); no icon-only buttons without `aria-label`.
- **4.1.2 / 4.1.3 status messages:** `aria-current="page"` on active nav; menu button `aria-expanded`/`aria-controls`; loading announced once with `role="status"`; definition result container keeps `aria-live="polite"`; error notice is announced (role="alert" or focus moved to it).
- **1.1.1 images:** avatar `alt="Abdhi"`; project emoji keeps `role="img" aria-label={project.name}`; decorative chevrons/icons `aria-hidden="true"`.
- **1.4.1 use of colour:** active nav has underline bar + weight, not only colour; links underlined in prose; badge has icon + text.
- **2.3.3 / reduced motion:** no animation required to understand state; tokens turn motion off.
- **Language:** `lang="en"` stays on the document; Indonesian translations inside the popup are labelled by the word “Indonesian”.
- **Dialogs & backdrop:** the mobile definition sheet has a visible close button and backdrop tap-to-dismiss; it is not focus-trapped in the existing implementation (non-modal). If you add trapping, test Escape and focus return. Do not add `aria-modal="true"` unless the dialog is truly modal.

Automated checks (axe/Lighthouse) and manual keyboard + screen-reader passes are expected before claiming conformance. A contrast calculation or a screenshot is not conformance.

---

## 8. Content and copy rules

- **Do not edit markdown files, front matter, `public/blog/posts.json` or `public/reads/posts.json`.** Everything renders from them.
- **Bio emphasis:** `profileData.bio` in `src/data/mock.js` is an HTML string with `<b class="font-semibold text-gray-900 dark:text-gray-200">`. Replace those `<b>` tags with plain `<strong>` (same words, same emphasis) and style emphasis inside the bio with CSS (`.bio strong { font-weight: 600; color: var(--color-ink) }`). Do not change a word of the bio. Keep `dangerouslySetInnerHTML` or switch to a fixed JSX paragraph — either is fine as long as the text is identical.
- **Dates:** lists `formatDate(post.date, { month:'short', day:'numeric', year:'numeric' })` → “Nov 5, 2024”; article pages `formatDate(post.date)` → “November 5, 2024”. Always render `<time dateTime={post.date}>`. Never use `new Date('YYYY-MM-DD')` directly; keep `parseDate`.
- **Reading time:** keep `calculateReadingTime` / `post.readTime` values; do not tune word-count logic (short posts genuinely say “1 min read”).
- **Attribution:** badge text is `AGENT_SECTION.badge`; Reads article meta uses the badge instead of “By …”; Writing uses “By Abdhi”. The Reads end-of-article “About this piece” line uses `source_author` from front matter; the original link stays where the markdown already puts it.
- **Proposed copy (needs owner approval, flagged in `design-direction.md`):** home H1, home subhead, the four spec-strip cells, and the footer identity line. All other visible strings already exist in the repo (configs, project/resume data) or are UI labels listed in this spec (nav labels, empty/error copy, reading tip, footer type credit, “Get in touch” subhead).
- **No invented numbers, testimonials, certifications, logos, screenshots or “available for hire” claims.** Project feature text comes only from `projectsData`.
- **External links:** `target="_blank" rel="noopener noreferrer"` + `<span class="sr-only">(opens in a new tab)</span>`; `mailto:` links do not open a new tab.
- **Page titles/descriptions:** unchanged from current `Helmet` configs; `Reads` keeps `AGENT_SECTION.titleSuffix` (“ | Reads · Abdhi”).

---

## 9. Implementation map (suggested; adjust to fit without changing outcomes)

| File | Action |
|---|---|
| `src/styles/tokens.css` (new) | Copy of `docs/redesign/tokens.css` (or paste variables into `index.css`). |
| `tailwind.config.js` | Add proposal `screens` + `extend` (colors, fontFamily, fontSize, spacing, maxWidth, borderRadius, boxShadow, transition*, zIndex). Keep existing keys used by `ui/`. |
| `src/index.css` | Import tokens before Tailwind layers; import `@fontsource-variable/inter` (if approved) and keep `@fontsource/geist-mono`; body typography from tokens; remove iA Writer Quattro `@font-face` usage (files stay); keep shadcn vars for unused ui primitives; base focus rule per §2.4; selection; reduced-motion. |
| `src/App.css` | Delete `.App-logo`, old `.prose` overrides, old focus rule, custom smooth scroll, custom line-clamp (Tailwind 3.4 has `line-clamp-*`). Keep only anything still referenced. |
| `src/App.js` | Remove `SidebarProvider`; add `Toast`/Toaster? no. Keep providers and routes; routes unchanged. |
| `src/components/layout/Layout.jsx` | Rewrite: skip link, `SiteHeader`, `<main id="main">`, `SiteFooter`; keep Helmet canonical logic. |
| `src/components/layout/SiteHeader.jsx`, `SiteFooter.jsx`, `MobileMenu.jsx` (new) | Per §3.1–3.2. Delete/retire `Sidebar.jsx`, `ThemeToggle.jsx` usage. |
| `src/context/ThemeContext.jsx` | Default theme `'light'` regardless of OS; drop sidebar context. (Theme toggle hidden.) |
| `src/pages/HomePage.jsx` | Rewrite per §4.1. |
| `src/components/blog/PostsSection.jsx` | Split into `PostIndex` (heading, intro, badge, year groups, states) and `ArticleView` (header, prose, TOC, end matter), or keep one file with two exports. Shared row component used by home. |
| `src/components/blog/ArticleProse.jsx` (new) | `ReactMarkdown` with `remarkGfm`, custom `components` for `h2` (slug id), `h3`, `a` (external attrs), `table` (scroll wrapper), `code`/`pre`; wrapped by `DefinableArticle`. |
| `src/components/blog/PostRow.jsx`, `AgentAttribution.jsx` | Row per §4.7; badge restyled per §3.4. |
| `src/components/define/DefinitionPopup.jsx` | Restyle/restructure per §4.8; logic unchanged. `DefinableArticle.jsx` unchanged except optional class hooks. |
| `src/pages/ProjectsPage.jsx`, `ResumePage.jsx` | Rewrite per §4.5–4.6. |
| `src/pages/BlogPage.jsx`, `ReadsPage.jsx` | Keep configs and pass to `PostIndex`/`ArticleView`; add Reads-specific intro/badge props. |
| `src/data/mock.js` | Only bio `<b>`→`<strong>`. No data changes. |
| `package.json` | Only add `@fontsource-variable/inter` if placeholder decision #4 is approved. |

Keep `src/components/define/__tests__` and `src/utils/blogUtils.test.js` passing unchanged. New tests are welcome for: reading-time/format, TOC slug generation, mobile menu open/Escape/return focus, post list empty/error states.

---

## 10. Do / Don't

**Do**
- Use the tokens for every colour, size, radius, shadow, duration.
- Keep the persistent top bar and footer on every route.
- Give every list, empty, loading and error state its own treatment.
- Keep the article column 680px and let code scroll inside its block.
- Use semantic HTML (`header`, `nav`, `main`, `article`, `footer`, `time`, headings in order).
- Preserve the existing SEO/Helmet behaviour and canonical URLs.
- Verify with `CI=true yarn test --watchAll=false` and `yarn build` (AGENTS.md) and by actually rendering each route at 1440 and 390.

**Don't**
- Don't reintroduce the collapsing sidebar, the hamburger on desktop, or the unused “Select a post to read” pane.
- Don't put a shadow on every card, gradients on text/buttons, glassmorphism on content cards, or parallax/scroll-reveal animation.
- Don't use `blue-600`/`gray-*` Tailwind palette classes for new UI.
- Don't use `--color-ink-tertiary` or `--color-separator` for readable text; don't use `--color-fill` behind secondary text.
- Don't shrink tap targets below 44px where a control can be larger; don't remove focus outlines.
- Don't animate information away under reduced motion; don't rely on hover-only affordances.
- Don't invent content, metrics, links, screenshots, or an “available for hire” status.
- Don't edit `public/`, `worker/`, `wrangler.toml`, `scripts/`, `.github/`, or deploy settings.

---

## 11. Acceptance criteria

Tick every box on the built site, at 1440×900 and 390×844 (and spot-check 320, 768, 1200).

**Foundations**
- [ ] Tokens are wired in Tailwind and CSS; no new raw hex values or Tailwind palette classes in redesigned components.
- [ ] Fonts: Apple devices resolve SF Pro; non-Apple use Inter; prose uses the serif stack; code uses Geist Mono; no iA Writer Quattro in computed styles.
- [ ] Global focus ring 2px #0071e3 with 3px offset (and #2997ff on ink surfaces) is visible on every interactive control via keyboard.
- [ ] Skip link appears on first Tab and jumps to `#main`.
- [ ] Reduced-motion preference removes transforms/animation but keeps colour/underline states.
- [ ] Light theme is the default regardless of OS colour scheme; no theme toggle visible.

**Chrome**
- [ ] Header is 48px, translucent, sticky, shows Writing/Reads/Projects/Resume at ≥768 with an ink underline on the active route (including article routes).
- [ ] At 390 the menu button is 44×44, opens a panel with 56px rows, traps focus, closes on Escape/route change and returns focus.
- [ ] Footer appears on every route with Site and Elsewhere links, current year, type credit.
- [ ] Container 980px / 24px gutters centred at 1440; no horizontal page scroll at 320, 390, 768, 1024, 1200, 1440.

**Home**
- [ ] Hero shows identity, 56px H1, subhead, primary button + arrow link.
- [ ] Spec strip shows 4 labelled facts; 2×2 on mobile; hairlines on desktop.
- [ ] Selected work shows 3 project cards from `projectsData`; whole card clickable; GitHub link separately clickable and labelled for new tab.
- [ ] Recent writing shows 4 newest posts; cross-link to Reads present.
- [ ] Get in touch band with email and three social links.

**Writing / Reads**
- [ ] Page head + year groups (newest first) + rows with date, title, excerpt, read time, chevron.
- [ ] Reads adds intro + badge in head and badge on every row.
- [ ] No “Select a post to read” pane; no sidebar.
- [ ] Loading skeleton, empty, error + Try again, and post-not-found states exist and were exercised.

**Article**
- [ ] Kicker, title, deck, meta (date · read time · By Abdhi / badge), reading tip.
- [ ] Prose uses serif stack 19px/1.58 (18px mobile), sans H2/H3, ink code blocks, reachable link styling; classic markdown elements (lists, inline code, blockquote, hr, table, img) styled.
- [ ] Contents rail appears ≥1200 with `h2` links and works; hidden below.
- [ ] “More in Writing/Reads” + back link; Reads shows “About this piece” and badge.
- [ ] `/blog/swift-concurrency` at 390: `document.scrollWidth === 390`; code scrolls inside the pre.
- [ ] Tap/select a word (and select + `d`/Enter) opens the popup; Escape, close button and outside click close it; focus returns.
- [ ] All six popup states match §4.8; tests still pass unchanged.

**Projects / Resume**
- [ ] Projects: FEATURED label, 72px icon tile column, title/tagline/description/chips/actions; chip wrap; external link semantics.
- [ ] Resume: sticky identity/contact aside ≥900, hairline entries, all experience/education/skills data rendered verbatim, chips wrap.

**Quality gates**
- [ ] `CI=true yarn test --watchAll=false` passes.
- [ ] `yarn build` passes including prerender (`scripts/prerender-routes.js` logs every route).
- [ ] Visually compared against `docs/redesign/screenshots/after-mockup/` at 1440 and 390 for every route; differences are intentional and noted.
- [ ] Keyboard-only pass completed; axe/Lighthouse run recorded; unresolved issues listed.
- [ ] No files outside `src/` (and `package.json` if approved) changed; no secrets, hostnames or deploy details added.
