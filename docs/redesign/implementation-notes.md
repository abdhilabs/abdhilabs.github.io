# Implementation notes — redesign branch `redesign/apple-light`

Implementation of the approved “Native Restraint” design from `docs/redesign/spec.md`, `tokens.css`, `tailwind-theme.proposal.js` and `prototypes/`. This document records what changed, the acceptance checklist, the real verification output, and the places where the spec, prototype or current copy needed a judgement call.

## Owner decisions taken

1. Reading face: serif stack (`New York → ui-serif → Georgia → Noto Serif → Charter`) via `--font-reading`; no other style references the face directly, so pointing `--font-reading` at iA Writer Quattro reverts it in one line.
2. Home copy: proposed headline, subhead and four spec-strip cells approved as-is.
3. Nav label: “Writing” for `/blog`; URL unchanged.
4. Inter fallback: `@fontsource-variable/inter@6.0.0` added (SIL OFL 1.1). One latin variable woff2 (46,628 bytes) is vendored at `src/assets/fonts/inter/inter-latin-variable.woff2` and declared with `font-display: swap`; the package CSS (all subsets) is intentionally not imported so only one font file ships.
5. Dark mode: deferred. `ThemeProvider` forces light regardless of OS preference; the theme toggle and sidebar context are removed.

## What changed

- **Tokens and Tailwind:** `src/styles/tokens.css` is a verbatim copy of `docs/redesign/tokens.css` imported before `@tailwind base`; `tailwind.config.js` now carries the proposal’s `screens`, colour roles, fonts, type scale, spacing, radii, shadows, motion, and z-index (shadcn HSL keys kept for unused `ui/` primitives). No new raw hex values or Tailwind palette classes in redesigned components.
- **Base layer:** `src/index.css` defines the Inter face, imports Geist Mono + tokens, keeps the established base resets, adds focus-visible ring (2px `#0071e3`, 3px offset; `#2997ff` on ink surfaces), selection, skip link, reduced-motion handling, and the component layer ported from the prototypes. iA Writer Quattro `@font-face` rules were retired; its font files remain in `src/assets/fonts/ia-writer-quattro/`. `src/App.css` was deleted.
- **Theme/layout:** `src/App.js` drops `SidebarProvider`; `Layout` renders skip link → `SiteHeader` → `<main id="main" tabIndex={-1}>` → `SiteFooter`, keeps the existing Helmet canonical/OG logic. `Sidebar.jsx` and `ThemeToggle.jsx` removed. New `SiteHeader`, `MobileMenu` (portal to body so the header’s `backdrop-filter` never becomes the fixed panel’s containing block; 44×44 button, focus trap, Escape/route/resize close, focus return, scroll lock) and `SiteFooter` (“Site” + “Elsewhere”, current year, type credit).
- **Writing / Reads:** `PostsSection` is now a thin loader; `PostIndex` renders the page head + year groups (newest first) with shared `PostRow`; `ArticleView` + `ArticleProse` render one article path for both sections (680px column, kicker, deck, meta, reading tip, serif prose, ink code blocks with internal scroll, contents rail ≥1200px, end matter + back link). Explicit loading skeleton, empty, error (“Try again” re-runs the fetch via `useBlogPosts.reload`), and post-not-found states were added. `AgentAttribution` is the provenance badge.
- **Home:** hero with identity row, approved copy, actions and spec strip; selected-work cards with stretched title link and a separate 44px GitHub target above the overlay; recent writing with cross-link to Reads; get-in-touch band.
- **Projects / Resume:** project-feature rows (72px icon column, chips that wrap, external link semantics; `Open project` + `Source on GitHub` only when the URLs differ); resume sticky aside + hairline entries + chip walls.
- **Definition lookup:** `DefinitionPopup.jsx` restyled to the translucent 340px anchored card / mobile bottom sheet with grabber, backdrop, 44px close button and the six result states. All strings, roles, `aria-labelledby`, `aria-live`, focus-in/return, close paths, `data-define-ignore` and `data-testid="fallback-badge"` are preserved. Logic in `DefinableArticle`, `useWordDefinition`, `defineClient`, `fallbackProviders`, `text.js`, `defineCache` is untouched.
- **Data:** `profileData.bio` markup changed from `<b class="gray/shadcn">` to `<strong>` without changing a word.

## Deliberate differences and conflict resolutions

| Item | Spec vs prototype | Resolution |
|---|---|---|
| Writing index subhead | Spec says use `BLOG_CONFIG.description` (quoting the short sentence); the existing config string is longer: “Writing by Abdhi — iOS Engineer. Articles on iOS development, Swift, and software engineering.” | Kept `description` unchanged for Helmet/meta and added `intro: 'Articles on iOS development, Swift, and software engineering.'` (the sentence in the spec/prototype) as the visible subhead. Page title and meta description stay unchanged. |
| Reads article badge | Spec §4.4 puts the badge in the meta row and in the reading-tip row prose; `read.html` renders date · read time in the meta row and badge + tip together in the row below. | Followed the prototype: meta = date · dot · read time; reading-tip row = badge + “Select a word to look it up in context.” The badge is present in the head, every row, and the end matter. |
| AI (`llm`) popup links | `states.html` shows Translate/Wiktionary links on the AI state; spec §4.8 says links render only for fallback and notfound (as in current logic). | Followed the spec for behaviour: no links on the AI state; links on fallback and notfound. |
| Article back link label | `AGENT_SECTION.backLabel` is “Back to reads”; spec/prototype use “Back to Reads” / “Back to Writing”. | Derived the label from `config.heading` (which still comes from `agentSection.json`: “Reads” / “Writing”), giving “Back to Reads” / “Back to Writing”. The `backLabel` field remains in the data/config untouched. |
| Home card height | Prototype GitHub link is a small inline link; spec §4.1 requires the GitHub link to be a separate **44px-height** target. | Kept 44px min-height; cards grow ~21px each (home page +20px at 1440, +62px at 390). All other route landmark deltas vs prototypes are ≤~13px except font line-height rounding on resume/article. |
| Contents rail active state | Spec asks for `aria-current` from an IntersectionObserver. | IO triggers updates, plus a rAF-throttled scroll calculation picks the last h2 above the sticky bar so jumps/anchors and the last section stay correct. `ArticleProse` components are module-stable and memoised so updating the active link does not remount prose. |
| Code/table scroll | Spec requires code/tables scroll inside the block, page must not overflow at 320–390. | `pre` and `.prose-table` wrappers get `tabIndex={0}` (table wrapper also `role="region" aria-label="Table"`); this resolved axe `scrollable-region-focusable` at 390. `pre:focus-visible` uses the on-ink ring `#2997ff`. |
| Duplicate meta/canonical | `public/index.html` ships static `robots`/`description`/canonical tags and Helmet adds its own. | Pre-existing behaviour and files under `public/` were off-limits; left as is. The not-found Helmet still emits `noindex` and the section canonical; both are present in the DOM alongside the static tags. |

## Verification (real output)

Commands:

```sh
CI=true yarn test --watchAll=false    # 8 suites, 50 tests passed
yarn build                            # compiled; prerender wrote 13 route shells + sitemap.xml + robots.txt
```

- Tests include the pre-existing 43 plus new pure tests for heading slugs/rail extraction, project stack derivation, reading time, and a `MobileMenu` focus-trap/Escape/return test (Jest resolves `react-router-dom` via a local virtual mock because CRA’s Jest doesn’t support RR7 package exports).
- Screenshots: `docs/redesign/screenshots/after/` — all seven routes at 1440×900 and 390×844 (full page), plus `definition-popup-1440.png` / `definition-popup-390.png` (mobile sheet). Captured from the real dev server with Playwright/Chromium at DPR 1, light scheme. `report.json` holds per-capture title/scrollWidth/errors (zero console errors).
- Machine checks: `docs/redesign/screenshots/after/verification.json` — 49 route×width combinations (320, 390, 640, 768, 1024, 1200, 1440) with **zero horizontal overflow**; axe-core 4.14.1 run on all seven routes at 1440 and 390 with **zero violations**; measured header 48px sticky translucent, active-nav underline ink 2px, skip link first Tab + Enter to `#main`, focus ring values on tab order, reduced-motion + dark-OS forced light results, article typography (prose 19px serif / 30.02px), pre bg `#1d1d1f`, TOC shown at 1200 / hidden at 1024, mobile menu 44×44 button / 56px rows / full-height portal panel / trap / Escape / route-close focus return, home card overlay and 44px source link hit-testing, all six popup states + mobile sheet (serif POS, Indonesian row, fallback badge, links, footers, close by Escape/button/outside), list loading/error+retry/empty/not-found, article loading skeleton, external-link `target/rel/sr-only`, and popup focus return to the previously focused control.
- Landmark comparison against the prototypes (same browser, both pages) shows matching container widths, type sizes and section positions within ~1–4px; the intentional card-height difference above accounts for the home delta, and the blog/resume/article deltas are text-wrap/font-metric rounding.

### Not verified / unresolved

- No physical Apple device was available; SF Pro / New York rendering was not observed (Linux Chromium resolves Inter + a system serif). No Safari/Firefox pass.
- Lighthouse was not run (only axe-core 4.14.1); no real screen-reader session — keyboard traversal and live-region/dialog semantics were checked via automated DOM/browser assertions.
- Pre-existing duplicate static meta tags in `public/index.html` (see table) remain because `public/` is out of scope.

## Acceptance checklist (spec §11)

**Foundations**
- [x] Tokens wired in Tailwind and CSS; no new raw hex or Tailwind palette classes in redesigned components.
- [x] Fonts: Apple stack with Inter fallback, serif reading stack, Geist Mono; no iA Writer Quattro in computed styles.
- [x] Global focus ring 2px `#0071e3` / 3px offset, `#2997ff` on ink surfaces, verified on tab order and code blocks.
- [x] Skip link appears on first Tab and jumps to `#main` (focus moves to main, no main outline).
- [x] Reduced motion removes transforms/transition duration but keeps colour/underline states; scroll-behavior auto.
- [x] Light theme default regardless of OS colour scheme; no theme toggle in DOM.

**Chrome**
- [x] 48px translucent sticky header with Writing/Reads/Projects/Resume at ≥768 and ink 2px underline on active routes including article routes.
- [x] At 390: 44×44 menu button opens portal panel with 56px rows, focus trap, Escape/route close, focus return, scroll lock.
- [x] Footer on every route with Site/Elsewhere links, current year and type credit.
- [x] 980px container / 24px gutters, centred; no horizontal scroll 320, 390, 640, 768, 1024, 1200, 1440.

**Home**
- [x] Hero identity, 56px display H1, subhead, primary button + arrow link.
- [x] Spec strip with 4 labelled facts; 2×2 mobile; hairlines on desktop.
- [x] Selected work shows 3 real projects; whole card clickable; separate 44px GitHub link with new-tab note.
- [x] Recent writing shows 4 newest posts; cross-link to Reads.
- [x] Get in touch band with email + three social links.

**Writing / Reads**
- [x] Page head + year groups newest first + rows with date, title, excerpt, read time, chevron.
- [x] Reads adds intro + badge in head and badge on every row.
- [x] No “Select a post to read” pane, no sidebar.
- [x] Loading skeleton, empty, error + Try again, and post-not-found states exist and were exercised (index + article + Reads not-found).

**Article**
- [x] Kicker, title, deck, meta (date · read time · By Abdhi / badge in Reads tip row), reading tip.
- [x] Prose serif 19px/1.58 (18px mobile), sans H2/H3, ink code blocks, links restyled, classic markdown styled.
- [x] Contents rail ≥1200 with working h2 links + active state; hidden below.
- [x] More in Writing/Reads + back link; Reads shows About this piece + badge with real `source_author`.
- [x] `/blog/swift-concurrency` at 390: `document.scrollWidth === 390`; code scrolls inside pre (pre scrollWidth 362–434 vs clientWidth 350).
- [x] Tap/select a word and select + `d`/Enter opens popup; Escape, close button, outside click close it; focus returns.
- [x] All six popup states match §4.8; DefinableArticle tests pass unchanged.

**Projects / Resume**
- [x] Projects: FEATURED label, 72px tile column, title/tagline/description/chips/actions; chips wrap; external semantics.
- [x] Resume: ≥900 sticky identity/contact aside, hairline entries, all data rendered verbatim, chips wrap.

**Quality gates**
- [x] `CI=true yarn test --watchAll=false` passes (50 tests).
- [x] `yarn build` passes including prerender (13 routes logged).
- [x] Visually compared against `screenshots/after-mockup/` at 1440 and 390 for every route; intentional differences noted above.
- [x] Keyboard-only pass completed; axe-core run recorded; unresolved items listed above.
- [x] No files outside `src/`, `tailwind.config.js`, `package.json`/`yarn.lock` and the required `docs/redesign/` artifacts changed; no secrets/hostnames/deploy details added; `public/`, `worker/`, `wrangler.toml`, `scripts/`, `.github/` untouched.
