#!/usr/bin/env bash
# Smoke test for a deployed abdhilabs.com build.
#
#   scripts/smoke-test.sh https://abdhilabs.com            # production
#   scripts/smoke-test.sh https://<preview>.workers.dev    # Version URL
#   scripts/smoke-test.sh http://127.0.0.1:8787            # wrangler dev
#
# Does not follow redirects. A cache-busting query and no-cache request
# headers avoid stale edge hits. Each check retries a few times so a deploy
# that is still spreading does not fail the run.
set -euo pipefail

BASE="${1:?usage: smoke-test.sh <base-url>}"
BASE="${BASE%/}"
BUST="smoke=${GITHUB_SHA:-local}"
ATTEMPTS="${SMOKE_ATTEMPTS:-10}"

body="$(mktemp)"
headers="$(mktemp)"
trap 'rm -f "$body" "$headers"' EXIT
failures=0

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

# expect <path> <status> [curl args...]: retries until the status matches
expect() {
  local path="$1" want="$2"
  shift 2
  local i
  for ((i = 1; i <= ATTEMPTS; i++)); do
    request "$path" "$@"
    [[ "$code" == "$want" ]] && return 0
    echo "  attempt ${i}/${ATTEMPTS} ${path} -> ${code:-curl-failed} (want ${want})"
    sleep 3
  done
  return 1
}

fail() {
  echo "FAIL $*"
  failures=$((failures + 1))
}

has_body() { grep -F -q -- "$1" "$body"; }
header() { grep -i "^$1:" "$headers" | head -1 | cut -d' ' -f2- | tr -d '\r'; }

page() {
  local path="$1"
  shift
  if ! expect "$path" 200; then fail "$path status ${code}"; return; fi
  local snippet
  for snippet in "$@"; do
    has_body "$snippet" || fail "$path body missing: $snippet"
  done
  [[ "$(header X-Content-Type-Options)" == "nosniff" ]] || fail "$path missing X-Content-Type-Options"
  [[ "$(header Cache-Control)" == "no-cache" ]] || fail "$path Cache-Control is '$(header Cache-Control)', want no-cache"
  echo "OK   $path"
}

page / '<title>Abdhi | iOS Engineer</title>' '<link rel="canonical" href="https://abdhilabs.com/" />'
page /blog '<title>Writing | Abdhi</title>' '<link rel="canonical" href="https://abdhilabs.com/blog" />'
page /reads '<link rel="canonical" href="https://abdhilabs.com/reads" />'
page /projects '<title>Projects | Abdhi</title>' '<link rel="canonical" href="https://abdhilabs.com/projects" />'
page /resume '<title>Resume | Abdhi</title>' '<link rel="canonical" href="https://abdhilabs.com/resume" />'

# Every article in the sitemap must serve its own prerendered page.
if expect /sitemap.xml 200 && has_body '<urlset'; then
  echo "OK   /sitemap.xml"
  mapfile -t article_paths < <(grep -oE 'https://abdhilabs.com/(blog|reads)/[^<]+' "$body" | sed 's#https://abdhilabs.com##')
  [[ "${#article_paths[@]}" -gt 0 ]] || fail "sitemap lists no articles"
  for path in "${article_paths[@]}"; do
    page "$path" "<link rel=\"canonical\" href=\"https://abdhilabs.com${path}\" />"
  done
else
  fail "/sitemap.xml"
fi

if expect /robots.txt 200 && has_body 'Sitemap:'; then echo "OK   /robots.txt"; else fail "/robots.txt"; fi
if expect /reads/posts.json 200 && has_body '.md'; then echo "OK   /reads/posts.json"; else fail "/reads/posts.json"; fi

# Trailing slash: /blog/ redirects to the canonical /blog.
if expect /blog/ 307 && [[ "$(header Location)" == /blog* ]]; then
  echo "OK   /blog/ -> $(header Location)"
else
  fail "/blog/ status ${code} location '$(header Location)'"
fi

# Unknown route: SPA shell, for crawlers (no Sec-Fetch-Mode) and browsers.
if expect /reads/no-such-article 200 && has_body '<div id="root">'; then echo "OK   unknown route (crawler)"; else fail "unknown route (crawler) ${code}"; fi
if expect /reads/no-such-article 200 --header 'Sec-Fetch-Mode: navigate' && has_body '<div id="root">'; then
  echo "OK   unknown route (navigation)"
else
  fail "unknown route (navigation) ${code}"
fi

# Missing build file: real 404, not the HTML shell.
if expect /static/js/does-not-exist.js 404; then echo "OK   missing /static file -> 404"; else fail "missing /static file -> ${code}"; fi

# Real hashed asset: long immutable cache.
request /
asset="$(grep -oE '/static/js/main\.[0-9a-f]+\.js' "$body" | head -1 || true)"
if [[ -n "$asset" ]] && expect "$asset" 200 && [[ "$(header Cache-Control)" == *immutable* ]]; then
  echo "OK   $asset immutable"
else
  fail "static asset '${asset}' status ${code:-} cache '$(header Cache-Control)'"
fi

if [[ "$failures" -gt 0 ]]; then
  echo "Smoke test: ${failures} failure(s) against ${BASE}"
  exit 1
fi
echo "Smoke test passed against ${BASE}"
