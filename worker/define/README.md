# define Worker

Cloudflare Worker behind tap-to-define on abdhilabs.com article pages (Reads and Blog).
The browser sends a word plus the sentence it appears in; the Worker asks Workers AI
for the meaning in that sentence and returns strict JSON with an Indonesian translation.

This folder is independent of the site: its own `package.json`, lockfile and tests.
The site's `yarn build`, `yarn test`, Docker image and GitHub Actions do not use it.

**Public repo rule:** no secrets, account IDs, or server details in this folder or in PR text.
Secrets live only in Cloudflare (`wrangler secret put`) and in your local `.dev.vars` (git-ignored).

## Contract

`POST /define` (also `/api/define`; accepted paths come from `DEFINE_PATHS`)

Headers: `Content-Type: application/json`, `Origin` (browsers send it), and either
`X-Define-Session: <token from an earlier response>` or `X-Turnstile-Token: <Turnstile token>`.

```json
{ "v": 1, "word": "ward", "sentence": "She spent three nights on the surgical ward after the operation." }
```

200:

```json
{
  "v": 1, "source": "llm", "model": "@cf/google/gemma-4-26b-a4b-it", "cached": false,
  "word": "ward", "lemma": "ward", "partOfSpeech": "noun",
  "meaning": "A room or section of a hospital where patients with a similar condition stay.",
  "example": "He was moved to the children's ward.",
  "translation": "bangsal (rumah sakit)"
}
```

When a Turnstile token was verified, the response also carries `X-Define-Session` and
`X-Define-Session-Exp` (unix seconds) headers. The client sends that session on later taps
until it expires (30 min, bound to the client IP), then gets a new Turnstile token.

Errors are `{ "v": 1, "error": "<code>", "message": "..." }`:

| HTTP | error | meaning | client should |
| --- | --- | --- | --- |
| 400 | `invalid_input` | bad JSON, length/charset, word not in sentence | show "Can't look this up." |
| 401 | `turnstile_required` | no valid session and no Turnstile token | get a token, retry once |
| 403 | `origin_not_allowed` | Origin not allowed | dictionary fallback |
| 403 | `turnstile_failed` | Turnstile rejected (bad/replayed token, wrong host/action) | reset widget, retry once, else fallback |
| 404 | `not_found` | path not in `DEFINE_PATHS` | — |
| 405 | `method_not_allowed` | not POST/OPTIONS | — |
| 413 | `payload_too_large` | body > 2 KB | — |
| 415 | `unsupported_media_type` | not JSON | — |
| 429 | `rate_limited` | per-IP limit; see `Retry-After` | fallback, skip Worker for 60 s |
| 502 | `bad_model_output` | model answer failed JSON/schema checks | fallback |
| 503 | `model_unavailable` / `turnstile_unavailable` / `misconfigured` | Workers AI error or daily free allocation used up / Siteverify down / secrets missing | fallback |
| 504 | `model_timeout` | model took > 9 s | fallback |

The dictionary fallback (dictionaryapi.dev + MyMemory + Google Translate link) runs in the
browser, not here, because MyMemory's free quota is per caller IP.

## Request pipeline

Origin check → method/content-type/size → input validation → session or Turnstile
(Siteverify, rate-limited per IP) → Cache API lookup → per-IP rate limit (cache misses
only) → Workers AI (9 s timeout; one retry without JSON-schema options only if the model rejects them; reasoning off, 600-token budget) → tolerant parsing and validation → cache (30 days) → JSON.

Cache key: `define:v1:<model>:<lowercased word>:<sha256(lowercased sentence)[0..32]>`.
The Cache API only works when the Worker runs on a custom domain or zone route
(not on `*.workers.dev`); without it everything still works, just uncached.

## Routing (route-agnostic)

The code does not hard-code a hostname. Routing lives in `wrangler.toml`:

- Production: same-origin route `abdhilabs.com/api/define*` on the abdhilabs.com zone
  (the `*` makes URLs with a query string match too).
  The site Worker owns `abdhilabs.com/*`; Cloudflare picks the most specific route
  pattern, so `/api/define` always reaches this Worker. The popup calls
  `fetch('/api/define')`, so there is no CORS preflight.
- The route also runs in front of whatever else serves the hostname, so it works
  before and after the site's own hosting changes.
- Allowed origin: `https://abdhilabs.com` only (`ALLOWED_ORIGINS`). `www` redirects to
  the apex. The Origin check stays: browsers send `Origin` on same-origin POSTs, and
  anything else gets 403. Turnstile hostnames follow the allowlist plus the Worker's own host.
- `DEFINE_PATHS` is `/api/define` in production; the `dev` environment also accepts `/define`.
- `localhost:3000` / `127.0.0.1:3000` are allowed only in the `dev` environment.

## Local development

```sh
cd worker/define
yarn install
yarn test                         # unit tests, no network, no Cloudflare account
cp .dev.vars.example .dev.vars    # Cloudflare's public Turnstile test keys
npx wrangler login                # Workers AI always runs on your account, even in dev
yarn dev                          # = wrangler dev --env dev, on http://localhost:8787
```

## Trap-sentence golden set

`test/golden.json` holds ~30 sentences where a dictionary picks the wrong sense
(ward, ship, bank, iOS, harness, phrasal verbs, ...). With `yarn dev` running:

```sh
node scripts/golden.mjs --endpoint http://localhost:8787/define --dev
```

It sends one request every 2.5 s (rate limits), prints a table, and writes
`golden-results.json` (git-ignored). Grade it by hand. Pass bar: every response is valid
JSON, at least 27 of 30 senses are right, and the Indonesian reads naturally. Uses the
Workers AI free daily allocation (about 31 lookups).

## Deploy (owner only, after review)

One-time:

1. Cloudflare dashboard → Turnstile → add a widget for the hostname `abdhilabs.com`,
   mode **Managed** or **Invisible**. Keep the site key for the frontend PR; the secret key
   goes into the Worker in step 3.
2. `cd worker/define && yarn install && npx wrangler login`
3. `npx wrangler secret put TURNSTILE_SECRET --env=""` (paste the widget secret key)
4. `npx wrangler secret put SESSION_SECRET --env=""` (paste the output of `openssl rand -hex 32`)

Each deploy:

```sh
yarn test
npx wrangler deploy --env=""
```

The first deploy attaches the route `abdhilabs.com/api/define*` to the Worker. Smoke test from a terminal
(expected: 403 for a foreign origin, 401 without Turnstile for the real origin):

```sh
curl -s -X POST https://abdhilabs.com/api/define -H 'Origin: https://evil.example' -H 'Content-Type: application/json' -d '{"v":1,"word":"ward","sentence":"on the ward"}'
curl -s -X POST https://abdhilabs.com/api/define -H 'Origin: https://abdhilabs.com' -H 'Content-Type: application/json' -d '{"v":1,"word":"ward","sentence":"on the ward"}'
```

Rollback: `npx wrangler rollback`. The site keeps working with the Worker down
(the popup falls back to the dictionary).

Never deploy `--env dev`.
