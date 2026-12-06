---
title: Every wait gets a ceiling, or one page takes the whole pool
description: In Puppeteer, page.evaluate, page.screenshot and page.close can all hang forever with no timeout of their own. The timeout budget behind Screenshotline, why it kills rather than closes, and the page that proved concurrency was not the problem.
date: 2027-02-09T13:00:00Z
---

Puppeteer gives you a navigation timeout and almost nothing else. `page.
evaluate`, `page.screenshot`, `page.$`, `document.fonts.ready` and even
`page.close()` have no deadline of their own. If the page stops answering, so
do they, forever.

That is survivable when you take one screenshot. It takes down a service when
you take millions.

## The page that proved it

vercel.com reaches `readyState` complete at 3.6 seconds, then leaves four
JavaScript chunks in flight forever and stops answering anything.

I blamed concurrency for longer than I would like to admit. The symptom looked
like contention: throughput dropping, renders timing out in batches, memory
climbing. Then I ran the page alone, with nothing else happening, and watched
it hang exactly the same way.

A guess twice in a row is a signal to stop guessing and instrument it. One
stuck page was burning the entire render budget and taking a browser slot with
it.

## The helper that fixes most of it

```js
function atMost(promise, ms) {
  return Promise.race([
    promise.catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

function evaluateAtMost(page, script, ms, fallback = null) {
  return atMost(page.evaluate(script), ms).then((v) => (v === null ? fallback : v));
}
```

Two details matter more than the race itself.

**It never throws.** Anything you ask the page for is optional: a measurement,
a sweep, a check for media readiness. If it does not answer in time, you
proceed with what is already on screen rather than failing the whole request.

**Null means "stopped talking".** A page that misses one deadline has almost
always stopped answering for good, so after the first miss the renderer stops
asking. Every further timed-out call is dead time added to a request that is
already late.

## The budget, in priority order

There is one deadline for the whole render, and every wait spends from it:

- Navigation has its own timeout, shorter than the render ceiling.
- The settle budget is capped so it
  [leaves room for the capture](https://screenshotline.com/blog/waiting-for-a-page-that-never-settles):
  `startedAt + options.timeout - 6000`.
- Each in-page read gets a slice bounded by what remains, with a floor so a
  late read still has a chance to return.
- Media waits get a separate, shorter deadline inside the settle, because a
  hero video that will never buffer should not hold the frame.
- The capture itself has a ceiling.
- Acquiring a browser from the pool has one too, so a request waits a bounded
  time for a slot instead of queueing forever.

Defaults: 30-second render ceiling, 60-second maximum, 25-second navigation.
They are environment variables, so a self-hoster can change them, and the
relationship between them is what matters rather than the numbers.

## Kill, do not close

When the wall-clock ceiling fires, the browser process is killed rather than
politely closed.

`close()` waits for the page to acknowledge, and the page is the thing that
hung. Calling it is how a timeout handler becomes a second hang, and the
orphaned Chrome children are then left for whatever reaps them, which inside a
container had better be
[tini as PID 1](https://screenshotline.com/blog/a-dockerfile-for-headless-chrome).

Browsers are also recycled after a fixed number of renders and a maximum age,
because Chrome does not return memory across navigations. A kill is then just
an early recycle rather than an exceptional event.

## The error message matters

A page that wedges produces a specific message rather than a generic timeout:

> The page stopped responding before it could be captured. Its main thread is
> blocked, so the browser never produced a frame. Try settle=0.

Telling the caller which knob helps turns a support email into a retry. A
generic "timeout" tells them nothing, and they will either give up or ask you.

## What to copy

1. **Assume every call into a page can hang.** In Puppeteer, most of them can.
2. **Bound each one and let it resolve null**, so optional work stays optional.
3. **After the first miss, stop asking.** The page is gone.
4. **Spend one budget, in priority order**, and leave room for the step that
   produces the output.
5. **Kill rather than close on timeout**, and make sure something reaps the
   children.
6. **Name the remedy in the error.** The caller can act on `settle=0`; they
   cannot act on "timeout".

The timeout helpers and the render budget are in
[`src/render.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/render.js),
and the pool that enforces the ceiling is in `src/browser-pool.js`.
