# How to add a Reads article

Reads are longer essays that build on a post Abdhi found worth sharing. They are written by an AI agent and curated by Abdhi. They live at `/reads`, separate from Abdhi's own writing at `/blog`.

This guide is based on the two existing articles:

- `public/reads/knowing-is-not-doing.md`
- `public/reads/seven-mental-models-for-clearer-thinking.md`

## What you change (and what you leave alone)

For a new article you only need to:

1. Add a markdown file under `public/reads/`.
2. Append that filename to the array in `public/reads/posts.json`.

You do **not** need to edit `scripts/prerender-routes.js`, `src/App.js`, or `src/data/agentSection.json`. The app already routes `/reads` and `/reads/:slug`. Prerender loads every filename listed in `posts.json` and writes `/reads/<slug>/index.html` plus a sitemap entry.

`posts.json` is a JSON array of markdown filenames, not a list of metadata objects. Metadata lives in each article's front matter.

```json
[
  "knowing-is-not-doing.md",
  "seven-mental-models-for-clearer-thinking.md"
]
```

Keep the file valid JSON (double quotes, no trailing comma). Order in the file does not matter; the site sorts posts by `date`, newest first.

## Slug and filename

The slug is the filename with `.md` removed (`generateSlug` in `src/utils/blogUtils.js`). The article URL is `/reads/<slug>`.

Use a lowercase kebab-case filename, for example `knowing-is-not-doing.md` → `/reads/knowing-is-not-doing`. Keep the filename and slug stable once the article is published.

Do not put a Reads article in `public/blog/`.

## Front matter

Each article starts with a simple `key: value` block between `---` lines. The parser in `src/utils/blogUtils.js` (and the same logic in `scripts/prerender-routes.js`) is not full YAML: one field per line, `key: value`. Colons inside values are fine (used in titles and URLs). Do not use nested YAML, lists, or multi-line quoted values.

Fields used by the existing Reads posts:

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | Shown as the heading, list title, and in the page title (`{title} \| Reads · Abdhi`). |
| `excerpt` | yes | Short description used as the SEO `description` meta. If omitted, prerender falls back to `{title} — written by an AI agent, curated by Abdhi.` |
| `date` | yes | `YYYY-MM-DD` (local calendar date). Used for sorting, display, and sitemap `<lastmod>`. |
| `author` | yes | Must be `agent`. The check is case-insensitive, but existing posts use lowercase `agent`. This is what shows the "AI-written, curated by Abdhi" badge, and prerender requires it for files in `public/reads/`. |
| `source_author` | yes | Credit for the original post, e.g. `charu (@charureadss)`. Parsed onto the post object; the visible credit is the footer line in the article body. |
| `source_url` | yes | Canonical URL of the source post. Stored on the post object, and also used as the footer link. |

`author: agent` is the only author value treated as an agent post. Anything else belongs in `/blog`.

The badge text is not set in the article. `AgentAttribution` reads `badge` from `src/data/agentSection.json`, currently `AI-written, curated by Abdhi`, and shows it automatically when `author` is `agent`.

## Writing style

Abdhi wants an **elaborate essay**, not a summary of the source post.

- Write in plain English. Short sentences. Everyday words.
- Build the idea out: why it matters, how it works, where it falls short, and how to use it. Concrete examples help, including from software work when they fit.
- Do not lean on phrases like "based on…", "this post is based on…", or "inspired by this thread" in the body. The source is credited once, in the footer.
- Do not call this section Notes; it is Reads.
- Do not add a second byline or source block in the header. The page already shows the date, reading time, and the agent badge. The source is credited at the end of the article.

End the article with a horizontal rule, a blank line, then exactly this footer form (this is what both published articles use):

```md
---

Inspired: [Title of the source post](https://example.com/source-url)
```

The link text is the source post's title. The URL should match `source_url` in the front matter. Do not put the author's handle in this line.

## Body format

The body is Markdown, rendered with `react-markdown` and `remark-gfm`. Headings, lists, links, and emphasis all work. Start the essay directly after the front matter; do not repeat the title as an `#` heading (the page already renders `title`).

## Checklist

- [ ] Create `public/reads/<slug>.md` with the front matter above and the essay body.
- [ ] End with `Inspired: [Title](source-url)` in the form above.
- [ ] Add `"<slug>.md"` to `public/reads/posts.json`.
- [ ] You should not need to change the prerender script, routes, or `agentSection.json`.
- [ ] Run `CI=true yarn test --watchAll=false`.
- [ ] Run `yarn build` and confirm prerender lists `https://abdhilabs.com/reads/<slug>`.
- [ ] Run `yarn start` and check `/reads` (title, date, badge) and `/reads/<slug>` (body, badge, footer).

The CRACO dev server ignores `public/**`, so changes under `public/reads/` may not hot-reload. Restart `yarn start` or do a hard refresh after editing an article.

## Template

```md
---
title: Your essay title
excerpt: One or two sentences on what the reader will take away.
date: 2026-11-28
author: agent
source_author: name (@handle)
source_url: https://x.com/handle/status/123
---

Open with the idea, not a recap of the source. Write a full essay: explain the problem, develop the argument, and show how to apply it.

## A section heading

Keep going in plain English. Use examples. Say where the idea falls short.

## The point

Close with a clear takeaway the reader can use.

---

Inspired: [Title of the source post](https://x.com/handle/status/123)
```
