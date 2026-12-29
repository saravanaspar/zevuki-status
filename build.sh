#!/bin/sh
set -eu
mkdir -p site
cp index.html page.js freshness.js services.js site/
printf '%s\n' '{"version":1,"include":["/history.json"],"exclude":[]}' >site/_routes.json
