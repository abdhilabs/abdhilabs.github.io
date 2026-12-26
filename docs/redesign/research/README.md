# Research archive — abdhilabs.com redesign

Everything in this folder was collected before the direction in [`../design-direction.md`](../design-direction.md) was written. Originals are preserved; summaries are labelled as summaries.

| Path | What it is | Status |
|---|---|---|
| `codebase-inventory.md` | Route/component inventory of the repo as found (styling locations, values in use, inconsistencies). | Analysis of source |
| `baseline/` + `baseline-critique.md` | Real screenshots of the running site (1440×900 and 390×844, every route + 4 state captures: article mid-scroll, definition popup, mobile drawer, expanded sidebar), `report.json`, `metrics.json` (computed styles), and an observation/interpretation critique. | Captured 2026-12-26 from `yarn start` |
| `baseline-smoke/` | Earlier smoke captures used to confirm the dev server and screenshot tooling. | Superseded by `baseline/` |
| `apple-principles.md` | Synthesis of Apple web/HIG evidence into transferable principles, with measured vs. HIG-stated vs. inferred clearly separated. | Summary with quotes + links |
| `apple-sources/` | **Original** downloaded HTML + CSS + response headers from apple.com and developer.apple.com HIG pages, with `MANIFEST.md` (URL, retrieval time, HTTP status, bytes, SHA-256) and `css/MANIFEST.txt`. | Unmodified originals |
| `apple-measured-values.md` | Values extracted from `apple-sources/css/*.css` (type ramp, colours, layout widths, radii, focus, motion, shadows) and their limits. | Measurement |
| `tools/` | The scripts that produced the captures (`shoot.mjs`, `states.mjs`, `metrics.mjs`, `analyze_css.py`, `fetch_sources.py`, `fetch_css.sh`). `playwright-core` was installed under `tools/node_modules` during the run and is **not** kept in this repo; install it (`yarn add --dev playwright-core` or `npm i playwright-core` in `tools/`) and point `executablePath` at a Chromium build to re-run. | Scripts kept, dependency not vendored |
| `style-counts.js` | Counts of Tailwind utility usage before the redesign. | Snapshot |

## Capture conditions

- Node used: the machine's Node (`v22.23.1` on this host; AGENTS.md targets Node 20 in CI — the dev server started and rendered, but the redesign itself is not code and was not built here).
- Browser: headless Chromium 1259 via `playwright-core`, viewport 1440×900 and 390×844, deviceScaleFactor 1, `colorScheme: 'light'`, `reducedMotion: 'no-preference'`.
- Console errors during baseline capture: 0 on all captured routes (`baseline/report.json`).
- The baseline captures were taken from the running **unmodified** app in `src/`; nothing under `src/` was changed for this research.
- `research/` originally lived at the repo root; it was moved to `docs/redesign/research/` so all design deliverables sit together. `tools/` scripts still contain absolute paths from that run (`/root/projects/abdhilabs.github.io/research/...` in some places) — update them if re-running.

## Gaps

- Definition popup was captured once (state `definition-popup.png`) but its API was not exercised against a live `/api/define` Worker; sample content in the redesign's `states.html` is labelled synthetic.
- No user testing, analytics, or search-console data was available or used.
- Safari/Firefox rendering was not captured.
