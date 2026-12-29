import { get as getHttp } from 'node:http'
import { get as getHttps } from 'node:https'
import { connect } from 'node:tls'

const TIMEOUT = 6000
const KEEP_DAYS = 90

function expiry(socket) {
  const validTo = socket.getPeerCertificate?.()?.valid_to
  return validTo ? new Date(validTo).toISOString() : null
}

function http({ url, status, resource }) {
  const get = url.startsWith('https:') ? getHttps : getHttp
  return new Promise((resolve, reject) => {
    const request = get(url, {
      agent: false, signal: AbortSignal.timeout(TIMEOUT),
      headers: { 'user-agent': 'zevuki-status' },
    }, (response) => {
      const expires = expiry(response.socket)
      if (response.statusCode !== status || !resource) {
        response.destroy()
        if (response.statusCode !== status) reject(new Error(`status ${response.statusCode}`))
        else resolve(expires)
        return
      }
      let body = ''
      response.setEncoding('utf8')
      response.on('data', chunk => {
        body += chunk
        if (body.length > 65536) response.destroy(new Error('discovery too large'))
      })
      response.once('error', reject)
      response.once('end', () => {
        try {
          if (JSON.parse(body)?.resource !== resource) throw new Error('wrong MCP resource')
          resolve(expires)
        } catch (error) { reject(error) }
      })
    })
    request.once('error', reject)
  })
}

function mail({ host, port, greeting }) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port, servername: host, signal: AbortSignal.timeout(TIMEOUT) })
    let prefix = ''
    socket.once('error', reject)
    socket.once('close', () => reject(new Error('connection closed')))
    socket.on('data', data => {
      prefix += data.toString()
      if (prefix.length < greeting.length) return
      if (prefix.startsWith(greeting)) resolve(expiry(socket))
      else reject(new Error('unexpected greeting'))
      socket.destroy()
    })
  })
}

/** Up if any of three tries works, so one lost packet isn't an outage. */
export async function check(service, { tries = 3, pause = 1500 } = {}) {
  let reason
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((done) => setTimeout(done, pause))
    try {
      const started = Date.now()
      const expires = await (service.url ? http(service) : mail(service))
      return { up: true, ms: Date.now() - started, expires }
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
    next.services[id] = { up: result.up, ms: result.ms ?? null, expires: result.expires ?? null, downSince, days }
  }
  return next
}
