// Checks every service, adds the result to history.json and writes the page.
// node check.js <output folder>
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { connect } from 'node:tls'
import { pathToFileURL } from 'node:url'
import { render } from './page.js'
import { services } from './services.js'

const TIMEOUT = 15_000
const KEEP_DAYS = 90

async function http({ url, status, resource }) {
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT), headers: { 'user-agent': 'zevuki-status' } })
  if (resource && response.status === status) {
    if ((await response.json()).resource !== resource) throw new Error('wrong MCP resource')
  } else await response.body?.cancel()
  if (response.status !== status) throw new Error(`status ${response.status}`)
}

function mail({ host, port, greeting }) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port, servername: host })
    const end = (error) => { socket.destroy(); error ? reject(error) : resolve() }
    socket.setTimeout(TIMEOUT, () => end(new Error('no answer')))
    socket.once('error', end)
    socket.once('end', () => end(new Error('connection closed')))
    socket.once('data', (data) => end(data.toString().startsWith(greeting) ? null : new Error('unexpected greeting')))
  })
}

/** Up if any of three tries works, so one lost packet isn't an outage. */
export async function check(service, { tries = 3, pause = 10_000 } = {}) {
  let reason
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((done) => setTimeout(done, pause))
    try {
      const started = Date.now()
      await (service.url ? http(service) : mail(service))
      return { up: true, ms: Date.now() - started }
    } catch (error) { reason = error.cause?.code ?? error.code ?? error.message }
  }
  return { up: false, reason: String(reason) }
}

/** Counts per day: [checks that passed, all checks]. */
export function record(history, results, now) {
  const day = now.toISOString().slice(0, 10)
  const oldest = new Date(now - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10)
  const next = { updated: now.toISOString(), services: {} }
  for (const [id, result] of Object.entries(results)) {
    const past = history?.services?.[id] ?? {}
    const days = Object.fromEntries(Object.entries(past.days ?? {}).filter(([d]) => d > oldest))
    const [up, all] = days[day] ?? [0, 0]
    days[day] = [up + (result.up ? 1 : 0), all + 1]
    const downSince = result.up ? null : past.downSince ?? now.toISOString()
    next.services[id] = { up: result.up, ms: result.ms ?? null, downSince, days }
  }
  return next
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] ?? 'site'
  await mkdir(out, { recursive: true })
  let history = null
  try { history = JSON.parse(await readFile(`${out}/history.json`, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
  const results = Object.fromEntries(await Promise.all(services.map(async (s) => [s.id, await check(s)])))
  for (const [id, r] of Object.entries(results)) console.log(id, r.up ? `up ${r.ms} ms` : `DOWN ${r.reason}`)
  const next = record(history, results, new Date())
  await writeFile(`${out}/history.json`, JSON.stringify(next) + '\n')
  await writeFile(`${out}/index.html`, render(next))
}
