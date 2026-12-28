#!/usr/bin/env bash
# Smoke test for a deployed abdhilabs.com build.
#
#   scripts/smoke-test.sh https://abdhilabs.com            # production
#   scripts/smoke-test.sh https://<preview>.workers.dev    # Version URL
#   scripts/smoke-test.sh http://127.0.0.1:8787            # wrangler dev
#   scripts/smoke-test.sh --tolerate-challenge https://abdhilabs.com
#
# Does not follow redirects. A cache-busting query and no-cache request
# headers avoid stale edge hits. Each check retries a few times so a deploy
# that is still spreading does not fail the run.
#
# Cloudflare bot protection (Bot Fight Mode) answers automated clients from
# datacenter IPs itself: a challenge page, HTTP 403 with the documented
# `cf-mitigated: challenge` response header and nothing of the site in the
# body. That response is indistinguishable from a dead site, so by default it
# is a failure. With --tolerate-challenge it is reported as BLOCKED and counted
# separately, and any other wrong status, missing header or missing body still
# fails: only use it for a hostname behind bot protection whose build was
# verified somewhere Cloudflare does not challenge (CI verifies the Worker
# Version URL before promoting it).
set -euo pipefail

tolerate_challenge=0
BASE=""
for arg in "$@"; do
  case "$arg" in
    --tolerate-challenge) tolerate_challenge=1 ;;
    -h|--help) echo "usage: smoke-test.sh [--tolerate-challenge] <base-url>"; exit 0 ;;
    -*) echo "smoke-test.sh: unknown option ${arg}" >&2; exit 2 ;;
    *)
      if [[ -n "$BASE" ]]; then echo "smoke-test.sh: one base URL only" >&2; exit 2; fi
      BASE="$arg"
      ;;
  esac
done
if [[ -z "$BASE" ]]; then echo "usage: smoke-test.sh [--tolerate-challenge] <base-url>" >&2; exit 2; fi
BASE="${BASE%/}"
BUST="smoke=${GITHUB_SHA:-local}"
ATTEMPTS="${SMOKE_ATTEMPTS:-10}"

body="$(mktemp)"
headers="$(mktemp)"
trap 'rm -f "$body" "$headers"' EXIT
failures=0
blocked=0
code=""

# request <path> [extra curl args...] -> sets $code; body/headers in files
request() {
  local path="$1"
  shift
  local sep='?'
  [[ "$path" == *\?* ]] && sep='&'
  code="$(curl --silent --show-error --output "$body" --dump-header "$headers" \
    --write-out '%{http_code}' --max-redirs 0 --connect-timeout 5 --max-time 15 \
    --header 'Cache-Control: no-cache' --header 'Pragma: no-cache' \
    "$@" "${BASE}${path}${sep}${BUST}" || true)"
}

header() { grep -i "^$1:" "$headers" | head -1 | cut -d' ' -f2- | tr -d '\r'; }

# Cloudflare answered with its own challenge page instead of the site. The
# `cf-mitigated: challenge` header is set on every challenge page type
# (developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/detect-response).
# A real 403 from the Worker has no such header and is still a failure.
challenged() { [[ "$(header cf-mitigated)" == "challenge" ]]; }

# expect <path> <status> [curl args...]: retries until the status matches.
# Returns 0 on a match, 2 when Cloudflare challenged the request, 1 otherwise.
expect() {
  local path="$1" want="$2"
  shift 2
  local i
  for ((i = 1; i <= ATTEMPTS; i++)); do
    request "$path" "$@"
    if challenged; then return 2; fi
    [[ "$code" == "$want" ]] && return 0
    echo "  attempt ${i}/${ATTEMPTS} ${path} -> ${code:-curl-failed} (want ${want})"
    if ((i < ATTEMPTS)); then sleep 3; fi
  done
  return 1
}

fail() {
  echo "FAIL $*"
  failures=$((failures + 1))
}

# unverified <what> <status>: a bot-protection challenge is never a pass. It is
# a failure by default and a reported gap with --tolerate-challenge.
unverified() {
  if [[ "$tolerate_challenge" -eq 1 ]]; then
    echo "BLOCKED $1 (wanted $2): Cloudflare bot protection challenged the request"
    blocked=$((blocked + 1))
  else
    fail "$1 (wanted $2): Cloudflare bot protection challenged the request (cf-mitigated: challenge), so the site was not reached; this is not a site failure — run from a network Cloudflare does not challenge, or pass --tolerate-challenge"
  fi
}

has_body() { grep -F -q -- "$1" "$body"; }

# page <path> [body snippet...]: expects 200, every snippet, and the page
# headers. Records the outcome; page_ok=1 only when every part was verified.
page_ok=0
page() {
  local path="$1"
  shift
  page_ok=0
  local rc=0
  expect "$path" 200 || rc=$?
  if [[ "$rc" -eq 2 ]]; then unverified "$path" 200; return 0; fi
  if [[ "$rc" -ne 0 ]]; then fail "$path status ${code}"; return 0; fi
  local snippet
  for snippet in "$@"; do
    has_body "$snippet" || fail "$path body missing: $snippet"
  done
  [[ "$(header X-Content-Type-Options)" == "nosniff" ]] || fail "$path missing X-Content-Type-Options"
  [[ "$(header Cache-Control)" == "no-cache" ]] || fail "$path Cache-Control is '$(header Cache-Control)', want no-cache"
  echo "OK   $path"
  page_ok=1
}

root_ok=0
root_asset=""
page / '<title>Abdhi | iOS Engineer</title>' '<link rel="canonical" href="https://abdhilabs.com/" />'
if [[ "$page_ok" -eq 1 ]]; then
  root_ok=1
  # Remember the bundle the / HTML references; the next request overwrites $body.
  root_asset="$(grep -oE '/static/js/main\.[0-9a-f]+\.js' "$body" | head -1 || true)"
fi
page /blog '<title>Writing | Abdhi</title>' '<link rel="canonical" href="https://abdhilabs.com/blog" />'
page /reads '<link rel="canonical" href="https://abdhilabs.com/reads" />'
page /projects '<title>Projects | Abdhi</title>' '<link rel="canonical" href="https://abdhilabs.com/projects" />'
page /resume '<title>Resume | Abdhi</title>' '<link rel="canonical" href="https://abdhilabs.com/resume" />'

# Every article in the sitemap must serve its own prerendered page.
rc=0
expect /sitemap.xml 200 || rc=$?
if [[ "$rc" -eq 2 ]]; then
  unverified /sitemap.xml 200
elif [[ "$rc" -ne 0 ]]; then
  fail "/sitemap.xml status ${code}"
elif ! has_body '<urlset'; then
  fail "/sitemap.xml body missing: <urlset"
else
  echo "OK   /sitemap.xml"
  mapfile -t article_paths < <(grep -oE 'https://abdhilabs.com/(blog|reads)/[^<]+' "$body" | sed 's#https://abdhilabs.com##')
  [[ "${#article_paths[@]}" -gt 0 ]] || fail "sitemap lists no articles"
  for path in "${article_paths[@]}"; do
    page "$path" "<link rel=\"canonical\" href=\"https://abdhilabs.com${path}\" />"
  done
fi

rc=0
expect /robots.txt 200 || rc=$?
if [[ "$rc" -eq 2 ]]; then unverified /robots.txt 200
elif [[ "$rc" -ne 0 ]]; then fail "/robots.txt status ${code}"
elif ! has_body 'Sitemap:'; then fail "/robots.txt body missing: Sitemap:"
else echo "OK   /robots.txt"; fi

rc=0
expect /reads/posts.json 200 || rc=$?
if [[ "$rc" -eq 2 ]]; then unverified /reads/posts.json 200
elif [[ "$rc" -ne 0 ]]; then fail "/reads/posts.json status ${code}"
elif ! has_body '.md'; then fail "/reads/posts.json body missing: .md"
else echo "OK   /reads/posts.json"; fi

# Trailing slash: /blog/ redirects to the canonical /blog.
rc=0
expect /blog/ 307 || rc=$?
if [[ "$rc" -eq 2 ]]; then unverified "/blog/ -> /blog" 307
elif [[ "$rc" -eq 0 && "$(header Location)" == /blog* ]]; then echo "OK   /blog/ -> $(header Location)"
elif [[ "$rc" -eq 0 ]]; then fail "/blog/ status ${code} location '$(header Location)'"
else fail "/blog/ status ${code}"; fi

# Unknown route: SPA shell, for crawlers (no Sec-Fetch-Mode) and browsers.
rc=0
expect /reads/no-such-article 200 || rc=$?
if [[ "$rc" -eq 2 ]]; then unverified "unknown route (crawler)" 200
elif [[ "$rc" -ne 0 ]]; then fail "unknown route (crawler) ${code}"
elif has_body '<div id="root">'; then echo "OK   unknown route (crawler)"
else fail "unknown route (crawler) body missing: <div id=\"root\">"; fi

rc=0
expect /reads/no-such-article 200 --header 'Sec-Fetch-Mode: navigate' || rc=$?
if [[ "$rc" -eq 2 ]]; then unverified "unknown route (navigation)" 200
elif [[ "$rc" -ne 0 ]]; then fail "unknown route (navigation) ${code}"
elif has_body '<div id="root">'; then echo "OK   unknown route (navigation)"
else fail "unknown route (navigation) body missing: <div id=\"root\">"; fi

# Missing build file: real 404, not the HTML shell.
rc=0
expect /static/js/does-not-exist.js 404 || rc=$?
if [[ "$rc" -eq 2 ]]; then unverified "/static/js/does-not-exist.js" 404
elif [[ "$rc" -ne 0 ]]; then fail "missing /static file -> ${code}"
else echo "OK   missing /static file -> 404"; fi

# Real hashed asset: long immutable cache. The reference comes from the / page
# body the first check fetched; without a verified / there is nothing to test.
if [[ "$root_ok" -eq 1 ]]; then
  if [[ -z "$root_asset" ]]; then
    fail "/ HTML references no /static/js/main.<hash>.js"
  else
    rc=0
    expect "$root_asset" 200 || rc=$?
    if [[ "$rc" -eq 2 ]]; then unverified "$root_asset" 200
    elif [[ "$rc" -eq 0 && "$(header Cache-Control)" == *immutable* ]]; then echo "OK   ${root_asset} immutable"
    elif [[ "$rc" -eq 0 ]]; then fail "static asset '${root_asset}' cache '$(header Cache-Control)', want immutable"
    else fail "static asset '${root_asset}' status ${code:-}"; fi
  fi
else
  echo "SKIP static asset check: / was not verified above"
fi

if [[ "$failures" -gt 0 ]]; then
  echo "Smoke test: ${failures} failure(s) against ${BASE}"
  if [[ "$blocked" -gt 0 ]]; then echo "Smoke test: ${blocked} more check(s) blocked by Cloudflare bot protection"; fi
  exit 1
fi

if [[ "$blocked" -gt 0 ]]; then
  echo "Smoke test: ${blocked} check(s) against ${BASE} were answered by Cloudflare bot protection and could not be verified from this network"
  {
    echo "Smoke test NOT verified from here: ${blocked} check(s) against ${BASE} hit Cloudflare bot protection (cf-mitigated: challenge)."
    echo "Every other response was checked strictly; verify this hostname from a network Cloudflare does not challenge."
  } >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
  echo "::warning title=Smoke test not verified from this network::${blocked} check(s) against ${BASE} hit Cloudflare bot protection (cf-mitigated: challenge). The build was verified on its Version URL; the public hostname could not be checked from here."
  exit 0
fi

echo "Smoke test passed against ${BASE}"
