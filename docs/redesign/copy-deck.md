# Home page copy deck — abdhilabs.com

**Branch:** `redesign/apple-light` · **Prepared:** 2026-12-26 · **Task:** `t_47063fe8`
**Basis:** the owner's locked decisions (headline, subhead, daily stack, title) and Pur's review in `hero-copy-review-t_1bbd4f69.md`.
**State:** no file under `src/`, `public/` or `scripts/` was edited to produce this deck. This document is the copy contract; §4 is written so an implementer can apply it line by line.

Two characters matter when copying:

- The dash in `Software Engineer – iOS` is an **en dash** (U+2013), not a hyphen. See §2.
- The apostrophe in `I argue with Xcode so you don’t have to.` is a **right single quotation mark** (U+2019), the same curly apostrophe already used in JSX in this app (`Can’t look this up.`, `doesn’t exist`). A literal U+2019 needs no HTML entity escape in JSX, and keeps the display sentence consistent with the rest of the interface.

---

## 1. Final strings

All values are exact and copy-paste ready.

### 1.1 Hero

| Element | Final string | Renders at |
|---|---|---|
| Headline (`h1`) | `Software Engineer – iOS` | `src/pages/HomePage.jsx` `.t-display` |
| Subhead | `I argue with Xcode so you don’t have to.` | `src/pages/HomePage.jsx` `.hero-sub` |
| Primary action (unchanged) | `See selected work` | → `/projects` |
| Secondary action (unchanged) | `Read the writing` | → `/blog` |
| Identity row name (unchanged) | `Muhamad Riza Abdhi Purnama` | `profileData.name` |
| Identity row meta | `Bandung, Indonesia` | `src/pages/HomePage.jsx` `.identity-meta` |

The identity row now shows the location only. The role appears once in the first viewport, in the `h1`.

### 1.2 Spec strip (four cells)

| # | Value | Label | Basis |
|---|---|---|---|
| 1 | `5 years` | `iOS apps in production` | NBS dates, July 2021 → December 2026 |
| 2 | `NBS` | `Apps for banking, fintech, e-commerce, and media` | current employer; confirmed domain list |
| 3 | `From scratch` | `Apps taken from setup to production release` | `resumeData` highlight: "Built several projects from scratch, from initial setup to production release" |
| 4 | `Swift · SwiftUI` | `Daily stack · MVVM architecture` | owner's daily-stack decision; CV skills |

Each fact in the first viewport now appears once: role in the `h1`, location in the identity row, tenure, employer, domains, build scope and stack in the four cells. The subhead carries no factual claim, so it repeats nothing.

TCA and SwiftData have left the hero. They remain on the Socgent and Blockr project cards below, where they are true.

### 1.3 Title and data strings that must match the `h1`

| Field | Final string |
|---|---|
| `profileData.title` (`src/data/mock.js`) | `Software Engineer – iOS` |
| `resumeData.experience[0].role` (`src/data/mock.js`) | `Software Engineer – iOS` |
| `resumeData.experience[0].period` (unchanged) | `July 2021 — Present` |
| `resumeData.experience[0].highlights[0]` | `Delivered multiple iOS applications across banking, fintech, e-commerce, and media` |
| JSON-LD `jobTitle` (`public/index.html`) | `Software Engineer – iOS` |
| Footer identity line (`src/components/layout/SiteFooter.jsx`) | `Muhamad Riza Abdhi Purnama — Software Engineer – iOS in Bandung, Indonesia. Writing about Swift, SwiftUI, and the craft around them.` |

`profileData.title` is what the `/resume` aside renders as the role, so the resume aside now carries the same title as the `h1` without editing `ResumePage.jsx`. No `Senior` appears anywhere.

### 1.4 One-line description for the three meta places

147 characters. Must be byte-identical in all six locations:

```text
Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media.
```

Locations: `public/index.html` lines 9, 17, 21 and 36 (meta description, `og:description`, `twitter:description`, JSON-LD `description`); `src/components/layout/Layout.jsx` line 9 (`defaultDescription`); `scripts/prerender-routes.js` line 15 (`HOME_DESCRIPTION`).

### 1.5 Section copy checked and kept (no edit needed)

| String | Where | Why it stays |
|---|---|---|
| `Longer pieces, written by an AI agent and curated by Abdhi: Reads.` | `HomePage.jsx` cross-link | agrees with the Reads intro and badge |
| `Articles on iOS development, Swift, and software engineering.` | `BlogPage.jsx` `intro` | accurate; no stale fact |
| `Longer reads that build on posts Abdhi found worth sharing. Written by an AI agent and curated by Abdhi.` | `agentSection.json` `intro` | agrees with the home cross-link |
| `AI-written, curated by Abdhi` | `agentSection.json` `badge` | unchanged |
| `Get in touch` / `The fastest way to reach me is email.` | `HomePage.jsx` contact band | accurate; email open decision in §6.1 |
| `Resume` / `A summary of my professional experience and education.` | `ResumePage.jsx` | accurate |

---

## 2. Title and dash rule

The brief typed the headline with a hyphen (`Software Engineer - iOS`) and the same brief states that the owner's title on the site, resume data and LinkedIn is `Software Engineer – iOS` with an en dash. The repo already uses en dashes in role lines (`Mobile Engineer – iOS`). This deck ships the **en dash** in every place the role title appears: `h1`, `profileData.title`, resume role, footer identity line, JSON-LD `jobTitle`. One character, one title, nothing to disagree.

If the owner prefers the hyphen, replace the en dash with `-` in all five places together; do not mix. The owned title is never "Senior".

---

## 3. Rewritten `profileData.bio`

`src/data/mock.js` line 10. Same shape as today: a double-quoted JS string, HTML allowed, `<strong>` for emphasis. The new text uses no apostrophes or double quotes, so it pastes into the existing double-quoted string without escaping.

### 3.1 Before (exact)

```js
  bio: "I'm an iOS engineer passionate about building <strong>seamless, high-performance apps</strong> that prioritize <strong>user experience</strong>, while ensuring <strong>clean, maintainable code</strong>. Known for a <strong>meticulous approach to best practices</strong> and delivering <strong>efficient, scalable, and well-structured solutions</strong>. Over the past <strong>4 years</strong>, I’ve delivered and maintained iOS apps across <strong>banking, e-commerce, fintech, media, and news</strong>.",
```

### 3.2 After (exact)

```js
  bio: "Software Engineer – iOS at NBS. Based in Bandung, Indonesia. I have built iOS apps since 2021 across <strong>banking, fintech, e-commerce, and media</strong>: some from initial setup to production release, others maintained with new features and bug fixes. Day to day I work in Swift and SwiftUI with MVVM. I build <strong>reusable UI components and internal design systems</strong>, and I review code for the projects I work on. Outside work, I build personal apps with <strong>TCA</strong> (Socgent, Blockr) and <strong>SwiftData</strong> (Socgent).",
```

Every clause traces to existing data:

- "Software Engineer – iOS at NBS" — `resumeData` role (after this pass) and employer.
- "Based in Bandung, Indonesia" — `profileData.location`.
- "built iOS apps since 2021" — NBS period starts July 2021.
- "banking, fintech, e-commerce, and media" — the confirmed domain list for this pass.
- "some from initial setup to production release, others maintained with new features and bug fixes" — `resumeData` highlights 2 and 6.
- "Swift and SwiftUI with MVVM" — CV skills plus the owner's daily-stack decision.
- "reusable UI components and internal design systems" — `resumeData` highlight 4.
- "review code for the projects I work on" — `resumeData` highlight 3.
- "TCA (Socgent, Blockr) and SwiftData (Socgent)" — `projectsData` tech lists. Blockr uses TCA and SQLite, **not** SwiftData, so SwiftData is attributed to Socgent only.

**Finding to know before applying:** `profileData.bio` currently has no render target on this branch. `src/index.css:277` styles `.bio strong`, but no component reads `profileData.bio`. The rewrite is still required as data (and as the source for CV/LinkedIn prose), but applying it will not change any rendered page.

---

## 4. Before → after, file by file

Line numbers are the current file on `redesign/apple-light`.

### 4.1 `src/pages/HomePage.jsx`

Spec strip, lines 13–18:

```js
// Before
const SPEC_CELLS = [
  ['4 years', 'Shipping iOS in production'],
  ['NBS', 'Mobile Engineer, iOS · since 2021'],
  ['5 domains', 'Banking, e-commerce, fintech, media, news'],
  ['Swift · SwiftUI', 'Daily stack, with TCA and SwiftData'],
];

// After
const SPEC_CELLS = [
  ['5 years', 'iOS apps in production'],
  ['NBS', 'Apps for banking, fintech, e-commerce, and media'],
  ['From scratch', 'Apps taken from setup to production release'],
  ['Swift · SwiftUI', 'Daily stack · MVVM architecture'],
];
```

| Line | Before | After |
|---|---|---|
| 52 | `<p className="identity-meta">{profileData.title} · {profileData.location}</p>` | `<p className="identity-meta">{profileData.location}</p>` |
| 56 | `I build iOS apps that feel like they belong on the device.` | `Software Engineer – iOS` |
| 59–60 | `iOS Engineer at NBS. Four years building Swift and SwiftUI apps for` followed by a newline and `banking, e-commerce, fintech, media, and news.` (two lines → one) | `I argue with Xcode so you don’t have to.` (single line) |

Resulting hero block (replaces current lines 55–61):

```jsx
          <h1 className="t-display" id="hero-heading">
            Software Engineer – iOS
          </h1>
          <p className="hero-sub t-subhead">
            I argue with Xcode so you don’t have to.
          </p>
```

Unchanged in this file: lines 63–67 (hero actions), section headings, cross-link, contact band. The four new cell values are distinct, so `key={value}` stays unique.

### 4.2 `src/data/mock.js`

| Line | Before | After |
|---|---|---|
| 7 | `title: "iOS Engineer",` | `title: "Software Engineer – iOS",` |
| 10 | `bio: "I'm an iOS engineer…"` (full text in §3.1) | `bio: "Software Engineer – iOS at NBS.…"` (full text in §3.2) |
| 25 | `role: "Mobile Engineer – iOS",` | `role: "Software Engineer – iOS",` |
| 30 | `"Delivered multiple iOS applications across banking, e-commerce, fintech, media, and news domains",` | `"Delivered multiple iOS applications across banking, fintech, e-commerce, and media",` |

Unchanged: line 26 (`period: "July 2021 — Present"`), education, skills, `projectsData`, `navigationItems`. Line 8 (`company: "Building apps at NBS(nbs.co.id)"`) is unused by any component and left alone.

### 4.3 `src/components/layout/Layout.jsx`

| Line | Before | After |
|---|---|---|
| 9 | `const defaultDescription = 'Abdhi — iOS Engineer. Portfolio, writing, and projects. Building seamless, high-performance iOS apps with Swift and SwiftUI.';` | `const defaultDescription = 'Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media.';` |

Line 8 (`defaultTitle`) is unchanged; see §6.2.

### 4.4 `public/index.html`

All four description lines (9, 17, 21, 36) take the §1.4 string verbatim; the JSON-LD `jobTitle` gets its own line below.

| Line | Before | After |
|---|---|---|
| 9 | `<meta name="description" content="Abdhi — iOS Engineer. Portfolio, writing, and projects. Building seamless, high-performance iOS apps with Swift and SwiftUI." />` | `<meta name="description" content="Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media." />` |
| 17 | `<meta property="og:description" content="Abdhi — iOS Engineer. Portfolio, writing, and projects. Building seamless, high-performance iOS apps with Swift and SwiftUI." />` | `<meta property="og:description" content="Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media." />` |
| 21 | `<meta name="twitter:description" content="Abdhi — iOS Engineer. Portfolio, writing, and projects. Building seamless, high-performance iOS apps with Swift and SwiftUI." />` | `<meta name="twitter:description" content="Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media." />` |
| 35 | `"jobTitle": "iOS Engineer",` | `"jobTitle": "Software Engineer – iOS",` |
| 36 | `"description": "iOS Engineer building seamless, high-performance apps with Swift and SwiftUI. Portfolio, writing, and open-source projects.",` | `"description": "Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media.",` |

Unchanged: lines 16, 20, 27 (`Abdhi | iOS Engineer` titles; §6.2), author, robots, `og:type`, `og:url`. The new description contains no `&`, `<`, `>` or quote characters, so no HTML or JSON escaping is required.

### 4.5 `scripts/prerender-routes.js`

| Line | Before | After |
|---|---|---|
| 15 | `'Abdhi — iOS Engineer. Portfolio, writing, and projects. Building seamless, high-performance iOS apps with Swift and SwiftUI.';` | `'Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media.';` |

Line 14 (`const HOME_DESCRIPTION =`) stays. No apostrophes in the new string, so the single-quoted JS literal needs no escaping. Lines 20 and 27–28, 41–42, 48–49, 132–134 are unchanged; see §6.3.

### 4.6 `src/components/layout/SiteFooter.jsx`

Not in the task's five-file list, but required by the footer identity line. One line:

| Line | Before | After |
|---|---|---|
| 15 | `Muhamad Riza Abdhi Purnama — iOS Engineer in Bandung, Indonesia.` | `Muhamad Riza Abdhi Purnama — Software Engineer – iOS in Bandung, Indonesia.` |

Line 16 (`Writing about Swift, SwiftUI, and the craft around them.`) is unchanged; JSX joins the two lines with one space, so the rendered sentence is §1.3's footer line. The em dash after the name is kept from the approved design; the en dash inside the title is part of the title.

---

## 5. Claim notes

### 5.1 Claims kept

| Claim | Basis |
|---|---|
| `Software Engineer – iOS` as the role title | Owner's locked decision; CV and LinkedIn title. "Senior" is excluded per the owner, even though Pur's review recommended it (review §1, §4). |
| `I argue with Xcode so you don’t have to.` as the subhead | Owner's locked decision. Pur's review §2 called it actively harmful for senior roles; recorded here as overruled by the owner, not overlooked. Xcode is named in the CV skills list, so the joke names a real tool. |
| `5 years` / `iOS apps in production` | July 2021 to December 2026 is 5 years and 5–6 months (5 years 5 months elapsed; 5 years 6 months counting both end months). The cell rounds down. It is true through June 2027; see §6.4. |
| `NBS` | Current employer in `resumeData`; the period stays `July 2021 — Present`. |
| `apps for banking, fintech, e-commerce, and media` | The confirmed domain list given for this pass and the list the CV carries. The old `5 domains` count and `news` are removed (Pur review §3–4). |
| `From scratch` / `Apps taken from setup to production release` | `resumeData` NBS highlight: "Built several projects from scratch, from initial setup to production release". |
| `Swift · SwiftUI` / `Daily stack · MVVM architecture` | CV skills (Swift, SwiftUI, MVVM) and the owner's locked daily-stack decision. TCA and SwiftData are removed from the hero; see §5.2. |
| `Bandung, Indonesia` | `profileData.location`; matches the site's existing identity row and resume aside. |
| `Writing about Swift, SwiftUI, and the craft around them.` | Kept from the approved footer design. `public/blog/` holds posts on SwiftUI, Swift concurrency and iOS performance, so the sentence is supported. |
| Description claims (`Swift and SwiftUI`, `in production since 2021`, the four domains) | Each maps to a strip cell or the CV dates above; no new claim was added. |
| Bio claims | Each clause is traced to `resumeData`, `projectsData` or the owner's daily-stack decision in §3.2. |

### 5.2 Claims removed

| Removed | Was at | Reason |
|---|---|---|
| `4 years` | Hero subhead, spec-strip cell 1, `profileData.bio` | Wrong: July 2021 → December 2026 is over 5 years. |
| `Mobile Engineer, iOS` / `Mobile Engineer – iOS` | Spec-strip cell 2, `resumeData` role | Stale title; contradicts the `h1` one click away on `/resume`. |
| `5 domains` | Spec-strip cell 3 | Inflates the count and conflicts with the CV (Pur review §3–4). |
| `news` | Spec-strip cell 3, `resumeData` highlight, `profileData.bio`, old subhead | Conflicts with the CV, which says utility, not news; only four domains are confirmed. |
| `Daily stack, with TCA and SwiftData` | Spec-strip cell 4 | Not substantiated in production. TCA and SwiftData are personal-project choices (Socgent, Blockr) and stay on those project cards only. |
| `seamless, high-performance`, `user experience`, `clean, maintainable code`, `meticulous approach to best practices`, `efficient, scalable, and well-structured solutions`, `passionate` | `profileData.bio`, home meta description | Adjective copy with nothing a reader can check. |
| `iOS Engineer at NBS. Four years building Swift and SwiftUI apps for banking, e-commerce, fintech, media, and news.` | Hero subhead | Wrong tenure, wrong domain list, and it read the spec strip aloud; replaced by the owner's subhead. |
| `I build iOS apps that feel like they belong on the device.` | Hero `h1` | A taste claim with no verifiable content (Pur review §2); replaced by the owner's literal headline. |

### 5.3 Not written

- **No `Senior`.** The owner's title is `Software Engineer – iOS`; adding "Senior" to the `h1` alone would also make `/resume` and the footer contradict it.
- **No "App Store".** The CV says production release, not App Store. The copy says `production release`.
- **No `UIKit` in hero, subhead, bio or description.** It stays in `resumeData.skills` (as in the CV), but Pur's condition stands: promote it to copy only after the owner confirms a UIKit screen he built or maintained (review §1).
- **No `120fps`, "I ship iOS apps, not demos", "Swift pedant", or the other rejected candidates** from Pur review §2. None was drafted into the repo.
- **No named clients or domain case studies.** The repo holds no client names; none were invented.
- **No availability or "open to work" line.** It goes stale and has no supporting data (Pur review §5 agrees).
- **No change to the Reads or Writing intros.** Both already describe the sections accurately and agree with the home cross-link; rewording them would create diffs without changing a claim.

---

## 6. Not changed in this pass — owner decisions and findings

### 6.1 Email address (open owner decision; do not change here)

`profileData.social.email` in `src/data/mock.js` line 16 is `rizaabdhi@gmail.com`. The CV uses `abdhi@abdhilabs.com`. The gmail address renders on the home "Get in touch" band, the `/resume` aside button and contact list, the footer "Elsewhere" list and the mobile menu (`src/data/navigation.js`). Per the brief this pass leaves it unchanged. If the owner picks one address, `mock.js` line 16 is the single site source; the CV would move with it.

### 6.2 Page titles still say `Abdhi | iOS Engineer`

Left unchanged in `Layout.jsx` line 8, `public/index.html` lines 16, 20, 27 and `scripts/prerender-routes.js` line 20. It is a descriptor, not the locked role title, and `scripts/smoke-test.sh` line 70 asserts `<title>Abdhi | iOS Engineer</title>`. If the owner wants the role title in the tab and link titles, change these five lines together with the smoke-test assertion to `Abdhi | Software Engineer – iOS`.

### 6.3 Other meta descriptions still say `iOS Engineer`

Not part of the locked home description. Left as-is so the change stays inside the brief:

- `src/pages/BlogPage.jsx:11` and `scripts/prerender-routes.js:27–28`
- `src/pages/ProjectsPage.jsx:48` and `scripts/prerender-routes.js:41–42`
- `src/pages/ResumePage.jsx:54` and `scripts/prerender-routes.js:48–49`
- `src/components/blog/ArticleView.jsx:20` and `scripts/prerender-routes.js:132–134` (article fallback: `— by Abdhi, iOS Engineer.`)

"iOS Engineer" in these sentences is not a false claim. If the owner wants one role string across metadata, replace `iOS Engineer` with `Software Engineer – iOS` in these eight places in a separate pass.

### 6.4 `5 years` will drift

It is correct through June 2027. Revisit it by July 2027, when the same dates become `6 years`. If the owner prefers a string with no maintenance date, `Since 2021` / `iOS apps in production` is the only substitution needed in cell 1; it is accurate from the same dates.

### 6.5 `profileData.bio` is not rendered

See §3. The rewritten bio is data-only until a component renders it. No component change is proposed here because that is a design decision, not a copy decision.

---

## 7. Checks after applying

Run from the repo root on `redesign/apple-light`.

```sh
# Description must be identical in all three files: 4 lines in index.html, 1 in Layout, 1 in prerender.
grep -c "Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media." public/index.html src/components/layout/Layout.jsx scripts/prerender-routes.js

# None of the retired strings should remain in code or content.
grep -rn "4 years\|5 domains\|Mobile Engineer\|seamless\|high-performance\|media, news\|media, and news\|belong on the device\|TCA and SwiftData" src public scripts

CI=true yarn test --watchAll=false
yarn build
```

Expected: first command reports `public/index.html:4`, `src/components/layout/Layout.jsx:1`, `scripts/prerender-routes.js:1`; second command returns no matches; the test suite and the build (including prerender, which logs every route) pass.

No unit test asserts any of these strings (checked at the time of writing: no test references the hero copy, `profileData.title`, or the meta description), so the two greps are the guard against drift. Do not edit `public/blog/`, `public/reads/` or `src/data/agentSection.json`; nothing there conflicts with this deck.
