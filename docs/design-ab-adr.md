# ADR: A/B design experiment for abdhilabs.com on Workers Free

**Status:** Implemented and verified locally; **not deployed**. No production deploy, `wrangler versions deploy`, zone rule, Worker, DNS or route change was made and nothing was pushed. Deploying needs the owner's approval (§10).
**Date:** 2026-12-26
**Scope:** serve two variants of the site to visitors with a sticky 50/50 split, measure them in Umami, keep every page working, and stay inside the Workers Free limits.

---

## 1. Decision

**Chosen: Worker-level variant routing from a single Worker deployment that contains both builds' assets (cookie assignment).**

`yarn build:ab` builds variant A and variant B, keeps both hashed asset sets under `/static/`, and places each variant's prerendered HTML shells under `/__ab/<variant>/`. The existing `abdhilabs-site` Worker assigns a sticky `ab_variant` cookie on the first page request, serves that variant's HTML shell, and never touches static assets (they are served directly and are free). `AB_B_PERCENT` in `wrangler.toml` is the split percentage (50).

**Rejected: Workers gradual deployment + version affinity.** Transform Rules are available on this zone's Free plan and the versions API is live on the account, but version affinity cannot deterministically pin crawlers to variant A, needs a Worker redirect on first visit plus a zone Transform Rule, remains exposed to version skew during deployment propagation and rollback, and costs at least as many Worker requests as the chosen mechanism (§4).

**Request cost of the chosen mechanism:** **1 Worker request per page view** (navigation or reload); **0 per static asset**; **0** for client-side route changes; no extra first-visit redirect. Hard ceiling **100,000 page views/day** if the site Worker is the only consumer, or about **50,000 page views/day** in the worst case where a page view also calls the `/api/content` Worker (shared 100,000/day quota across all scripts; `/api/content` is not deployed yet).

---

## 2. Live account reads (read-only, 2026-12-26)

Read through the connected `cloudflare_mcp` connector's read-only API calls (no writes). Account and zone identifiers are omitted on purpose.

| Item | Answer |
|---|---|
| Zone `abdhilabs.com` | active, type `full`, plan **Free Website** (`legacy_id: free`, `is_subscribed: false`, `can_subscribe: false`) |
| Workers scripts | `abdhilabs-site` (compat `2026-11-30`, `usage_model: standard`, binding `ASSETS`), `abdhilabs-define` (compat `2026-12-01`). **`abdhilabs-content` is not deployed yet** |
| Workers routes | `abdhilabs.com/*` → `abdhilabs-site`; `abdhilabs.com/api/define*` → `abdhilabs-define`. No `/api/content` route yet |
| Zone rulesets | managed rulesets plus one zone entrypoint for `http_request_dynamic_redirect` with **0 rules** in every phase; **no** `http_request_header_transform` ruleset exists |
| `abdhilabs-site` versions | 5 versions returned (including PR preview aliases); most recent deployment is a single version at 100%, `strategy: "percentage"`, created 2026-12-01 via `version_upload` |
| Workers plan | inferred Free (free zone plan, no subscription); the connector has no `billing:read` scope so account billing is not directly readable |
| Traffic volume | not measured (analytics APIs are not authorised for this account, as recorded in `dynamic-content-adr.md`); all ceilings below are analytics, not observed traffic |

Published Free-plan limits used below (checked 2026-12-26): Workers Free **100,000 requests/day across all scripts**, 10 ms CPU/invocation, 50 subrequests/request, 128 MB memory; Static Assets requests served directly are **not billed**; Transform Rules **available on Free with 10 active rules** (no regex); static assets limit **20,000 files per version**, 25 MiB per file; 100 most recent versions retained, versions older than 30 days dropped unless deployed.

---

## 3. What the site architecture requires

- The site is a CRA SPA. `yarn build` writes `build/index.html`, one prerendered HTML shell per route (`/blog/index.html`, `/blog/<slug>/index.html`, ...), `sitemap.xml`, `robots.txt`, and content-hashed bundles under `/static/js/main.<hash>.js`, `/static/css/main.<hash>.css`, `/static/media/*`.
- `abdhilabs-site` serves `build/` with `[assets]`, `not_found_handling`, `html_handling = "drop-trailing-slash"`, and a small Worker script that handles requests that match no asset.
- Hashed bundle names change whenever the bundle content changes. Any mechanism that lets one HTML response use another build's asset set will produce 404s; any mechanism that serves a static HTML shell directly without knowing the visitor's variant cannot do sticky assignment.
- `wrangler.toml` currently has `not_found_handling = "single-page-application"`. With the project's compatibility date (2026-11-30, after the `assets_navigation_prefers_asset_serving` flag), navigation requests that match no asset are answered with `/index.html` without invoking the Worker. That blocks cookie-based variant routing unless either routing runs Worker-first or the automatic SPA fallback is turned off.

---

## 4. Mechanism 1 — Workers gradual deployment + version affinity (rejected)

### How it would work

1. Build variant A and variant B separately; upload each as a Worker version (`wrangler versions upload`), each with its own asset manifest.
2. Create a gradual deployment: `wrangler versions deploy <A-id>@50% <B-id>@50%`.
3. Send `Cloudflare-Workers-Version-Key: <visitor key>` on every request. The platform hashes the key and maps it to A or B using the percentages. The header must come from a zone Transform Rule reading a cookie, because setting it inside the Worker is too late.
4. First-time visitors have no cookie. Cloudflare's documented pattern is a **303 redirect from the Worker** that sets a random cookie, with `run_worker_first` configured on the page routes so the Worker runs before static/SPA routing; the redirected request and later asset requests carry the key.
5. Crawler pinning needs more than version affinity: the affinity hash decides which version a key maps to — you cannot choose "variant A" for Googlebot. Deterministic crawler pinning would need `Cloudflare-Workers-Version-Override` set to a named version ID in a rule that is updated on every upload, or accepting that crawlers get a hash-chosen version.

### Availability on this account

- **Gradual deployments / versions:** live API reads show `abdhilabs-site` has 5 uploaded versions and a percentage-based deployment record; CI already runs `wrangler versions upload ... --preview-alias` for PR previews. The owner confirmed gradual deployments and version metadata are available on Workers Free; I could not exercise the two-version deploy without a production change.
- **Transform Rules:** docs list 10 active Transform Rules on the Free plan, and the zone currently has **0** rules in every phase, so quota is available and the rule could be created. A request header transform like `http.cookie contains "ab_variant"` → set `Cloudflare-Workers-Version-Key` = `http.request.cookies["ab_variant"][0]` is expressible without regex. It was **not created** (production change).
- **First-visit cookie:** Redirect Rules cannot set cookies; the Worker 303 pattern is required. `run_worker_first` must include every page pattern (including API-driven article slugs), with negative patterns for `/static/*`, fonts, images, posts JSON and markdown so those stay unbilled.

### Why it loses

1. **Crawlers cannot be pinned to A by version affinity.** A hash-chosen version means Googlebot could receive the experiment's variant B or mix versions between HTML and assets. Fixing it requires version-ID overrides in a zone rule that has to be edited every time a version is uploaded — fragile and more manual than the chosen mechanism, which pins crawlers in code.
2. **Every page view still invokes the Worker**, to run the missing-cookie redirect logic, and every new visitor adds a **second** Worker invocation (the 303 response). Static assets are only free if every page route is in `run_worker_first` and every asset path is excluded; a missed pattern either bills assets or lets a navigation bypass cookie assignment.
3. **Version skew is not eliminated.** Docs call out deployment propagation (locations can disagree on the active deployment while it spreads) and asset loss on percentage changes or rollbacks: moving traffic percentages or rolling back can send a browser whose open page references version B's hashed bundle to version A, where that file does not exist. A page reload recovers, but a lazy/asset fetch can 404 meanwhile.
4. **Operational shape:** two uploads, a two-version deployment, a zone Transform Rule (and likely an override rule for crawlers), and no way to exercise the split locally — all live changes to the production Worker on every experiment or rollback.

### Mechanism 1 request arithmetic

- Per page view: **1** Worker request (cookie/redirect Worker-first page handling).
- Per new visitor: **+1** Worker request (303 redirect to set the cookie).
- Static assets: 0 if route patterns and negative asset patterns are complete; otherwise one Worker request per asset wrongly covered.
- Ceiling: `100,000 / (1 + new-visitor fraction)` page views/day — **50,000/day if every visitor is new**, 100,000/day if none are new. With `/api/content` deployed, add one content request per content page view: `100,000 / (2 + new-visitor fraction)` ≈ **33,000–50,000 page views/day** worst case.

Verdict: available, but fails deterministic crawler pinning, carries avoidable version-skew and redirect complexity, and never costs less in requests than mechanism 2.

---

## 5. Mechanism 2 — Worker-level variant routing (chosen)

### 5.1 Two shapes considered

**Shape A — two variant Workers + a routing Worker (rejected).** One Worker serves `abdhilabs.com/*`, picks the variant and calls a variant Worker over a service binding (or fetches it). Every request that matches the router's route invokes it, including all `/static/*` assets. A page view requests the main JS bundle, CSS, at least one webfont (Inter, plus Geist Mono on code pages), the avatar image and favicon — roughly **4–8 asset requests plus the document** per page view. At 5 asset requests/page view, the 100,000/day quota is spent after **~16,000 page views/day**; at 8, **~11,000/day**; and a service-binding call to the variant Worker may add a callee invocation, halving those again to roughly **6,000–10,000 page views/day**. Two Workers also mean two deployments to keep in step.

**Shape B — single Worker, one asset directory containing both builds, cookie routing (chosen).** Variant HTML shells live under `/__ab/a/` and `/__ab/b/`; both variants' content-hashed assets share `/static/`. Public page routes have no file at the root, so they reach the Worker; static files still match asset-first and are served directly and free. No second Worker, no service binding, no zone rule.

### 5.2 How the chosen mechanism works

**Build (`scripts/build-ab.js`, `yarn build:ab`)**

1. Runs `craco build` twice with `BUILD_PATH` pointing at `.ab-build/a` and `.ab-build/b` and `REACT_APP_AB_VARIANT=a|b`, then `scripts/prerender-routes.js` with `PRERENDER_BUILD_DIR` for each variant. The content-API prerender behaviour and repo fallback are unchanged; both variants therefore produce the same 13 routes (15 with the content API deployed).
2. Assembles `build/`:
   - `build/__ab/a/**/index.html` and `build/__ab/b/**/index.html` — each variant's route shells;
   - `build/static/**` — the union of both builds' hashed files (fonts and other identical files collapse; differing files have different content hashes so nothing is overwritten);
   - shared files (`robots.txt`, `sitemap.xml`, `_headers`, posts JSON, markdown fallback, images, favicons) — copied once after asserting byte-identical across variants;
   - `build/asset-manifest.json` and all `index.html` at the root are deliberately absent so every public page route reaches the Worker.
3. The build **fails** if: the two variants prerender different route sets; prerendered metadata differs for any route; the main bundle hash is identical (marker did not apply); HTML references a `/static/` file that is missing from the merged output; any shared file differs; or any `.html` remains at the root.
4. Output for today's site: **60 files, 7.1 MB**, both bundles present (for the verification build: `main.72f119dc.js` for A, `main.23b8b00c.js` for B; content-hash values change on rebuilds), 13 route shells per variant. That is far below the Free 20,000 files/version and 25 MiB/file limits.

**Wrangler configuration (`wrangler.toml`)**

- `not_found_handling = "none"` (was `"single-page-application"`). Requests that match no asset — including browser navigations — now reach the Worker, which is what makes variant routing possible. `html_handling = "drop-trailing-slash"` is unchanged.
- `[vars] AB_B_PERCENT = "50"` — the configurable share of new non-crawler visitors assigned to variant B. Read by the Worker from `env.AB_B_PERCENT`; clamped to 0–100; invalid values fall back to 50.
- The bindings remain just `ASSETS`.

**Worker routing (`worker/site/index.js`, helpers in `worker/site/routing.js`)**

1. Paths that look like files, `/api/*`, `/static/*`, and internal `/__ab/*` paths return a real 404 (never the SPA shell).
2. Non-GET/HEAD pass through to ASSETS as before.
3. Extensionless paths ending in `/` (`/blog/`, `/blog/x/?q=1`) get a 307 to the slashless URL with the query preserved, matching the old `html_handling` redirect.
4. Variant choice: read `ab_variant` from `Cookie`; crawlers (and requests with no User-Agent) are pinned to A with no cookie; 0% forces A and overwrites any B cookie, 100% moves all non-crawlers to B (crawlers stay A); between those, a valid `a`/`b` cookie sticks and a new visitor is assigned with probability `AB_B_PERCENT/100` from `crypto.getRandomValues`.
5. Fetch the shell from ASSETS at `/__ab/<variant><path>` (or `/__ab/<variant>` for `/`). If that 404s, fetch `/__ab/<variant>` as the SPA fallback for unknown routes. If no `/__ab` layout exists (a normal single build), fetch `/` and serve the legacy root shell.
6. Response headers: `X-AB-Variant: a|b`, `Vary: Cookie`, `Cache-Control: no-cache`, the same security headers as `public/_headers`, plus `Set-Cookie: ***; Path=/; Max-Age=15552000; HttpOnly; SameSite=Lax` (+ `Secure` on https). `Secure` is omitted only for plain-http local dev so curl cookie jars work locally; production is always https.
7. Cookies are `HttpOnly`; the client still knows its variant because `REACT_APP_AB_VARIANT` is compiled into the bundle that was served.

### 5.3 Traps and how each is handled

- **Version skew / cross-variant assets.** Impossible by construction: one Worker version carries both variants' hashed asset sets in the same deployment. Variant A HTML requests A's `main.72f119dc.js`, variant B HTML requests B's `main.23b8b00c.js`, and both files exist at `/static/` regardless of which version or cookie any other request has. Local verification fetched every `/static/` reference in every route shell for both variants: **28/28 references 200, 0 failures**; all 13 sitemap routes returned 200 for both cookies; immutable caching header intact. No version-skew 404 is possible until someone deploys a build that deletes the other bundle, and even then only for already-open pages during the deploy window (today the SPA loads a single main bundle up front, no lazy chunks).
- **First-visit cookie.** The first HTML response itself carries `Set-Cookie` for the assigned variant and its shell references that same variant's bundle. No redirect, no second request, no cookie-less HTML/asset mismatch. If the browser refuses cookies, the visitor is reassigned per request (the classic cookie A/B limitation; nothing breaks because both asset sets exist). Reload and SPA navigation keep the cookie; verified with curl cookie jar and in `yarn verify:ab`.
- **Crawlers.** Known search, social-preview and AI crawlers (Googlebot, Bingbot, Applebot, DuckDuckBot, Facebook/Twitter/LinkedIn/WhatsApp/Slack/Discord previews, GPTBot, ClaudeBot, PerplexityBot, etc.) and empty User-Agents always get variant A, with **no** `Set-Cookie`. The regex is an explicit token list, not `/bot/`, so a CUBOT phone UA is not misclassified (tested). Crawlers never enter the experiment, so the coin flip is gone regardless of metadata.
- **SEO metadata.** Both variants are prerendered from the same route list and same content/metadata; the build asserts identical `<title>`, description, canonical, OG/Twitter tags per route and byte-identical `robots.txt`/`sitemap.xml`. The sitemap lists each public URL once. Internal `/__ab/*` shells are not linked, self-canonicalise to the public URL, and carry `X-Robots-Tag: noindex, nofollow` via `public/_headers`. The choice is therefore **both**: crawlers pinned to A *and* identical prerendered metadata across variants.
- **Unknown routes.** Still return a 200 SPA shell — the cookie's variant shell in an A/B build, the legacy root shell in a single build (smoke-tested with crawler and navigation headers).
- **Existing behaviour and deployments.** With the normal `yarn build`, route HTML still exists at the root, so Static Assets serves it asset-first without invoking the Worker; only unknown routes and missing files hit the Worker (which serves `/` as the SPA shell). The existing `scripts/smoke-test.sh` passes unchanged against both a single build and an A/B build locally. This means the code can be merged and deployed by the current CI (normal `yarn build`) without switching production to A/B; the experiment only starts when a `yarn build:ab` asset directory is deployed.

### 5.4 Request-cost arithmetic (chosen mechanism)

| Path | Worker requests |
|---|---|
| Page view (document navigation / reload) | **1** (variant routing; one `ASSETS` subrequest, 2 for an unknown route) |
| First visit | same 1 (cookie set on the 200 HTML response) |
| Static asset (`/static/js`, CSS, fonts, images, favicons, `robots.txt`, `sitemap.xml`, posts JSON/markdown) | **0** — served directly by Static Assets |
| Client-side route change (React Router) | **0** |
| Unknown route | 1 Worker request (max 2–3 subrequests against the 50 subrequest limit) |

A first visit to a trailing-slash URL (`/blog/`) pays one extra 307 request before the canonical page, the same as any redirect. Client-side route changes stay inside the already-loaded bundle and never re-run variant assignment.

- Today's traffic ceiling: **100,000 page views/day** (Workers Free, shared with any `/api/define` calls; define volume is assumed negligible).
- Once `/api/content` is deployed: content-backed routes (11 of today's 13) add one content Worker request per page view. Worst case all traffic is content-backed → **~50,000 page views/day**; today's route mix → **~54,000 page views/day**. D1 read limits are unaffected (covered in `dynamic-content-adr.md`).
- At 1,000 page views/day: 1,000 site-Worker requests (1%) + ~850–1,000 content requests if that Worker is live (≈2% combined) + define traffic.
- Compare rejected Shape A (two Workers + router): ~4–8 asset requests + document per page view → **~11,000–16,000 page views/day** even before counting callee invocations.
- CPU per invocation is string/regex/cookie work plus asset fetch; measured local request times 2–9 ms wall including asset I/O, well inside the 10 ms CPU allowance (asset wait is not CPU).

### 5.5 Measurement (Umami)

- `src/ab/variant.js` reads `REACT_APP_AB_VARIANT` at build time (`a` | `b`). When set:
  - `UmamiAnalytics.jsx` sets `data-tag="design-a"` / `data-tag="design-b"` on the Umami script (the deployed `analytics.abdhilabs.com/script.js` reads `data-tag`; Umami's documented A/B testing guide uses tags this way). The configured tag is attached to the SPA page views sent via `window.umami.track(...)` and to any custom events.
  - The footer renders a visible marker `Design experiment · Variant A` / `Variant B` (`[data-ab-variant]`), and `src/index.js` sets `document.documentElement.dataset.abVariant` to the variant. `src/ab/variant.test.js` and `src/components/layout/__tests__/SiteFooter.test.jsx` cover the build marker and footer rendering.
- Normal single-build deploys have no `REACT_APP_AB_VARIANT`, so no marker and no `data-tag` are added; analytics are unchanged until an A/B build is served.
- **Exact view answering "which variant performs better":** in Umami open the `abdhilabs.com` website → **Insights → Breakdown**, choose field **Tag** → compare `design-a` and `design-b` on visitors, views, bounce rate, visit duration (and any goal/event). Equivalently, use the **Filter → Other → Tag** filter on the overview/report with `design-a` and then `design-b`, or filter the Events page by Tag for custom-event conversion rates. Because Umami sessions keep one tag per tracker instance, a visitor stays in the same tag only while the cookie keeps them in the same variant (which is the intended behavior).

---

## 6. Variant content and swapping in a real second design

- This task proves the mechanism with a deliberately minimal difference: the build-time flag `REACT_APP_AB_VARIANT` changes the footer copy ("Design experiment · Variant A/B"), `data-ab-variant`, the Umami tag and therefore the JS bundle hash. No second design was invented.
- To put a real second design in variant B: keep the Worker and output layout unchanged and change only step 1 of `scripts/build-ab.js` — build variant B from the other branch/commit (e.g. a git worktree or a checkout of the second design) with `BUILD_PATH=.ab-build/b` and `PRERENDER_BUILD_DIR=.ab-build/b`, then run the same assembly. Variant B's HTML shells must reference hashes produced by that build; the build script's collision/asset/metadata/route-set assertions tell you immediately if the two designs disagree on routes or metadata. If the second design intentionally changes titles/descriptions, relax only the metadata-equality assertion and document that SEO decision; the default is identical metadata.
- Staffing/content note: the experiment tags `design-a` / `design-b`; keep the same tag names for a real second design, or change the prefix in `variantTag()` for a new experiment so data does not mix.

---

## 7. Rollback

1. **Soft rollback to all-A without changing build:** set `AB_B_PERCENT = "0"` in `wrangler.toml` and deploy. Every non-crawler is served variant A; a visitor carrying `ab_variant=b` receives `Set-Cookie: ab_variant=a` and is moved over. Nothing breaks because both asset sets are still present.
2. **Rollback to the pre-experiment site:** deploy a normal single build (`yarn build` + existing deploy, or `wrangler rollback` to the previous deployment / revert the commit). The Worker sees no `/__ab` assets and serves the legacy root shell; old cookies (`ab_variant`) are ignored. If you later start a fresh 50/50 experiment, put `AB_B_PERCENT="0"` live once first (or rename the cookie) so old B cookies do not preselect a variant.
3. **Build-level safety:** the A/B build is a regular immutable Worker deployment; the previous version can be restored with the normal Cloudflare/Wrangler rollback. There is no schema, database or D1 migration in this mechanism.

---

## 8. Files changed

- `worker/site/index.js` — cookie/variant routing, shell lookup, legacy fallback, response headers (default export only, because workerd rejects constant named exports on a Worker entry module).
- `worker/site/routing.js` — pure helpers: `isMissingFile`, `isCrawler`, cookie parsing, percentage parsing, `resolveVariant`, cookie builder, security headers.
- `worker/site/index.test.mjs` — 17 Node tests covering parsing, stickiness, crawler pinning, percentage bounds, Split/A-B layout, legacy layout, redirects, 404s, methods.
- `wrangler.toml` — `not_found_handling = "none"`, `[vars] AB_B_PERCENT = "50"`.
- `scripts/build-ab.js`, `scripts/prerender-routes.js` (`PRERENDER_BUILD_DIR` override), `scripts/verify-ab.mjs` — dual-variant build + local verification; `package.json` scripts `build:ab`, `verify:ab`.
- `src/ab/variant.js` (+ test), `src/index.js`, `src/components/layout/SiteFooter.jsx` (+ test), `src/components/analytics/UmamiAnalytics.jsx` — build-time marker, data attribute, Umami tag.
- `public/_headers` — `X-Robots-Tag: noindex, nofollow` for `/__ab/*`.
- `.gitignore` — ignores `.ab-build/`.

---

## 9. Local verification (all run locally; no production changes)

Environment: Node 22.23.1 (Wrangler 4.169.1), `wrangler dev --config ../../wrangler.toml --port 8787 --ip 127.0.0.1`.

Commands and results (bundle hash names below are from the captured run; a rebuild may produce different hashes while keeping the same structure):

```text
yarn build:ab
  A/B build ready in build/: 13 route shells per variant, 3 referenced static assets,
  bundles /static/js/main.72f119dc.js (a) and /static/js/main.23b8b00c.js (b)
  build/: 60 files, 7.1 MB
cd worker/site && yarn wrangler deploy --dry-run --config ../../wrangler.toml
  dry-run succeeds; bindings: ASSETS (Assets), AB_B_PERCENT ("50") (Environment Variable)

# wrangler dev serving build:ab
yarn verify:ab   # scripts/verify-ab.mjs — 300 fresh visitors, real HTTP requests
  PASS first visit gets variant header — variant=a
  PASS first visit sets sticky cookie matching header
  PASS page response Vary: Cookie / Cache-Control: no-cache / security headers
  PASS sticky across reload and 7 routes — variant=a, bundle=/static/js/main.72f119dc.js
  PASS variant A and B prerendered metadata identical on every route
  PASS variant A and B reference different hashed main bundles
  PASS all 28 /static references across both variants and 7 routes return 200
  PASS hashed asset served directly with immutable cache, no Worker variant header
  PASS 300 fresh visitors split — a=140 b=160 (53.3% B), Set-Cookie on 300/300
  PASS crawlers/no-UA pinned to variant A with no cookie (24 requests, 6 UAs)
  PASS unknown routes return the matching variant SPA shell
  PASS /blog/ -> 307 /blog ; /blog/swift-concurrency/?ref=x -> 307 with query
  PASS 3 missing/API paths return 404
  PASS /__ab/a is a static noindex shell, not a Worker page
  PASS 6 shared static files return 200 directly (no variant/Worker headers)
  PASS all 13 sitemap routes serve both variants with title + canonical
  AB VERIFICATION PASSED

# curl cookie jar (same jar file: first visit -> reload -> route requests)
first visit /            -> status=200 variant=a set-cookie=1 bundle=/static/js/main.72f119dc.js bundle_status=200
reload /                -> status=200 variant=a set-cookie=0 bundle=/static/js/main.72f119dc.js bundle_status=200
/blog                   -> status=200 variant=a set-cookie=0 bundle=/static/js/main.72f119dc.js bundle_status=200
/blog/swift-concurrency -> status=200 variant=a set-cookie=0 bundle=/static/js/main.72f119dc.js bundle_status=200
/reads, /resume         -> status=200 variant=a set-cookie=0 bundle=/static/js/main.72f119dc.js bundle_status=200
Googlebot /blog (no jar)-> HTTP 200, X-AB-Variant: a, no Set-Cookie

scripts/smoke-test.sh http://127.0.0.1:8787   # A/B build
  OK all 13 routes, sitemap, robots, posts.json, /blog/ redirect, unknown routes,
     missing /static 404, immutable main bundle — Smoke test passed

yarn build   # default single build, same Worker
  Prerendered 13 routes (content API unavailable → repo fallback, as before)
  smoke-test.sh http://127.0.0.1:8787 (single build) — Smoke test passed
  / (legacy) served directly from Static Assets (no X-AB-Variant, no Vary/Set-Cookie)
```

Test suites:

- `CI=true yarn test --watchAll=false`: **11 suites / 65 tests passed** (was 9 suites / 60 before this task; added `src/ab/variant.test.js` and `src/components/layout/__tests__/SiteFooter.test.jsx`).
- `cd worker/site && yarn test`: **17 tests passed**.
- `cd worker/content && yarn test`: **11 tests passed** (untouched).
- `yarn build` (normal): 13 routes + sitemap + robots; `yarn build:ab` (A/B): 13 shells per variant.

Not verified locally (honest limits): no real production deploy or multi-location propagation was exercised; no zone rule/Worker change was made live; the Cloudflare dashboard's Transform Rule creation path was not clicked (only ruleset state was read and docs checked); Umami dashboard data does not exist until an A/B build is live; no live browser session rendered the marker (the footer marker is covered by a React Testing Library DOM test and the bundle checks; HTTP-level verification covered split, cookies, shells and assets); traffic volumes are unknown, so the page-view ceilings are derived from published quotas.

---

## 10. Deploy and verification commands awaiting owner approval

**Nothing below has been run against production.** Local `yarn build:ab`, `wrangler deploy --dry-run`, `wrangler dev`, tests and smoke tests only.

### Owner approval checklist

1. Approve deploying the A/B asset layout to `abdhilabs-site` (manual Wrangler deploy below, or approve a later CI workflow change to run `yarn build:ab` for the experiment; the workflow was not touched).
2. Confirm `AB_B_PERCENT = "50"` is the intended initial split (it is the repo value).
3. Confirm keeping the real second design for a later task; today's variant B is the minimal marker.
4. No Transform Rule, Redirect Rule, DNS change, new Worker or route change is needed; none will be made.

### Pre-flight (safe; local only; already run in this task)

```sh
cd /root/projects/abdhilabs.github.io
CI=true yarn test --watchAll=false
yarn build:ab
cd worker/site
yarn test
yarn wrangler deploy --dry-run --config ../../wrangler.toml
```

### Deploy (owner approval required; this is a production change)

```sh
cd /root/projects/abdhilabs.github.io
yarn build:ab          # writes the dual-variant build/ directory
cd worker/site
yarn wrangler deploy --config ../../wrangler.toml --message "design A/B experiment"
```

(After the experiment, or to undo it, run `yarn build` and deploy normally — CI's `yarn build` path is compatible and serves the single-build layout. `wrangler rollback --config ../../wrangler.toml` restores the previous deployment.)

### Post-deploy verification (owner-run; against https://abdhilabs.com)

```sh
# 1. Split over fresh visitors (~50/50; no cookie jar → new visitor each time)
for i in $(seq 1 20); do
  curl -sS -D - -o /dev/null -H 'User-Agent: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' \
    https://abdhilabs.com/ | grep -i '^x-ab-variant:'
done | tr -d '\r' | sort | uniq -c

# 2. Stickiness: first visit sets cookie, reload and other routes keep variant and bundle; no Set-Cookie on reload
curl -sS -c /tmp/ab.jar -D /tmp/ab.h -o /tmp/ab.html -H 'User-Agent: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' https://abdhilabs.com/
grep -iE '^(x-ab-variant|set-cookie|vary):' /tmp/ab.h
grep -oE '/static/js/main\.[0-9a-f]+\.js' /tmp/ab.html
for path in / /blog /blog/swift-concurrency /reads /resume; do
  curl -sS -b /tmp/ab.jar -D /tmp/ab.h -o /tmp/ab.html "https://abdhilabs.com$path"
  printf '%s %s %s\n' "$path" "$(grep -i '^x-ab-variant:' /tmp/ab.h | tr -d '\r')" "$(grep -oE '/static/js/main\.[0-9a-f]+\.js' /tmp/ab.html | head -1)"
  grep -qi '^set-cookie:' /tmp/ab.h && echo "unexpected Set-Cookie on $path"
done

# 3. Crawler pinned to A, no cookie
for i in $(seq 1 5); do
  curl -sS -D - -o /dev/null -H 'User-Agent: Googlebot/2.1 (+http://www.google.com/bot.html)' https://abdhilabs.com/blog | grep -iE '^(x-ab-variant|set-cookie):'
done

# 4. No asset 404s: every /static reference in a shell resolves, and the full smoke test passes
curl -sS -b /tmp/ab.jar https://abdhilabs.com/ | grep -oE '(src|href)="/static/[^"]+"' | cut -d'"' -f2 | sort -u | while read -r asset; do
  printf '%s %s\n' "$asset" "$(curl -sS -o /dev/null -w '%{http_code}' "https://abdhilabs.com$asset")"
done
SMOKE_ATTEMPTS=10 scripts/smoke-test.sh https://abdhilabs.com

# 5. Measurement (Umami): after a few minutes, open the abdhilabs.com website →
#    Insights → Breakdown → field "Tag" → expect design-a and design-b rows.
```

### Rollback commands (owner approval required)

```sh
# Soft rollback: serve variant A to everyone (no build change needed)
#   edit wrangler.toml: AB_B_PERCENT = "0"
cd worker/site && yarn wrangler deploy --config ../../wrangler.toml --message "design A/B rollback: 100% A"

# Full rollback to the previous deployment
cd worker/site && yarn wrangler rollback --config ../../wrangler.toml

# Or revert the commit and let CI deploy the normal single build (`yarn build`).
```

### Mechanism 1 commands (rejected; listed only to show what was avoided — do not run)

```sh
cd worker/site
yarn wrangler versions upload --config ../../wrangler.toml --tag ab-a --message "design A"
yarn wrangler versions upload --config ../../wrangler.toml --tag ab-b --message "design B"
yarn wrangler versions deploy --config ../../wrangler.toml <version-a-id>@50% <version-b-id>@50%
# plus a zone Transform Rule (phase http_request_header_transform) mapping an ab_variant
# cookie to Cloudflare-Workers-Version-Key, a first-visit 303 in both versions with
# run_worker_first page patterns, and a version-override rule for crawlers.
```
