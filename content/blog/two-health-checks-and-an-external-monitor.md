---
title: Your health check is lying to you
description: A health endpoint that returns 200 while the product is broken is worse than none. Two endpoints that answer different questions, how to fence the expensive one, and why the monitor has to live somewhere else.
date: 2027-01-26T13:00:00Z
---

The standard health check asks whether the process is answering. For a
screenshot API, the process answers happily while headless Chrome is wedged,
out of memory, or missing its executable after a bad build. Your monitor is
green, your status page says operational, and every customer request is
failing.

[Screenshotline](https://screenshotline.com/?ref=blog) has two endpoints
because there are two different questions.

## `/healthz`: is the process alive

```js
app.get('/healthz', (req, res) => {
  res.json({ ok: true, pool: pool.snapshot(), uptime: Math.round(process.uptime()) });
});
```

Cheap, instant, and suitable for the container's own `HEALTHCHECK` and for a
load balancer. It tells Docker whether to restart the container.

It is not suitable for telling you whether the product works, and the pool
snapshot in the response is a hint rather than an answer.

## `/healthz/render`: does the product work

```js
app.get('/healthz/render', async (req, res) => {
  const fresh = lastDeepCheck && Date.now() - lastDeepCheck.at < 60_000;
  if (!fresh) {
    deepCheckInFlight ||= (async () => {
      const options = parseOptions({ url: 'https://example.com', timeout: '20000' });
      options.lowPriority = true;
      const result = await render(pool, options);
      lastDeepCheck = { ok: result.buffer.length > 1000 && !result.blankSuspected, ... };
    })();
    await deepCheckInFlight;
  }
  res.status(ok ? 200 : 503).json({ ok, render_ms: ms, checked_seconds_ago: ... });
});
```

This renders a real page and returns 503 when it cannot. It catches the
failures the cheap check cannot: Chrome crashing on launch, fonts missing after
an image change, the browser pool deadlocked, memory exhaustion that makes
every render time out.

Note the success condition. Not "did it return bytes", but bytes **and** not
flagged blank. A renderer that produces white images is broken even though
every byte arrived.

## Fencing the expensive check

An endpoint that performs real work on request is a free renderer and a load
lever if you leave it open. Four fences:

**At most one real render a minute.** Everyone else gets the cached last
result, with `checked_seconds_ago` so a monitor can tell how stale it is.

**One in-flight check, shared.** The promise is stored, so ten simultaneous
requests during an incident produce one render, not ten. Incidents are exactly
when monitors retry hardest.

**Low priority in the queue.** Paid traffic goes first. A health check must
never delay a customer.

**Never metered, and not counted as demo traffic.** It is my own request
against my own service.

The URL is fixed, `example.com`, with a 20-second timeout inside a budget that
leaves room to answer. A health check that can hang is an outage of its own.

## The monitor has to live somewhere else

This is the part people skip. A status page served from the same box dies with
the box, and the last thing it says is that everything is fine.

So monitoring runs on GitHub Actions through Upptime, with the page on GitHub
Pages at a subdomain, and four checks: the website, `/healthz/render`, the API
(expecting 401, which proves it answers without spending a render), and the
MCP endpoint (expecting 405 on GET).

Expecting a 401 deserves a mention. Checking an authenticated endpoint by
sending credentials means storing credentials in your monitor. Checking that it
*refuses* correctly proves the process is routing and authenticating, costs no
render, and needs no secret.

Two traps from setting it up. DNS can serve inconsistent data across a
provider's own nodes for half an hour, so check from a public resolver rather
than a direct nameserver query. And the token the workflow uses expires, after
which the page silently freezes on its last state, showing green forever. A
monitor that cannot fail is not a monitor.

## What to copy

1. **Two endpoints, two questions.** Liveness for the orchestrator, a real
   transaction for you.
2. **Make the deep check do the thing the product does**, and define success as
   the output being correct rather than present.
3. **Fence it**: rate-limited, shared in-flight, low priority, unmetered.
4. **Return the staleness** so the caller knows what it is reading.
5. **Run the monitor off the box**, on infrastructure that fails separately.
6. **Check the expiry dates of whatever your monitor authenticates with**,
   because the failure mode is a page stuck on green.

The endpoints are in
[`src/index.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/index.js),
and the live status page is at
[status.screenshotline.com](https://status.screenshotline.com).
