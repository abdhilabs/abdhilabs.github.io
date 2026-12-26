# abdhilabs.com redesign — design deliverables

Design-only package for the Apple-style, light-theme redesign of [abdhilabs.com](https://abdhilabs.com). No application code was changed; everything lives under `docs/redesign/`.

## Read in this order

1. **[`design-direction.md`](design-direction.md)** — the idea (“Native Restraint”), the evidence behind it, what was rejected, open owner decisions, honest limits.
2. **[`spec.md`](spec.md)** — the implementation contract: foundations, chrome, page anatomy, states, responsive table, accessibility, do/don’t, acceptance checklist.
3. **[`tokens.css`](tokens.css)** + **[`tailwind-theme.proposal.js`](tailwind-theme.proposal.js)** — the token set and its Tailwind mapping.
4. **[`prototypes/`](prototypes/index.html)** — self-contained static HTML reference (open `index.html` in a browser; no build step).
5. **[`screenshots/`](screenshots/README.md)** — real captures: `before/`, `after-mockup/`, `compare/` (before vs after side by side).
6. **[`handoff.md`](handoff.md)** — short brief for the implementer: build order, non-negotiables, risk table, what must stay untouched.
7. **[`contrast-report.md`](contrast-report.md)** — computed WCAG ratios for every token pair, plus pairs deliberately not used.
8. **[`verification.md`](verification.md)** — what was measured, what was not verified, bugs found and fixed while designing.
9. **[`research/`](research/README.md)** — pre-direction evidence: codebase inventory, captured Apple sources + measured CSS values, current-state screenshots and critique.

## Prototypes at a glance

| File | Represents |
|---|---|
| `prototypes/index.html` | Prototype index with links |
| `prototypes/home.html` | `/` — hero, spec strip, selected work, recent writing, contact |
| `prototypes/writing.html` | `/blog` — year-grouped writing index |
| `prototypes/reads.html` | `/reads` — index with provenance badge |
| `prototypes/article.html` | `/blog/swift-concurrency` — full article with prose, code, contents rail |
| `prototypes/read.html` | `/reads/knowing-is-not-doing` — full Reads article (8 headings) |
| `prototypes/projects.html` | `/projects` — spec-style project rows |
| `prototypes/resume.html` | `/resume` — sticky identity aside + resume document |
| `prototypes/states.html` | Tokens, type scale, component states, define popup states, mobile nav, loading/empty/error |

Shared assets: `prototypes/assets/prototype.css` (prototype-only component layer), `prototypes/assets/fonts/` (Inter variable + Geist Mono 400/500 with OFL licences), `prototypes/assets/img-avatar.webp` (copy of `public/images/img-avatar.webp` for portability).

## Summary of the direction in one line

A persistent translucent iOS-style bar and system-sans type hierarchy over white/`#f5f5f7` bands, a four-fact spec strip instead of marketing decoration, and a 680px serif reading view with ink code blocks — light theme only, measured motion, designed states, all contrast computed.
