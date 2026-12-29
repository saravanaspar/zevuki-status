import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { onRequest } from './functions/history.json.js'

test('only the Pi can replace the report, and only with a newer sample', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  let object
  const env = {
    PI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    HISTORY: {
      get: () => object,
      head: () => object,
      put: (key, body, { customMetadata, onlyIf }) => {
        assert.equal(key, 'history.json')
        assert.deepEqual(onlyIf, object ? { etagMatches: 'a' } : { etagDoesNotMatch: '*' })
        return object = { body, customMetadata, etag: 'a' }
      },
    },
  }
  const run = (method, body, signature) => onRequest({ env, request: new Request('https://example.test/history.json', {
    method, body, headers: body ? { 'Content-Length': String(body.length), 'X-Signature': signature } : {},
  }) })
  const put = body => run('PUT', body, sign(null, Buffer.from(body), privateKey).toString('base64'))
  const data = offset => JSON.stringify({ updated: new Date(Date.now() + offset).toISOString() })
  const first = data(-1000)
  assert.equal((await run('GET')).status, 503)
  assert.equal((await run('PUT', first, '')).status, 403)
  assert.equal((await run('PUT', first, Buffer.alloc(64).toString('base64'))).status, 403)
  assert.equal((await put(data(-99000))).status, 400)
  assert.equal((await put(first)).status, 204)
  assert.equal((await put(first)).status, 409)
  const latest = data(0)
  assert.equal((await put(latest)).status, 204)
  assert.equal((await put(first)).status, 409)
  const response = await run('GET')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(await response.text(), latest)
})
