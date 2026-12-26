# Zevuki status

[The status page](https://saravanaspar.github.io/zevuki-status/) for [Zevuki online stores](https://zevuki.com) and [Zevuki Connect](https://connect.zevuki.com).

A scheduled GitHub Actions workflow is scheduled to run `check.js` four times an hour, though GitHub can delay or skip runs. It opens the websites, calls the APIs without a key, and connects to the mail servers. A service counts as down only after three failed tries. Results and the page go to the `gh-pages` branch, which GitHub Pages serves, so the page stays up when Zevuki's server doesn't.

After publishing the results, the workflow marks the run failed if a service is down. The checks use no accounts, keys or customer data. To change what is checked, edit `services.js`.

```bash
npm test
node check.js site
```

An independent host can run ./heartbeat.sh every five minutes with gh and jq. It requests a check after a 15-minute gap and exits nonzero after 45 minutes. Alert on a failed heartbeat. The page marks old samples unknown after 45 minutes.
