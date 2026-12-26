import { stale } from './freshness.js'
import { services } from './services.js'

const DAYS = 30
const date = (iso) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' IST'

export function render(history) {
  const down = services.filter((s) => history.services[s.id]?.up === false)
  const today = new Date(history.updated)
  const days = Array.from({ length: DAYS }, (_, i) => new Date(today - (DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10))
  const row = (service) => {
    const state = history.services[service.id]
    if (!state) return ''
    const seen = days.filter((d) => state.days[d])
    const [ok, all] = seen.reduce(([a, b], d) => [a + state.days[d][0], b + state.days[d][1]], [0, 0])
    const bars = days.map((d) => {
      const [up, total] = state.days[d] ?? []
      const kind = !total ? 'none' : up === total ? 'ok' : up / total > 0.95 ? 'some' : 'bad'
      return `<i class="${kind}" title="${d}: ${total ? `${up} of ${total} checks passed` : 'no checks'}"></i>`
    }).join('')
    const share = Math.floor((ok / all) * 10_000) / 100
    return `<li><div class="top"><h3>${service.name}</h3><b class="${state.up ? 'up' : 'down'}">${state.up ? 'Working' : `Down since ${date(state.downSince)}`}</b></div>
<div class="bars" role="img" aria-label="${share}% of checks passed over ${seen.length} ${seen.length === 1 ? 'day' : 'days'}">${bars}</div>
<p>${share}% of ${all} ${all === 1 ? "check" : "checks"} passed over ${seen.length} ${seen.length === 1 ? 'day' : 'days'}</p></li>`
  }
  const groups = [...new Set(services.map((s) => s.group))].map((group) => `<section><h2>${group}</h2><ul>${services.filter((s) => s.group === group).map(row).join('\n')}</ul></section>`).join('\n')
  const headline = down.length ? `${down.length === 1 ? 'One service is' : `${down.length} services are`} down` : 'All services are working'
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="300">
<title>Zevuki status: ${headline.toLowerCase()}</title>
<meta name="description" content="Automatic checks of Zevuki online stores and Zevuki Connect: websites, API, webmail and mail servers.">
<link rel="canonical" href="https://saravanaspar.github.io/zevuki-status/">
<style>
:root{color-scheme:light dark;--bg:#fff;--ink:#15171d;--soft:#5c6270;--line:#e4e6eb;--ok:#1f9d61;--some:#c98a12;--bad:#d1383d;--none:#e4e6eb}
@media (prefers-color-scheme:dark){:root{--bg:#12151c;--ink:#f1f2f6;--soft:#a4aab8;--line:#2a2f3a;--ok:#35c17f;--some:#e2a93b;--bad:#f0686c;--none:#2a2f3a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:720px;margin:0 auto;padding:56px 20px 72px}h1{margin:0;font-size:32px;letter-spacing:-.02em;line-height:1.15}h1.bad{color:var(--bad)}
h2{margin:48px 0 0;font-size:18px}h3{margin:0;font-size:16px;font-weight:500}p{margin:8px 0 0;color:var(--soft)}ul{list-style:none;margin:8px 0 0;padding:0}
li{padding:20px 0;border-bottom:1px solid var(--line)}li p{font-size:14px}.top{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
b{font-weight:600;font-size:15px}.up{color:var(--ok)}.down{color:var(--bad)}
.bars{display:flex;gap:3px;margin-top:12px}.bars i{flex:1;height:28px;border-radius:2px;background:var(--none)}.bars .ok{background:var(--ok)}.bars .some{background:var(--some)}.bars .bad{background:var(--bad)}
a{color:inherit}footer{margin-top:40px;font-size:14px;color:var(--soft)}
</style>
</head>
<body><main>
<h1${down.length ? ' class="bad"' : ''}>${headline}</h1>
<p>Last checked ${date(history.updated)}</p>
${groups}
<footer><p>Checks are scheduled every 15 minutes. Delays and missed checks are possible. Percentages describe samples, not continuous uptime. This page doesn't run on Zevuki's own server. Having trouble? Write to <a href="mailto:support@connect.zevuki.com">support@connect.zevuki.com</a>.</p>
<p><a href="https://zevuki.com">Zevuki online stores</a> · <a href="https://connect.zevuki.com">Zevuki Connect</a> · <a href="https://github.com/saravanaspar/zevuki-status">How this works</a></p></footer>
<script>
const stale = ${stale.toString()}
function refreshStatus() {
  if (!stale(${JSON.stringify(history.updated)})) return
  document.title = 'Zevuki status unknown'
  const title = document.querySelector('h1')
  title.textContent = 'Status unknown · checks delayed'
  title.className = 'bad'
  document.querySelectorAll('.top b').forEach(label => {
    label.textContent = 'Unknown'
    label.className = ''
  })
}
refreshStatus()
setInterval(refreshStatus, 30000)
</script>
</main></body>
</html>
`
}
