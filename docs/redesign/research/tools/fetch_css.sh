#!/usr/bin/env bash
# Download apple.com stylesheets referenced by the saved snapshots (research only).
set -u
cd "$(dirname "$0")/../apple-sources" || exit 1
mkdir -p css
UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
urls=(
  "https://www.apple.com/homepage/styles/index_5yv5lhdf.built.css"
  "https://www.apple.com/v/homepage/a/styles/main.built.css"
  "https://www.apple.com/v/homepage/a/styles/homepage.built.css"
  "https://www.apple.com/api-www/global-elements/global-header/v1/assets/globalheader.css"
  "https://www.apple.com/ac/localnav/9/styles/ac-localnav.built.css"
  "https://www.apple.com/newsroom/styles/global.built.css"
  "https://www.apple.com/newsroom/styles/site.built.css"
)
: > css/MANIFEST.txt
for u in "${urls[@]}"; do
  name=$(echo "$u" | sed 's#https://www.apple.com/##; s#/#_#g')
  code=$(curl -sL -A "$UA" -w '%{http_code}' -o "css/$name" "$u")
  bytes=$(wc -c < "css/$name")
  sha=$(sha256sum "css/$name" | cut -d' ' -f1)
  echo "$name | $u | HTTP $code | $bytes bytes | sha256 $sha" | tee -a css/MANIFEST.txt
done
