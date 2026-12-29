#!/bin/sh
# Optional read-only diagnostic. Never starts a GitHub run.
set -eu
cd "$(dirname "$0")"
node --input-type=module <<'JS'
import { summary } from './page.js'
const res = await fetch('https://zevuki-status.pages.dev/history.json', { signal: AbortSignal.timeout(8000) })
if (!res.ok) throw new Error('No report available')
const history = await res.json()
const { unknown, down, headline } = summary(history)
console.log(history.updated, headline)
if (unknown || down) process.exitCode = 1
JS
