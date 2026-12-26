# abdhilabs-content Worker

Posts API for abdhilabs.com, mounted at `abdhilabs.com/api/content*`, stored in D1. Design and limits: [`docs/dynamic-content-adr.md`](../../docs/dynamic-content-adr.md).

## Endpoints

| Method | Path | Auth |
|---|---|---|
| GET | `/api/content/posts?type=blog\|reads` | public |
| GET | `/api/content/posts?type=...&include_drafts=true` | Bearer `CONTENT_TOKEN` |
| GET | `/api/content/posts/:type/:slug` | public (drafts 404) |
| GET | `/api/content/posts/:type/:slug?include_drafts=true` | Bearer `CONTENT_TOKEN` |
| PUT | `/api/content/posts/:type/:slug` | Bearer `CONTENT_TOKEN` |
| DELETE | `/api/content/posts/:type/:slug` | Bearer `CONTENT_TOKEN` |

## Files

- `src/index.js` — routing, auth checks, JSON responses, Cache API, CORS.
- `src/validation.js` — post payload rules.
- `src/db.js` — D1 queries.
- `migrations/0001_posts.sql` — schema.
- `seed/posts.sql` — generated from repo markdown by `node scripts/seed-content.mjs`.
- `test/` — `node:test` suite with an in-memory D1 shim over Node's built-in SQLite.

## Local development

```sh
cd worker/content
yarn install --frozen-lockfile
cp .dev.vars.example .dev.vars        # set CONTENT_TOKEN; never commit .dev.vars
yarn db:migrate:local
yarn db:seed:local
yarn dev                              # wrangler dev on port 8788, local D1
```

Browser calls from the CRA dev server need the dev origin in `.dev.vars` (`ALLOWED_ORIGINS=http://localhost:3000`) and the root app started with:

```sh
REACT_APP_CONTENT_API_BASE=http://127.0.0.1:8788/api/content yarn start
```

Without that variable the app calls same-origin `/api/content`, which is what production does.

## Publishing

```sh
export CONTENT_TOKEN=...               # same value as the Worker secret
export CONTENT_API_URL=http://127.0.0.1:8788/api/content   # local; omit for production
node scripts/content.mjs publish blog public/blog/my-post.md
node scripts/content.mjs unpublish blog my-post
node scripts/content.mjs delete blog my-post
node scripts/content.mjs list reads --all
```

Run tests and a deploy dry run with:

```sh
yarn test
yarn run check
```

Deployment needs the owner's approval and the real D1 `database_id` in `wrangler.toml`; the commands are listed in the ADR.
