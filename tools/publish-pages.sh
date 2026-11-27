#!/usr/bin/env bash
# Build the GitHub Pages site and push it to the gh-pages branch.
# index.html is written as a page fragment (no doctype/head), so this wraps it
# in a full HTML document and copies js/ next to it.
# Usage: tools/publish-pages.sh ["commit message"]
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
msg="${1:-Publish site from $(git -C "$root" rev-parse --short HEAD)}"
ga_id="${GA_ID:-$(tr -d '[:space:]' < "$root/tools/ga-id" 2>/dev/null || true)}"
ga=''
if [ -n "$ga_id" ]; then
  ga="<script async src=\"https://www.googletagmanager.com/gtag/js?id=$ga_id\"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','$ga_id');</script>"
fi
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
cp -r "$root/js" "$out/js"
{
  printf '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
  printf '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
  [ -n "$ga" ] && printf '%s\n' "$ga"
  printf '</head>\n<body>\n'
  cat "$root/index.html"
  printf '\n</body>\n</html>\n'
} > "$out/index.html"
touch "$out/.nojekyll"
remote="$(git -C "$root" remote get-url origin)"
cd "$out"
git init -q -b gh-pages
git add -A
git commit -q -m "$msg"
git push -q -f "$remote" gh-pages
echo "Pushed gh-pages to $remote"
