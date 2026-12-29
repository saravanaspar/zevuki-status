import { stale } from '../freshness.js'

const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' }

export async function onRequest({ request, env }) {
  const bucket = env.HISTORY
  const key = 'history.json'
  if (request.method === 'GET') {
    const object = await bucket.get(key)
    return new Response(object?.body ?? null, { status: object ? 200 : 503, headers })
  }
  if (request.method !== 'PUT') return new Response(null, { status: 405 })

  // Verify the exact bytes before parsing. Only the Pi holds the private key.
  const signature = request.headers.get('X-Signature')
  if (!signature || !/^[A-Za-z0-9+/]{86}==$/.test(signature)) return new Response(null, { status: 403 })
  const size = Number(request.headers.get('Content-Length'))
  if (!size || size > 65536) return new Response(null, { status: 413 })
  const bytes = value => Uint8Array.from(atob(value), c => c.charCodeAt(0))
  const publicKey = await crypto.subtle.importKey('spki', bytes(env.PI_PUBLIC_KEY), 'Ed25519', false, ['verify'])
  const body = await request.arrayBuffer()
  if (!await crypto.subtle.verify('Ed25519', publicKey, bytes(signature), body)) {
    return new Response(null, { status: 403 })
  }
  const { updated } = JSON.parse(new TextDecoder().decode(body))
  if (stale(updated)) return new Response(null, { status: 400 })
  const previous = await bucket.head(key)
  if (previous && updated <= previous.customMetadata.updated) return new Response(null, { status: 409 })
  const written = await bucket.put(key, body, {
    customMetadata: { updated },
    onlyIf: previous ? { etagMatches: previous.etag } : { etagDoesNotMatch: '*' },
  })
  return new Response(null, { status: written ? 204 : 409 })
}
