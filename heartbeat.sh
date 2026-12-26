#!/bin/bash
# Run on an independent host with gh signed in. No customer credentials needed.
set -eu
repo=saravanaspar/zevuki-status
updated=$(gh api "repos/$repo/contents/history.json?ref=gh-pages" -H 'Accept: application/vnd.github.raw+json' | jq -er '.updated')
age=$(( $(date +%s) - $(date -d "$updated" +%s) ))
if (( age >= 900 )); then
  gh workflow run check.yml --repo "$repo" --ref main
fi
if (( age >= 2700 )); then
  echo "Zevuki monitoring delayed. Last check: $updated" >&2
  exit 1
fi
