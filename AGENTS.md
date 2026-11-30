# AGENTS.md

This repository is the source for [abdhilabs.com](https://abdhilabs.com), Abdhi's personal site. Follow this file when you change code or write content here.

## Stack

- Create React App (`react-scripts` 5) with CRACO (`@craco/craco`). Scripts in `package.json` go through CRACO, not `react-scripts` directly.
- React 19, React Router 7, Tailwind CSS, Radix UI, `react-markdown` + `remark-gfm`, and `react-helmet-async`.
- Package manager: Yarn Classic (`yarn@1.22.22`). Use `yarn`, not npm. The production image builds with Node 20.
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

Do not change `deploy/` or GitHub Actions workflows unless Abdhi explicitly asks for that work.

## Verify

Before you consider a change done:

```sh
CI=true yarn test --watchAll=false
yarn build
```

`yarn build` must finish including prerender (it logs each route). For Reads content, also check the article at `/reads` and `/reads/<slug>` with `yarn start`.

The CRACO dev server ignores `public/**`, so markdown changes under `public/reads/` may not hot-reload. Restart `yarn start` or do a hard refresh after editing an article.

## Writing Reads articles

End-to-end steps, front matter, style, and a template are in [docs/reads-content-guide.md](docs/reads-content-guide.md).
