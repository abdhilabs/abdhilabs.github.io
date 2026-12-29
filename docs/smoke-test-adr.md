# ADR: verifying a deploy when Cloudflare Bot Fight Mode challenges CI

**Status:** Implemented. `.github/workflows/build-and-deploy.yml` and `scripts/smoke-test.sh` are updated; the zone is unchanged.
**Date:** 2026-12-29
**Scope:** make the `Build & Deploy` pipeline end green on a healthy `abdhilabs.com` while still going red on a broken build, without weakening the zone's bot protection.

---

## 1. What was broken

Every push to `main` failed in the last step of the `Deploy to Cloudflare` job: `scripts/smoke-test.sh https://abdhilabs.com`. From run 52407052202 (commit `78f0afc`):

- 11 checks failed with HTTP 403 (`/`, `/blog`, `/reads`, `/projects`, `/resume`, `/sitemap.xml`, `/reads/posts.json`, `/blog/`, both unknown-route checks, the static asset check).
- `/robots.txt` returned 200 and the missing `/static` file returned 404; every other check got 403, including `/sitemap.xml`, so the outcome was not simply "static assets pass".
- Each failing check retried 10 times over ~30 s and got 403 every time.
- From the homelab the same URLs return 200 with any user agent, and the PR preview job's smoke test against the uploaded version's `workers.dev` URL passes.

The zone has Bot Fight Mode on (`bot_management.fight_mode: true`, `enable_js: true`, `security_level: medium`, no WAF custom rules). Bot Fight Mode runs outside the Ruleset Engine: a WAF `Skip` rule, Page Rules, and (on Free) anything short of an IP Access rule cannot skip it, and GitHub-hosted runner ranges are large and change. So a runner request to the zone is answered by Cloudflare with a challenge page — HTTP 403 with `cf-mitigated: challenge` and none of the site in the body.

The deploy itself was never broken. The pipeline could not tell the difference between "the site is fine" and "Cloudflare challenged us", which is why the check was useless in both directions.

---

## 2. Decision

**Chosen: verify the build on a vantage Bot Fight Mode does not challenge, and never treat a challenge as a pass.**

1. The deploy job now uploads the build as a Worker version (`wrangler versions upload`), smoke-tests that version on its `workers.dev` Version URL with the strict smoke test, and only then runs the existing `wrangler deploy` to publish it.
   - The Version URL is served by the `workers.dev` deployment, not the `abdhilabs.com` zone, so the zone's bot protection does not apply; the preview job already proved this path passes the same script.
   - This turns the deploy into verify-then-promote: a failing smoke test stops the job before the deploy, so a broken build never reaches production and a failed run leaves the live site alone.
   - `wrangler deploy` stays the promotion step on purpose. It also applies route and trigger changes from `wrangler.toml`; `wrangler versions deploy` does not (only `wrangler deploy`, `wrangler triggers deploy` and the dashboard do). Swapping it out would make route edits in `wrangler.toml` silently stop taking effect. The cost is one extra version upload per push; the verified version and the promoted one are the same build directory, uploaded by the same step sequence.
2. `scripts/smoke-test.sh` learns one thing: a response carrying `cf-mitigated: challenge` (Cloudflare's documented marker on every challenge page type) came from Cloudflare, not from the site.
   - Default (strict): a challenge is a failure with an explicit message saying it is not a site failure and how to get around the vantage problem. Nothing else changes; local `wrangler dev` runs and the Version URL run never see one.
   - `--tolerate-challenge`: a challenged check is printed as `BLOCKED <path>` and counted separately; the run still fails on any other wrong status, missing header, or missing body. The job carries a `::warning` annotation and a step-summary line saying the hostname was not verified. The script never prints "Smoke test passed" when anything was blocked.
   - A real 403 from the Worker has no such header and still fails, with or without the flag.
3. The post-promote production step runs `scripts/smoke-test.sh --tolerate-challenge https://abdhilabs.com`. Today it reports BLOCKED from GitHub and stays green; if Bot Fight Mode is ever turned off, or the runner is not challenged, the same step becomes a full strict production check with no workflow change.

---

## 3. Options rejected

**Turn Bot Fight Mode off (owner decision, not taken).** It is one switch and would make the CI step strict again, but it removes a setting the owner turned on, and the cost it carries here is real: Worker-served routes are billed against the Workers Free 100,000 requests/day quota, and scraper traffic is exactly what Bot Fight Mode throttles. The site has no login, form or session to protect, so the security argument is weak — but "weaken a zone control so CI looks simpler" is the wrong trade when the CI side can be fixed. If the owner prefers strict CI over bot protection, the change is dashboard-only: Security → Bots → Bot Fight Mode off (equivalently `PUT /zones/{zone_id}/bot_management` with `{"fight_mode": false}`), and the post-promote step immediately becomes a full production check. Super Bot Fight Mode with a Skip rule would also work, but it is a Pro-plan feature and not worth a subscription for this.

**Only treat a challenge as "not verifiable from here" (script-only change).** Rejected as a standalone fix: from a challenged vantage a dead route, a missing asset and a healthy site all return the same 403. With 11 of 11 checks blocked the run would be green while nothing about production was verified — the "route is dead" check would become invisible, which is the exact failure the pipeline exists to prevent. Challenge detection is kept, but only as an honest report next to a real verification.

**Verify production from another vantage only (scheduled homelab check, or a probe Worker).** Wanted, but it cannot live in this workflow and does not make the pipeline decide anything: a homelab cron is outside the repo, and a Cloudflare Worker fetching its own zone goes through the same zone protection with no guarantee. The homelab command stays the manual end-to-end check: `scripts/smoke-test.sh https://abdhilabs.com` (strict by default).

---

## 4. What a green run proves, and what it cannot

**Proven on a green `main` run:**
- the build, unit tests, Worker tests, dry runs and the smoke-test self-test pass;
- the uploaded version of that build serves every route, article, JSON, redirect, 404, header and immutable asset correctly through Cloudflare's edge, over HTTPS, before promotion — `/`, `/blog`, `/reads`, `/projects`, `/resume`, every URL in the sitemap, `/robots.txt`, `/reads/posts.json`, `/blog/` → 307 `/blog`, unknown routes for crawlers and browsers, missing `/static` → 404, and the hashed bundle with `Cache-Control: immutable`;
- the build was deployed to production by `wrangler deploy`;
- the `abdhilabs.com` hostname answered on the zone (a challenge, or a strictly checked response if the runner was not challenged).

**Not proven from CI while Bot Fight Mode is on:**
- that `https://abdhilabs.com` itself serves that build to a real visitor. A challenge cannot be told apart from a dead origin. That needs a request from an IP Cloudflare does not challenge — run `scripts/smoke-test.sh https://abdhilabs.com` from the homelab, or watch the post-promote step turn into a real check if the domain stops being challenged.

**Proven by the self-test (`scripts/smoke-test.selftest.mjs`, run in the build job):**
- a healthy build passes; a dead route (`/blog` → 404), a missing bundle, a wrong header (no `X-Content-Type-Options`) and a real 403 all fail, with and without `--tolerate-challenge` where relevant; a challenge on every route is a failure by default and a reported `BLOCKED` with no "passed" line under `--tolerate-challenge`; one challenged route among healthy ones is reported without hiding the rest.

---

## 5. Files changed

- `scripts/smoke-test.sh` — challenge detection via `cf-mitigated: challenge`, `--tolerate-challenge`, `BLOCKED` reporting, no retries against a challenge, `::warning` + step summary when anything was blocked, no sleep after the last retry.
- `scripts/smoke-test.selftest.mjs` — local mock in the shape of production with ten cases, including the negative ones above.
- `.github/workflows/build-and-deploy.yml` — smoke-test self-test in the build job; deploy job uploads the build as a version, resolves its Version URL, smoke-tests it strictly, then deploys with `wrangler deploy` and probes production with `--tolerate-challenge`. Pinned action SHAs and harden-runner steps unchanged.
- `AGENTS.md` — Verify section mentions the self-test. Its CI paragraph still describes the old flow; the intended wording is at the end of this file.

Suggested replacement for the CI paragraph in `AGENTS.md`:

> CI (`.github/workflows/build-and-deploy.yml`): every PR and push runs tests, the build and the smoke-test self-test. PRs upload a Worker version without deploying it and smoke-test its Version URL. Pushes to `main` upload the build as a version, smoke-test that Version URL strictly, deploy with `wrangler deploy`, then probe https://abdhilabs.com with `--tolerate-challenge`: the zone's Bot Fight Mode challenges GitHub's runner IPs (`cf-mitigated: challenge`) and cannot be skipped by a rule, so a blocked probe is reported as unverified, not counted as a pass. Verify the public hostname with `scripts/smoke-test.sh https://abdhilabs.com` from a network Cloudflare does not challenge.
