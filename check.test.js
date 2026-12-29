import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { check, record } from './check.js'
import { summary } from './page.js'
import { services } from './services.js'

const all = (up) => Object.fromEntries(services.map((s) => [s.id, up ? { up: true, ms: 5 } : { up: false, reason: 'x' }]))

test('counts checks per day, remembers when an outage began and forgets old days', () => {
  let h = record(null, all(true), new Date('2026-01-01T10:00:00Z'))
  h = record(h, all(false), new Date('2026-01-01T10:15:00Z'))
  h = record(h, all(false), new Date('2026-01-01T10:30:00Z'))
  assert.deepEqual(h.services.store.days, { '2026-01-01': [1, 3] })
  assert.equal(h.services.store.downSince, '2026-01-01T10:15:00.000Z')
  h = record(h, all(true), new Date('2026-06-01T00:00:00Z'))
  assert.deepEqual(h.services.store.days, { '2026-06-01': [1, 1] })
  assert.equal(h.services.store.downSince, null)
})

test('the page requires fresh evidence for every service', () => {
  const now = new Date()
  const good = record(null, all(true), now)
  assert.equal(summary(good).headline, 'All services are working')
  const bad = record(good, { ...all(true), imap: { up: false } }, now)
  assert.equal(summary(bad).headline, 'One service is down')
  assert.equal(summary(good, +now + 89999).unknown, false)
  assert.equal(summary(good, +now + 90000).unknown, true)
  assert.equal(summary(good, +now - 30001).unknown, true)
  assert.equal(summary({ updated: 'bad' }).unknown, true)
  assert.equal(summary(null).unknown, true)
  delete good.services.imap
  assert.equal(summary(good).unknown, true)
})

test('a wrong status is down, the expected one is up', async () => {
  const server = createServer((_, res) => res.writeHead(401).end()).listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  const url = `http://127.0.0.1:${server.address().port}/`
  assert.equal((await check({ url, status: 401 }, { tries: 1 })).up, true)
  assert.deepEqual(await check({ url, status: 200 }, { tries: 2, pause: 1 }), { up: false, reason: 'status 401' })
  server.close()
})

test('MCP discovery verifies the resource, even on HTTP 200',async()=>{
  const server=createServer((_,res)=>res.end(JSON.stringify({resource:'https://example.test/mcp'}))).listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  try {
    const url='http://127.0.0.1:'+server.address().port
    const run=resource=>check({url,status:200,resource},{tries:1})
    assert.equal((await run('https://example.test/mcp')).up,true)
    assert.equal((await run('https://wrong.test/mcp')).up,false)
  } finally { server.close() }
})
