import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { check, record } from './check.js'
import { render } from './page.js'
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

test('the page never says that all is well during an outage', () => {
  const good = render(record(null, all(true), new Date()))
  assert.match(good, /All services are working/)
  const bad = render(record(null, { ...all(true), imap: { up: false } }, new Date()))
  assert.match(bad, /One service is down/)
  assert.doesNotMatch(bad, /All services are working/)
})

test('a wrong status is down, the expected one is up', async () => {
  const server = createServer((_, res) => res.writeHead(401).end()).listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  const url = `http://127.0.0.1:${server.address().port}/`
  assert.equal((await check({ url, status: 401 }, { tries: 1 })).up, true)
  assert.deepEqual(await check({ url, status: 200 }, { tries: 2, pause: 1 }), { up: false, reason: 'status 401' })
  server.close()
})

import { stale } from './freshness.js'
import { runInNewContext } from 'node:vm'
test('stale browser snapshots replace green labels and headline', () => {
  const iso = '2026-01-01T00:00:00Z'
  assert.equal(stale(iso, Date.parse(iso)+2699999), false)
  assert.equal(stale(iso, Date.parse(iso)+2700000), true)
  assert.equal(stale('bad timestamp'), true)
  const h = {}, b = {className:'up'}
  const html = render(record(null, all(true), new Date(0)))
  runInNewContext(html.match(/<script>([^]*?)<\/script>/)[1], {document:{querySelector:()=>h,querySelectorAll:()=>[b]},setInterval(){}})
  assert.match(h.textContent, /unknown/)
  assert.equal(b.textContent,'Unknown')
  assert.equal(b.className,'')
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
