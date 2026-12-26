# Verification log — what was checked, and what was not

**Date:** 2026-12-26 (Asia/Jakarta) · **Host:** Linux, headless Chromium 1259 (Playwright `playwright-core` 1.55) · **Node** v22.23.1 (AGENTS.md targets Node 20 for the app; no app code was built or changed in this design task).

This log separates **observed** results from **inherited** results from the earlier research capture and from **unverified** claims. Machine-readable outputs: `screenshots/after-mockup/capture-report.json` (render metrics per page/width) and `screenshots/after-mockup/prototype-checks.json` (interaction checks).

---

## 1. Inherited baseline (not re-captured in this run)

The “before” screenshots in `screenshots/before/` are the captures produced by the research phase of this task earlier on 2026-12-26, from the unmodified app via `yarn start`, headless Chromium, 1440×900 and 390×844, full page, plus four state captures (article mid-scroll, definition popup, mobile drawer, sidebar expanded). They were re-checked in this run for:

- file presence and pixel dimensions (`home-1440.png` etc.), and
- the claims quoted in `design-direction.md` against the repo source and `research/baseline/report.json` / `metrics.json` (e.g., no footer in source, sidebar closed by default in `Sidebar.jsx`, `#9CA3AF` metadata classes, 450px scroll width on `/blog/swift-concurrency` at 390 in `metrics.json`).

They were **not** re-photographed this run. The dev server was not started in this task (no `src/` or `public/` changes were made), so the “before” images remain the record of the unmodified site.

## 2. Prototype rendering (this run)

All eight prototype pages (`home`, `writing`, `reads`, `article`, `read`, `projects`, `resume`, `states`) were rendered from `file://` at 1440×900 and 390×844, full-page, into `screenshots/after-mockup/`. Zero browser console/page errors on all 16 captures.

### Overflow sweep (document.scrollWidth vs viewport) — measured

| Page | 320 | 390 | 768 | 1024 | 1200 | 1440 | 1920 |
|---|---|---|---|---|---|---|---|
| home | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |
| writing | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |
| reads | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |
| article | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |
| read | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |
| projects | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |
| resume | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |
| states | 320 ✓ | 390 ✓ | 768 ✓ | 1024 ✓ | 1200 ✓ | 1440 ✓ | 1920 ✓ |

At 390 on the Swift article, `document.scrollWidth = 390`; the `<pre>` has `overflow-x: auto`, clientWidth 350, scrollWidth 362 (the code scrolls inside its block, not the page). The old 60px page overflow is therefore not present in the prototype.

**Bugs found by these measurements and fixed during design:**
- `states.html` overflowed at 390 (494px) from nowrap type-spec notes → type rows stack and wrap below 640px.
- `states.html` overflowed at 320 (329px) and 1024 (1049px) from fixed-width phone frames and definition cards inside grid cells → phone frames/cards made fluid.
- The prototype mobile menu initially did not open (an inline `onclick` containing double-quoted SVG broke the attribute) and then, once fixed, the panel was 56px tall because it sat inside the `backdrop-filter` header (which becomes the containing block for fixed children). Panel moved outside the header; opens 796px tall. **Production must render the mobile panel outside any `backdrop-filter` ancestor (or portal it).**
- `dl` default margin added 17px under the spec strip before it was converted from `<dl>` to plain blocks.

### Computed style spot checks — observed

| Check | Result |
|---|---|
| Home `h1` | 56px / 600 at 1440; 48px at 768; 36px at 390 |
| Page `h1` (index pages) | 48px / 600 at 1440; 40 at 768; 32 at 390 |
| Article `h1` | 48px at 1440 (2 lines); 32px at 390 (2 lines) |
| Article body | 19px / 30.02px line-height desktop; 18px / 28.8px mobile; computed font stack starts `"New York", ui-serif, Georgia, "Noto Serif", …` |
| Code block | background rgb(29,29,31); Geist Mono 15px; Geist Mono webfont status `loaded` on article/states |
| Inter webfont | status `loaded` on all captures; body/heading text renders in Inter in these screenshots |
| Contents rail | `display: none` at 390/768/1024; `display: block; position: sticky` at 1200/1440/1920; article column 680px at 1440 |
| TOC anchors | 3 `href`s match the 3 generated `h2` ids on the Swift article | 
| Grid behaviour | home work grid 1 column at 320–768, 3 columns at ≥1024; nav links hidden <768, flex ≥768 |
| Nav height | 48px on all pages |
| Mobile menu | opens 796px tall, 5 rows at 56px each; `aria-expanded` true; label “Close menu”; second click closes; Escape closes and returns focus to the menu button; focus moves to first link on open (observed: active element “Home”) |
| Hover | `.link-arrow` default rgb(0,102,204) no underline → hover rgb(0,79,158) + underline + chevron `translateX(2px)` (matrix 1,0,0,1,2,0) |
| Keyboard focus | Tab 1 focuses `.skip-link` (top: 12px, outline 2px solid rgb(0,113,227), offset 3px); Tab 2 focuses the wordmark with the same ring |
| Reduced motion | with `prefers-reduced-motion: reduce`: transitions compute to 1e-05s; `html` scroll-behavior auto |
| Anchors/alt | home: 1 `h1`, avatar `alt="Abdhi"`, all `target="_blank"` links include `rel` with `noopener`; primary buttons 44px tall |
| Console errors | 0 across 16 captures |

### Contrast — computed

All ratios in `contrast-report.md` were computed from token hex values with the WCAG 2.2 formula by script (no manual arithmetic). Key results: ink 16.83:1, secondary 5.07:1 (4.66:1 on `#f5f5f7`), link 5.57:1 (5.11:1 on alt), primary button label 4.70:1, focus ring 4.70:1, code 15.46:1, badge 6.79:1. Deliberately excluded combinations are listed (e.g. `#86868b` small text 3.62:1, secondary text on `#e8e8ed` 4.15:1, `#0071e3` text on alt band 4.31:1).

### Images inspected

Screenshots were reviewed by eye (vision inspection) at full page and at crops for: home hero/spec strip, selected work cards, writing rows, contact/footer, reads index, article header + prose + code, projects rows, resume, mobile home, mobile article, mobile projects, and the definition-state cards/sheets. No clipping or overlap was reported; the reviewer model is not a substitute for a human designer's eye and its phrasing was not used as evidence for claims.

---

## 3. Not verified (be explicit)

- **The app itself was not modified or rebuilt.** No `yarn test`, `yarn build`, `yarn start`, axe or Lighthouse run was performed this run, because the deliverable is design-only. Acceptance checks in `spec.md` are for the implementer.
- **SF Pro / New York were not seen.** This Linux container lacks Apple fonts; prototypes rendered Inter (the designed non-Apple fallback) and a local serif resolved from `ui-serif/Georgia/Noto Serif/Charter`. Apple-device rendering of SF Pro and New York is unverified; the tracking/leading values come from Apple's own CSS, not from matching Apple's render.
- **Exact Linux serif face** chosen by Chromium was not queried; screenshots show a transitional serif consistent with Noto Serif/Liberation Serif.
- **Safari, Firefox, iOS Safari, Android Chrome** were not tested; layout relies on widely supported flex/grid, `backdrop-filter` with `-webkit-` prefix, `text-wrap: balance` (progressive), `gap`, custom properties.
- **Screen reader announcements** (VoiceOver/NVDA), **real keyboard-only traversal** beyond the first two Tabs, **200% zoom**, and **WCAG conformance** were not verified. `spec.md` lists what the implementer must test.
- **Contrast of translucent surfaces** (nav 72%, popup 94%, mobile panel 97% white over content) was not measured over varying backgrounds; tokens/contrast report state this limitation.
- **Definition popup logic** (network, cache, fallback, rate limits) was not exercised; `states.html` shows synthetic sample results clearly labelled. The real API/Worker was not touched.
- **The focus trap and scroll lock for the mobile menu** are described for production but not implemented in the static prototype (the prototype toggle only opens/closes and returns focus on Escape).
- Baseline screenshots were captured in the earlier research phase; their server/browser version details are in `research/README.md`.

## 4. Reproducing these checks

The working scripts were kept outside the repo (scratch). To re-run from a checkout, install `playwright-core` in a scratch directory and point `executablePath` at a Chromium build, then:

1. render `docs/redesign/prototypes/*.html` at 1440×900 and 390×844 full-page → `screenshots/after-mockup/`;
2. repeat at 320/390/768/1024/1200/1440/1920 and compare `document.documentElement.scrollWidth` with `innerWidth`;
3. re-run the hover/Tab/Escape checks recorded in `prototype-checks.json`.

No build step is needed for the prototypes; they are plain HTML/CSS with three local woff2 files (Inter variable, Geist Mono 400/500 — licences beside them).
