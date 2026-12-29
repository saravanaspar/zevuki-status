# Zevuki status

[Live status](https://zevuki-status.pages.dev/) covers Zevuki online stores and Zevuki Connect.
The old GitHub Pages address redirects here. GitHub runs tests for relevant pull requests and
manual requests only. No checks, data commits or deployments run on a timer in GitHub.

## Monitoring

The Pi runs Node 22 as a user service. Every 30 seconds it checks the nine entries in
`services.js` concurrently. Each gets three attempts, six seconds per attempt. Checks verify
expected HTTP codes, MCP resource identity, TLS and the mail greetings. They never sign in or
send mail. Local SQLite keeps 30 days of samples and the latest 90 days of UTC daily counts.
Downtime and recovery go to the journal. The page warns when a certificate has less than
14 days left. There are no email or chat notifications.

The Pi signs a report with its local Ed25519 key and sends it over HTTPS. It has no inbound
listener, repository access requirement, build or deployment job. The Pages Function checks
the signature, timestamp and prior report before replacing one object in a private R2
bucket. The public response includes only timing, expiry, daily counts and outage data.
The browser polls every 10 seconds, displays a 30-day history and switches to UNKNOWN
after 90 seconds without fresh data. A monitor network problem can affect all nine checks.

On the Pi as the monitoring user:

```sh
systemctl --user status zevuki-status
journalctl _SYSTEMD_USER_UNIT=zevuki-status.service -n 20
```

The unit is in `~/.config/systemd/user/`. The working folder is
`~/.local/share/zevuki-status/` and contains `check.js`, `services.js`, `monitor.js`,
`package.json`, `monitor.sqlite` and the initial `seed.json`. On first start use the latest
public report as the seed or use `{"services":{}}` for a new installation. Existing SQLite
state takes precedence. Only restart this user unit when changing the checker.
From another host, `sh heartbeat.sh` verifies live freshness and service health without writing.

## Publishing page changes from a workstation

```sh
npm test
sh build.sh
npx wrangler pages deploy site --project-name zevuki-status --branch main
```

Run from the repository root so Pages includes `functions/history.json.js`. The Pages
production project uses the R2 binding `HISTORY` for `zevuki-status-history` and the
`PI_PUBLIC_KEY` text binding for the base64 SPKI public key. The only private key lives
on the Pi in `~/.config/zevuki-status/publisher.pem` (mode 0600). For a replacement, generate
a fresh Ed25519 key there and update only the public binding before publishing again.
Keep secrets and databases outside the Pages output. No npm dependencies are needed.
