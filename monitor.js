import { readFileSync } from 'node:fs'
import { sign } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as wait } from 'node:timers/promises'
import { check, record } from './check.js'
import { services } from './services.js'

const db = new DatabaseSync('monitor.sqlite')
db.exec(`
  CREATE TABLE IF NOT EXISTS snapshot(id INTEGER PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS samples(at INTEGER PRIMARY KEY, results TEXT NOT NULL);
`)
const key = readFileSync(process.env.HOME + '/.config/zevuki-status/publisher.pem')
const seed = db.prepare('SELECT data FROM snapshot WHERE id=1').get()?.data
let history = JSON.parse(seed ?? readFileSync('seed.json', 'utf8'))
let lastUpload
const expiring = (state, now) => state?.expires && Date.parse(state.expires) - now < 14 * 86400000

async function sample() {
  const results = Object.fromEntries(await Promise.all(services.map(async s => [s.id, await check(s)])))
  const now = new Date()
  const next = record(history, results, now)
  for (const [id, state] of Object.entries(next.services)) {
    const previous = history.services[id]
    if (!state.up && previous?.up !== false) console.warn(id, 'DOWN')
    if (state.up && previous?.up === false) console.log(id, 'recovered')
    if (expiring(state, now) && !expiring(previous, Date.parse(history.updated))) {
      console.warn(id, 'TLS certificate expires', state.expires)
    }
  }
  const body = JSON.stringify(next)
  db.exec('BEGIN')
  db.prepare('INSERT INTO samples VALUES (?, ?)').run(+now, JSON.stringify(results))
  db.prepare('DELETE FROM samples WHERE at < ?').run(now - 30 * 86400000)
  db.prepare('INSERT OR REPLACE INTO snapshot VALUES (1, ?)').run(body)
  db.exec('COMMIT')
  history = next
  try {
    const response = await fetch('https://zevuki-status.pages.dev/history.json', {
      method: 'PUT', body, redirect: 'error', signal: AbortSignal.timeout(7000),
      headers: { 'Content-Type': 'application/json', 'X-Signature': sign(null, Buffer.from(body), key).toString('base64') },
    })
    await response.body?.cancel()
    if (response.status !== 204) throw new Error()
    if (!lastUpload) console.log('Reporting', services.length, 'services')
    lastUpload = true
  } catch {
    if (lastUpload !== false) console.error('Status upload failed. Retrying on the next check.')
    lastUpload = false
  }
}

// Never overlap checks or run a backlog after a slow network.
while (true) {
  const started = performance.now()
  await sample()
  await wait(Math.max(1000, 30000 - (performance.now() - started)))
}
