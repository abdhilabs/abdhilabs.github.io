# ADR: Dynamic site content on Cloudflare Workers (free-plan limits)

**Status:** Implemented locally, not deployed. Deploying the Worker, creating the D1 database, or setting the route is waiting on the owner's approval. Everything below was verified against a local `wrangler dev` Worker and a local CRA dev server.
**Date:** 2026-12-26
**Scope:** serve blog and Reads posts from a content API instead of only repo markdown, while keeping the repo files as seed and fallback.

## 1. What the account can actually run (measured)

Read through the connected Cloudflare connector and the connector's Workers/zone/storage endpoints:

| Item | Measured value |
|---|---|
| Zone `abdhilabs.com` plan | Free Website (`legacy_id: free`, `is_subscribed: false`, `can_subscribe: false`) |
| Account type | `standard` |
| Workers subdomain | present (available for a new Worker) |
| Existing Worker `abdhilabs-site` | Static Assets Worker (`has_assets: true`), route `abdhilabs.com/*`, `compatibility_date` 2026-11-30, usage model `standard` |
| Existing Worker `abdhilabs-define` | Modules Worker, route `abdhilabs.com/api/define*`, `compatibility_date` 2026-12-01, usage model `standard` |
| D1 | List endpoint succeeded, **0 databases** — available |
| KV | List endpoint succeeded, **0 namespaces** — available |
| R2 | `GET .../r2/buckets` → **HTTP 403, code 10042** "Please enable R2 through the Cloudflare Dashboard." — not enabled |
| Workers plan | **Not directly readable**: the connector has no `billing:read` scope. Inferred as **Workers Free** from the free zone plan and no subscription. |
| Traffic | GraphQL analytics not authorised for this account, so current request volume was **not measured**; the ceiling below is an analytic estimate. |

Published limits for the Free plan (Cloudflare docs, checked 2026-12-26; daily limits reset at 00:00 UTC):

| Product | Free-plan limit | Source |
|---|---|---|
| Workers requests | 100,000/day across all Worker scripts; 10 ms CPU/invocation; 50 subrequests/request; 128 MB | workers/platform/limits, workers/platform/pricing |
| Static Assets | requests are free and unlimited; only script invocations count toward the 100,000/day | workers/platform/pricing footnote 3 |
| Workers Cache API | no separate quota; a cache hit still invokes the Worker and counts as a request | workers/platform/pricing footnote 4 |
| D1 | 5,000,000 rows read/day, 100,000 rows written/day, 5 GB storage total, 10 databases, 500 MB max per database | d1/platform/pricing |
| KV | 100,000 reads/day, 1,000 writes/day, 1,000 deletes/day, 1,000 lists/day, 1 GB stored | kv/platform/limits |

R2 is excluded because the account cannot use it without dashboard enablement and a payment method.

## 2. Content model

One row per post in `posts` (D1):

| Field | Type | Notes |
|---|---|---|
| `type` | TEXT | `blog` or `reads`; must match the section route |
| `slug` | TEXT | lowercase letters, digits, single hyphens; 1–120 chars; primary key `(type, slug)` |
| `title` | TEXT | required, ≤ 300 chars |
| `description` | TEXT | excerpt / meta description, ≤ 500 chars, may be empty |
| `date` | TEXT | `YYYY-MM-DD`, display and sitemap `lastmod` date |
| `author` | TEXT | `agent` for every Reads post; must not be `agent` for blog posts (checked in code and by a SQL CHECK) |
| `tags` | TEXT | JSON array of strings, ≤ 20 tags, ≤ 50 chars each after trimming |
| `body` | TEXT | markdown body, required, ≤ 200,000 chars |
| `draft` | INTEGER | 0/1; drafts stay in the table but are hidden from public reads |
| `published_at` | TEXT | ISO timestamp set when published; cleared while a post is a draft |
| `source_author`, `source_url` | TEXT | Reads attribution, optional; URL must be http(s) |
| `created_at`, `updated_at` | TEXT | ISO timestamps maintained by the Worker |

Agent attribution uses the existing convention: `author: agent` means an AI-written post (Reads), anything else is Abdhi's own writing (blog). `tags` is new in storage; the repo markdown has no tags today so seeded posts carry `[]`, and the API accepts tags for future use. The React pages keep their existing post shape (`excerpt`, `content`, `isAgent`, `sourceAuthor`, `sourceUrl`, `readTime`); the client maps API fields onto it.

## 3. Storage choice: D1 (no KV, no R2)

**Chosen: D1, one `posts` table, plus the built-in Cache API for hot reads.**

Sizing against the measured quotas:

- **Storage.** All 8 existing posts total 32 KB of markdown; the generated seed SQL is 34.8 KB. At a generous 10 KB per post, 100 posts ≈ 1 MB and 1,000 posts ≈ 10 MB: 0.2% of the 5 GB account cap and 2% of the 500 MB per-database cap.
- **Writes.** Publishing one post is one existence read + one upsert (1 row written). Ten publishes a day use ~10 of 100,000 daily written rows. The seed writes 8 rows.
- **Reads.** A list request reads one row per post (8 rows today). Even if every one of the 100,000 daily Worker requests were an uncached list of 8 posts, that is 800,000 rows read — 16% of the 5M/day cap. With the 60 s edge cache, D1 list queries per colo are at most one per type per minute. At 100 posts per section across 10 busy colos, the worst case is roughly 10 × 2 × 1,440 × 100 = 2.88M rows/day, still inside 5M; at today's 8 rows it is ~230k.
- **Why not KV.** KV free allows only 1,000 writes/day and is eventually consistent, with no query or filtering; list-with-bodies would need one blob rewritten on every publish. Reads are capped at 100,000/day, the same order as the Worker request ceiling. It adds a second binding without buying capacity over D1 for this workload.
- **Why not R2.** Not enabled on this account (403/10042); enabling needs the owner and a payment method. Object storage would also need an index object for listing, duplicating what D1 gives in one table.
- **Queue / Vectorize / Durable Objects.** Not needed for a handful of posts; not used.

## 4. Read path

**Runtime (browser).** `src/utils/contentPosts.js` fetches `GET /api/content/posts?type=<blog|reads>`. The list response includes each post's markdown body, so a page load is **one** API request instead of today's `posts.json` + one request per markdown file. The helper maps API fields to the existing post shape, sorts newest first, and is used by `useBlogPosts`, which keeps its `loading`, `error`, `reload` states unchanged.

**Build time (prerender).** `scripts/prerender-routes.js` requests the same two lists (`type=blog`, `type=reads`) with a 4 s timeout (`CONTENT_API_URL` overrides the default `https://abdhilabs.com/api/content`; useful with a local Worker). Every published post from the API becomes a route, a `.html` shell, and a sitemap URL — no per-route edits. If the API fails or returns something unexpected, the script logs `[prerender] content API unavailable for <section> (...); using repo posts` and falls back to `public/<section>/posts.json` + markdown, producing the current 13 routes. A healthy API that returns `[]` is authoritative: no article routes are generated for that section, matching the client's empty state. The old "markdown count must match post count" assertion now runs only for sections loaded from the repo.

**Fallback matrix (runtime).**

| API result | What renders |
|---|---|
| 200 with posts | API content |
| 200 with `posts: []` | Clean empty state ("No posts yet" / "No reads yet") |
| Network error, timeout (8 s), 4xx/5xx, malformed JSON | Repo `/<section>/posts.json` + markdown (existing behaviour); console note only |
| API and repo both fail | Existing error notice with "Try again" |

## 5. Write path

New Worker `worker/content/`, own `package.json` and `wrangler.toml`, route `abdhilabs.com/api/content*`. This route is more specific than `abdhilabs-site`'s `abdhilabs.com/*` (same precedence rule as the define Worker) and does not overlap `abdhilabs.com/api/define*`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/content/posts?type=blog\|reads` | public | published posts with bodies, newest first |
| GET | `/api/content/posts?type=...&include_drafts=true` | Bearer | list including drafts |
| GET | `/api/content/posts/:type/:slug` | public (drafts 404) | one published post |
| GET | `.../:type/:slug?include_drafts=true` | Bearer | one post even if draft |
| PUT | `/api/content/posts/:type/:slug` | Bearer | create or replace (idempotent upsert; 201 created / 200 updated) |
| DELETE | `/api/content/posts/:type/:slug` | Bearer | delete (404 if absent) |

**Auth.** `Authorization: Bearer <token>` compared against the Worker secret `CONTENT_TOKEN`. The comparison hashes both values and compares digests in constant time. If the secret is unset the Worker fails closed with 503; missing or wrong tokens get 401 with `WWW-Authenticate: Bearer`. Write and draft responses are `Cache-Control: no-store`. Validation rejects bad slugs, bad types, missing title/body, author-rule violations, invalid dates/URLs, and oversized bodies with 400 and per-field `details`.

**One-command publishing.** `scripts/content.mjs` (also `yarn content`):

```sh
export CONTENT_TOKEN=...                # same value as the Worker secret, never committed
export CONTENT_API_URL=...              # optional; defaults to https://abdhilabs.com/api/content
node scripts/content.mjs publish blog public/blog/my-post.md [--slug my-post] [--draft]
node scripts/content.mjs publish reads path/to/read.md
node scripts/content.mjs unpublish reads <slug>
node scripts/content.mjs delete blog <slug>
node scripts/content.mjs list [blog|reads] [--all]
node scripts/content.mjs get blog <slug>
```

`publish` reads the markdown front matter (title, `excerpt`/`description`, date, author, tags, source fields) and PUTs it. `unpublish` fetches the post with auth and PUTs it back with `draft: true`, preserving the body. Hermes agents use the same CLI; nothing requires opening a dashboard.

**Unpublish without losing content.** A draft keeps the full row and can be restored by publishing again; `DELETE` removes the row permanently. A post cannot have both "deleted" and "recoverable", so the CLI offers both commands and `unpublish` is the safe default for taking a post down.

## 6. Caching and the free-tier ceiling

**Public reads** (list and get) return `Cache-Control: public, max-age=60, stale-while-revalidate=300`. The Worker also stores the response in the Cache API under a canonical key, with an explicit 60 s freshness marker checked on read; writes purge the affected list keys (both types) and the post key in the local colo. Other colos see an edit within the 60 s window. Public error responses and all authenticated responses are `no-store`. Browsers and crawlers reuse cached JSON for 60 s.

**Worst-case request arithmetic.**

- A full crawl of today's 13 routes calls the content API **11 times** (home, `/blog`, `/reads`, 8 articles). `/projects` and `/resume` do not call it. In production each page view is one request (the dev server's React StrictMode doubled the request only while testing).
- Realistic day: 10 full crawls (110 requests) + 1,000 human page views (1,000) = **1,110 requests/day**, about **1.1%** of the 100,000/day Workers Free ceiling.
- Ceiling: if every request in a day went to this Worker at one per page view, the account reaches the **100,000 request/day** limit at 100,000 page views (shared with any `/api/define` invocations). At that point Cloudflare returns error 1027 for further Worker requests; static asset requests are unaffected and remain free.
- D1 reads stay below 5M/day as shown in §3; the request ceiling binds first.
- CPU: the Worker does one D1 query, JSON serialisation of the current 6–29 KB list, and no markdown parsing. D1 wait time does not count toward CPU. Free plan allows 10 ms CPU per invocation; local wall times were 3–53 ms with D1 included, CPU itself was not separately measured on the real account.

**Preview deployments.** Cloudflare Version URLs (workers.dev) are not on the `abdhilabs.com` zone, so the content route does not exist on them and `/api/content` there hits the site Worker, which returns 404; the client then falls back to repo markdown. Previews therefore keep working without the content Worker. If a preview should show live API content, set `REACT_APP_CONTENT_API_BASE` to the API origin and add the preview origin to the Worker's `ALLOWED_ORIGINS` (CORS is off by default; same-origin production needs none).

## 7. Migration

- Schema: `worker/content/migrations/0001_posts.sql`.
- Seed: `node scripts/seed-content.mjs` reads all 8 posts from `public/blog` and `public/reads` and writes `worker/content/seed/posts.sql` (8 `INSERT ... ON CONFLICT(type, slug) DO NOTHING` rows, deterministic timestamps from each post's date). Re-running the seed never overwrites a row edited or created through the API.
- The markdown files and `posts.json` stay in the repo as the seed and fallback source. They are no longer the only source of truth: new posts can live only in D1, and the build/client read them from the API.

**Rollout order (owner approval required; not run):**

```sh
# from the repo root
node scripts/seed-content.mjs                # regenerate seed if markdown changed
cd worker/content
yarn install --frozen-lockfile
yarn wrangler d1 create abdhilabs-content    # copy the printed database_id into wrangler.toml
yarn wrangler d1 migrations apply abdhilabs-content --remote
yarn wrangler d1 execute abdhilabs-content --remote --file seed/posts.sql
yarn wrangler secret put CONTENT_TOKEN       # paste a long random token, never commit it
yarn run check                               # dry run
yarn wrangler deploy
curl -sS 'https://abdhilabs.com/api/content/posts?type=blog' | head -c 300
```

Deploying the Worker and seeding before the site change is safe: nothing calls the API until the new site bundle is live, and seeding first avoids an empty-list window. Rollback: delete the Worker (removes its route); clients immediately fall back to repo markdown. The D1 database is separate and can be kept or deleted.

## 8. What was verified locally (2026-12-26)

- `wrangler dev` (local D1, local `.dev.vars`) on port 8788: list/get 200, missing post 404, write without token 401, wrong token 401, valid token 201 then 200 on update, bad payload 400, drafts hidden publicly and visible with auth, unpublish/publish/delete via CLI, delete twice 404.
- `scripts/content.mjs` publish/list/unpublish/delete against the local Worker, including the 401 path with a wrong token.
- CRA dev server against the local Worker (`REACT_APP_CONTENT_API_BASE=http://127.0.0.1:8788/api/content`, origin in local `ALLOWED_ORIGINS`): a post created through the API rendered at `/blog/api-created-post` and a reads post created by the CLI at `/reads/cli-test-read`, with title, excerpt, date, body, and agent attribution; one API request per page in production semantics; API 503 fallback rendered repo posts; API empty list rendered the empty state.
- `yarn build` with `CONTENT_API_URL` pointing at the local Worker: prerender logged 15 routes including the two API-created posts and wrote them into `sitemap.xml` and per-route HTML titles/descriptions.
- `yarn build` with no API (production endpoint not deployed → 404): prerender logged the fallback warning for both sections and produced the same 13 routes as before.
- Unit tests: `worker/content` 11 tests (`yarn test`) pass; frontend `CI=true yarn test --watchAll=false` 9 suites / 60 tests pass (was 8 suites / 50 before this task); `wrangler deploy --dry-run` succeeds with the placeholder database id.
- Not done, on purpose: no Worker created, no D1 database created, no secret set, no route added, no deploy, no push.
