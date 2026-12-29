# AGENTS.md

This repository is the source for [abdhilabs.com](https://abdhilabs.com), Abdhi's personal site. Follow this file when you change code or write content here.

## Stack

- Create React App (`react-scripts` 5) with CRACO (`@craco/craco`). Scripts in `package.json` go through CRACO, not `react-scripts` directly.
- React 19, React Router 7, Tailwind CSS, Radix UI, `react-markdown` + `remark-gfm`, and `react-helmet-async`.
- Package manager: Yarn Classic (`yarn@1.22.22`). Use `yarn`, not npm. The site builds with Node 20 (CI uses Node 20).
- After the JS bundle is built, `scripts/prerender-routes.js` writes one HTML shell per route, plus `sitemap.xml` and `robots.txt`. It is hooked up as the `postbuild` script.

Useful commands:

```sh
yarn start                          # dev server (craco start)
CI=true yarn test --watchAll=false  # unit tests (craco test)
yarn build                          # production build + prerender
```

`yarn build` runs `craco build`, then `node scripts/prerender-routes.js`. The prerender step reads `public/blog/posts.json` and `public/reads/posts.json` and writes one HTML file per route. You do not add article routes to the prerender script by hand.

## Layout

- `public/blog/` — Abdhi's own writing. `posts.json` is a JSON array of markdown filenames.
- `public/reads/` — agent-written Reads articles, same `posts.json` shape.
- `src/data/agentSection.json` — Reads section name, slug (`reads`), badge, and labels. Routes in `src/App.js` use this slug (`/reads`, `/reads/:slug`).
- `src/pages/` — route pages, including `ReadsPage.jsx` and `BlogPage.jsx`.
- `src/components/blog/` — shared post list and article UI (`PostsSection.jsx`) and the `AgentAttribution` badge.
- `src/hooks/useBlogPosts.js` and `src/utils/blogUtils.js` — load and parse markdown posts.
- `scripts/prerender-routes.js` — post-build prerender and sitemap.
- `src/utils/blogUtils.test.js` — unit tests for date parsing, front matter, and agent authors.

Do not put Reads articles under `public/blog/`. The prerender script rejects a post with `author: agent` in the blog folder, and rejects a Reads post that is not marked `author: agent`.

## Conventions

- Conventional commits (`feat:`, `fix:`, `docs:`, …).
- Commit as `Abdhi P <rizaabdhi@gmail.com>`.
- Do not add a `Co-authored-by` trailer.
- This is a public repository. Never commit secrets, credentials, `.env` files, server details, deploy host information, runbooks, or security docs. Keep that material out of the repo and out of PR descriptions.

Do not change `wrangler.toml`, `public/_headers`, `worker/site/`, or GitHub Actions workflows unless Abdhi explicitly asks for that work. They control hosting and deploys.

## Hosting and deploy

The site is a Cloudflare Worker with Static Assets (`abdhilabs-site`), configured in the root `wrangler.toml`:

- `build/` is served as static assets. `not_found_handling = "single-page-application"` serves `index.html` for browser navigations that match no file. `html_handling = "drop-trailing-slash"` serves `/blog` from `blog/index.html` and redirects `/blog/` to `/blog`, matching the canonical URLs.
- `worker/site/index.js` runs only for requests that match no file and are not browser navigations. It returns a real 404 for missing files (`/static/*`, anything with an extension, `/api/*`) and the SPA shell otherwise.
- `public/_headers` sets security headers, `Cache-Control: no-cache` for pages, and a one-year immutable cache for hashed `/static/*` files. Headers on responses built by the Worker script are set in `worker/site/index.js`; keep both lists in sync.
- `abdhilabs.com/api/define` is a separate Worker (`worker/define/`) on a more specific route. It is deployed by hand, not by this workflow.
- `abdhilabs.com/api/content` is a separate Worker (`worker/content/`) with its own `wrangler.toml`, D1 binding and route, deployed by hand. The site falls back to repo posts when it is unreachable.
- `www` to apex is a zone Redirect Rule in the Cloudflare dashboard, not code.

Wrangler needs Node 22+, so it lives in `worker/site/package.json`, separate from the site's dependencies:

```sh
cd worker/site && yarn install
yarn test                       # Worker unit tests
yarn dev                        # serves ../../build locally (run `yarn build` at the root first)
yarn check                      # wrangler deploy --dry-run
```

CI (`.github/workflows/build-and-deploy.yml`): every PR and push runs tests, the build and the smoke-test self-test. PRs upload a Worker version without deploying it and smoke-test its Version URL. Pushes to `main` upload the build as a version, smoke-test that Version URL strictly, deploy with `wrangler deploy`, then probe https://abdhilabs.com with `--tolerate-challenge`: the zone's Bot Fight Mode challenges GitHub's runner IPs (`cf-mitigated: challenge`) and cannot be skipped by a rule, so a blocked probe is reported as unverified, not counted as a pass. Verify the public hostname with `scripts/smoke-test.sh https://abdhilabs.com` from a network Cloudflare does not challenge. Roll back with `wrangler rollback` or the Deployments tab in the Cloudflare dashboard.

## Verify

Before you consider a change done:

```sh
CI=true yarn test --watchAll=false
yarn build
```

`yarn build` must finish including prerender (it logs each route). If you touched hosting files, also run the Worker checks above, `scripts/smoke-test.sh http://127.0.0.1:8787` against `yarn dev` in `worker/site`, and `node scripts/smoke-test.selftest.mjs` (needs `build/`), which checks the smoke test itself: a dead route, a missing asset, a wrong header and a real 403 must fail, and a Cloudflare bot challenge must be reported as unverified rather than passed. For Reads content, also check the article at `/reads` and `/reads/<slug>` with `yarn start`.

For the content API Worker: `cd worker/content && yarn test` and `yarn run check`. `yarn check` is Yarn's built-in integrity check, so use `yarn run check` for the Worker dry run.

The CRACO dev server ignores `public/**`, so markdown changes under `public/reads/` may not hot-reload. Restart `yarn start` or do a hard refresh after editing an article.

## Writing Reads articles

End-to-end steps, front matter, style, and a template are in [docs/reads-content-guide.md](docs/reads-content-guide.md).
