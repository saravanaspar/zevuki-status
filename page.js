import { stale } from './freshness.js'
import { services } from './services.js'

const date = iso => new Date(iso).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
}) + ' IST'

export function summary(history, now = Date.now()) {
  const unknown = stale(history?.updated, now) ||
    services.some(s => typeof history.services?.[s.id]?.up !== 'boolean')
  if (unknown) return { unknown, headline: 'Status unknown · checks delayed' }
  const down = services.filter(s => !history.services[s.id].up).length
  const headline = down === 0 ? 'All services are working' :
    down === 1 ? 'One service is down' : `${down} services are down`
  return { unknown, headline, down }
}

function drawHistory(row, state, updated) {
  const bars = row.querySelector('.bars')
  let ok = 0, all = 0, seen = 0
  const days = state?.days ?? {}
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.parse(updated) - (29 - i) * 86400000).toISOString().slice(0, 10)
    const [passed, total] = Array.isArray(days[d]) ? days[d] : [0, 0]
    ok += passed
    all += total
    if (total) seen++
    const bar = bars.children[i]
    bar.className = !total ? 'none' : passed === total ? 'ok' : passed / total > 0.95 ? 'some' : 'bad'
    bar.title = d + (total ? ` · ${passed} of ${total} checks passed` : ' · no checks')
  }
  const share = Math.floor(ok / all * 10000) / 100
  const label = all ? `${share}% of ${all} checks passed over ${seen} ${seen === 1 ? 'day' : 'days'}` : 'No checks recorded'
  bars.setAttribute('aria-label', label)
  row.querySelector('p').textContent = label
}

function start() {
  const groups = document.querySelector('#groups')
  for (const group of new Set(services.map(s => s.group))) {
    const rows = services.filter(s => s.group === group).map(s =>
      `<li id="${s.id}"><div class="top"><h3>${s.name}</h3><b>UNKNOWN</b></div>
      <div class="bars" role="img">${'<i></i>'.repeat(30)}</div><p></p><small class="warning"></small></li>`)
    groups.insertAdjacentHTML('beforeend', `<section><h2>${group}</h2><ul>${rows.join('')}</ul></section>`)
  }
  let history, displayed, pending = false
  function refresh() {
    const { unknown, headline, down } = summary(history)
    const version = history?.updated + headline
    if (displayed === version) return
    displayed = version
    document.title = 'Zevuki status · ' + headline
    const title = document.querySelector('h1')
    title.textContent = headline
    title.className = down || unknown ? 'bad' : ''
    document.querySelector('#checked').textContent = history ? 'Last checked ' + date(history.updated) : 'Waiting for a report…'
    for (const { id } of services) {
      const row = document.getElementById(id)
      const state = history?.services?.[id]
      const label = row.querySelector('b')
      label.className = unknown ? '' : state.up ? 'up' : 'down'
      label.textContent = unknown ? 'UNKNOWN' : !state.up ? 'Down since ' + date(state.downSince) :
        Number.isFinite(state.ms) ? `Working · ${state.ms} ms` : 'Working'
      row.querySelector('small').textContent = !unknown && state.expires && Date.parse(state.expires) - Date.now() < 14 * 86400000
        ? 'TLS certificate expires ' + date(state.expires) : ''
      if (history) drawHistory(row, state, history.updated)
    }
  }
  async function poll() {
    if (pending) return
    pending = true
    try {
      const res = await fetch('./history.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
      if (!res.ok) return
      const data = await res.json()
      if (Number.isFinite(Date.parse(data?.updated))) history = data
    } catch {
      // The independent timer below expires the last good sample even if fetch hangs.
    } finally {
      pending = false
      refresh()
    }
  }
  poll()
  setInterval(poll, 10000)
  setInterval(refresh, 1000)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { refresh(); poll() }
  })
}

if (typeof document !== 'undefined') start()
