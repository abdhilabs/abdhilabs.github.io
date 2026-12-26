# Handoff — for the implementer (`stack`)

**Read in this order:** [`design-direction.md`](design-direction.md) → [`spec.md`](spec.md) → [`tokens.css`](tokens.css) + [`tailwind-theme.proposal.js`](tailwind-theme.proposal.js) → open [`prototypes/home.html`](prototypes/home.html), [`prototypes/article.html`](prototypes/article.html), [`prototypes/states.html`](prototypes/states.html) in a browser → look at [`screenshots/compare/`](screenshots/compare/) for before/after.

## What this is

A design-only deliverable for the abdhilabs.com redesign. The direction is **Native Restraint**: an iOS-faithful shell (persistent translucent 48px bar, system-sans type ramp, `#f5f5f7` bands, hairlines, one blue, 44px targets, measured motion) wrapped around a reading-first article view (680px, serif prose, ink code blocks, contents rail) and a “spec strip” of real facts on the home page. Light theme only. Nothing under `src/` was changed; the working tree only gained `docs/redesign/`.

## Build order (suggested sequence of PRs / commits)

1. **Foundations.** Copy `tokens.css` into `src/styles/tokens.css` (or into `index.css` before the Tailwind layers); merge `tailwind-theme.proposal.js` into `tailwind.config.js`; add `@fontsource-variable/inter` (only if the owner approves — it is a 48KB OFL woff2) and import it; keep `@fontsource/geist-mono`; remove the iA Writer Quattro `@font-face` usage; add global focus ring, selection, reduced-motion, skip link; reset `dl/dd/dt`; set `ThemeProvider` to default `'light'` regardless of OS and stop rendering the toggle.
2. **Chrome.** Rewrite `Layout` with `SiteHeader`, mobile menu panel, `SiteFooter`; delete `Sidebar` usage and `SidebarProvider`/`useSidebar`; keep Helmet canonical logic. **Render the mobile panel as a sibling of the header, outside any `backdrop-filter` element** (a `backdrop-filter` ancestor becomes the containing block for `position: fixed`; the prototype hit this — the panel rendered 56px tall until moved).
3. **Reading path.** Split `PostsSection` into index + article; build `PostRow`, year groups, `ArticleProse` (react-markdown components for `h2` ids, external links, tables, code/pre), contents rail (≥1200 only), article end matter; restyle `AgentAttribution`; add loading/empty/error/not-found states.
4. **Home.** Rewrite `HomePage` (hero, spec strip, selected work cards with stretched-link pattern + separate GitHub link above the overlay, recent writing, get-in-touch band).
5. **Projects + Resume.** Rewrite both pages with the project-feature and sticky-aside layouts.
6. **Definition popup.** Restyle `DefinitionPopup.jsx` to the card/sheet spec, keeping every string, role, attribute and `data-testid` the existing tests assert; do not touch `DefinableArticle` logic, hooks, client, cache or Worker.
7. **Verify.** Run the acceptance checklist in `spec.md` §11 on the real app at 1440 and 390, plus 320/768/1024/1200; run `CI=true yarn test --watchAll=false` and `yarn build`.

## Non-negotiables

- Routes, slugs, URLs, canonical/Helmet behaviour, and `public/**` content are unchanged. Visible nav label “Writing” for `/blog`; URL stays `/blog`.
- All colour/text pairs come from `contrast-report.md`; never use `#86868b` or `#d2d2d7` for small text, never secondary text on `#e8e8ed`.
- Light theme default. No dark theme in this pass.
- Persistent 48px top bar with the four destinations at ≥768, 44×44 menu at mobile, footer on every page.
- Article column 680px, prose serif 19px (18 mobile), code blocks `#1d1d1f` with internal horizontal scroll only — `document.scrollWidth === viewport` at 320–390.
- Focus ring visible everywhere (2px #0071e3, 3px offset; #2997ff on ink), skip link, 44px targets, reduced motion honoured.
- All existing tests pass unchanged.

## Where the risk is

| Risk | Why | Guard |
|---|---|---|
| `backdrop-filter` + fixed mobile panel | Creates a containing block; panel collapses | Sibling/portal outside header; test at 390 |
| Sticky header hides focused anchors | WCAG 2.4.11 | `scroll-padding-top` + `scroll-margin-top` on `h2/h3` (already in tokens/prototype) |
| Markdown prose overflow at 390 | Baseline had 60px page overflow | `min-width:0` on grid/flex children; `pre/table` own scroll + `max-width:100%`; test `/blog/swift-concurrency` |
| Stretched card link blocking the GitHub link | Overlay stacks above siblings | title `a::after { z-index:1 }`, source link `position:relative; z-index:2`; verify both by mouse and keyboard |
| Definition popup tests/strings | Tests assert copy, role, testids | Keep strings/attrs; only CSS/structure changes; run `DefinableArticle.test.jsx` |
| Removing iA Writer Quattro | It is an owner-visible identity decision | `--font-reading` is the single switch; owner decision #1 in `design-direction.md` |
| Proposed home copy | Headline/subhead/spec cells are proposals built from real data | Owner approval before merge; all other strings exist in the repo |
| Inter dependency | Adds a 48KB font + `package.json` change | Owner decision #4; dropping it leaves `--font-sans` on OS fonts |
| ThemeProvider auto-dark | Current code follows `prefers-color-scheme` | Force `'light'` default and hide toggle, otherwise Apple-style light design renders dark for dark-OS users |
| Transactional behaviour | No network calls added; define feature untouched | Do not “improve” the define hook/client in this pass |

## Must stay untouched

`public/` (markdown, `posts.json`, images, `_headers`), `worker/` (site + define), `wrangler.toml`, `scripts/` (prerender, smoke test), `.github/`, `src/utils/define/*`, `src/hooks/useWordDefinition.js`, `src/components/define/DefinableArticle.jsx` logic, deploy/Cloudflare settings. `package.json` only for `@fontsource-variable/inter` if approved. No secrets, hostnames or deploy details in the repo or PR description.

## What to send back for review

- Screenshots of every route at 1440 and 390 from the real app (not the prototypes) next to `screenshots/compare/`.
- Which owner decisions were taken (reading face, home copy, nav label, Inter, dark).
- Test output (`CI=true yarn test --watchAll=false`), `yarn build` output, and the manual checks you actually performed (keyboard, reduced motion, mobile menu, define popup) — plus anything you could not verify.
