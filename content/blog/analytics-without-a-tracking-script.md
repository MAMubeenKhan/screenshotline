---
title: Product analytics without a tracking script
description: Product analytics without tracking scripts: no pixel, no cookie, no third party. What a daily-salted visitor hash can and cannot tell you, why only the target domain is logged, and the trade you make when the answers live on your own server.
date: 2027-03-02T13:00:00Z
---

[Screenshotline](https://screenshotline.com/?ref=blog) has no analytics script,
no pixel and no cookie banner, which is easy to say and slightly harder to live
with when you want to know whether anyone is using the product.

Here is what replaced it, and what it cannot answer.

## Why not a script

Three reasons, in the order they mattered.

The audience is developers and self-hosters, and a page that lectures you about
privacy while loading four third-party scripts is the thing they mock.

A tracking script sends your visitors' data to someone else's server. I would
have to disclose it, and the disclosure is worse than the data is useful.

And a renderer is a privacy-sensitive product by nature: customers screenshot
pages that may be private to them. Being careless with analytics on the
marketing site while promising care in the API is a contradiction a customer
will find.

## Server-side events, with the identifiers removed

Every request already passes through the application, so events are recorded
there. Four fields matter: when, which endpoint, the outcome, and how long the
render took.

Two deliberate omissions.

**Only the target's domain, never the URL.** A customer screenshotting
`https://internal.example.com/invoices/8891` has told me something they may
consider confidential. The log keeps `example.com`. That is enough to answer
"which domains do people render" and not enough to leak a path.

**No IP for anonymous visitors.** The public demo records a salted hash
instead:

```js
store.visitorHash(ip, day)
```

The salt is random, created once and kept in the database. The day is part of
the input, so the same person on Tuesday and Wednesday produces two unrelated
hashes.

The tests pin the properties rather than the implementation: same visitor and
same day gives the same hash, a new day must not link to the last, different
visitors differ, and the hash must not contain the IP.

Everything is pruned at 90 days, and the terms page says exactly this. Keeping
the code and the policy in step is the part that rots if you let it.

## What this can answer

The weekly report tells me demo renders and how many distinct people made them,
signups and where they came from via `?ref=` tags, renders by endpoint,
failures by error code, render-time p50 and p90, which target domains are
popular, and which accounts are active.

That is enough to run the business: activation, whether anything is broken, and
which channel produced signups.

## What it cannot answer, honestly

**Anything across days for an anonymous visitor.** Did the person who tried the
demo on Monday come back Thursday? Unknowable, by design.

**A funnel through the marketing pages.** I know which pages were requested
from the web server log. I do not know that one visitor read the pricing page,
then the docs, then left.

**Scroll depth, clicks, rage clicks, session replay.** None of it exists.

**Clean visitor counts.** The web server log is full of scanners. Before launch
it showed 90 to 136 "visitors" a day with browser user agents, nearly all of
them probing `/wp-login.php` and friends. Any number you quote from raw logs is
wrong unless you filter, and the filter is a guess.

## The accident worth repeating

Analytics got built because per-user activity was invisible: monthly counters
only, no event history. Launch-week attribution cannot be backfilled. If you
intend to know where your first customers came from, the recording has to exist
before the traffic does.

One implementation trap, since it cost me an outage in testing: a `throw`
inside a `res.on('finish')` listener is an uncaught exception, and the process
exits on those. Anything you do after the response has been sent needs its own
try/catch, or your analytics takes down the service it was measuring.

## What to copy

1. **Record server-side** if every request already passes through your code.
2. **Store the domain, not the URL**, when the URL is the customer's business.
3. **Salt visitor hashes per day**, and test the properties rather than the
   hash.
4. **Prune on a schedule, and say the number publicly.**
5. **Decide in advance which questions you are giving up**, so you do not
   discover it during a launch.
6. **Wrap anything running after the response**, because an exception there
   kills the process.

The analytics and the report are in
[`src/store.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/store.js)
and `tools/`, and the data policy is on the
[terms page](https://screenshotline.com/terms?ref=blog).
