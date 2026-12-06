---
title: Caching screenshots without leaking between customers
description: The cache key decides your hit rate and your blast radius. Why access keys and signatures are excluded from it, why cache hits are free, and the parameters that must never be part of the key.
date: 2026-12-15T13:00:00Z
---

Rendering is the only expensive step in a screenshot API. Everything else is
parsing a query string and writing bytes to a socket. So the cache is not a
performance detail, it is the margin.

It is also the easiest place to build a cross-tenant bug. Here is how
[Screenshotline](https://screenshotline.com/?ref=blog) keys its cache and what
each decision buys.

## The key is the whole design

```js
export function cacheKey(rawParams) {
  const canonical = Object.keys(rawParams)
    .filter((k) => !NON_CACHEABLE_PARAMS.has(k))
    .sort()
    .map((k) => `${k}=${String(rawParams[k])}`)
    .join('&');
  return crypto.createHash('sha256').update(canonical).digest('hex');
}
```

Sorting matters because `?url=X&format=png` and `?format=png&url=X` are the
same request. Without the sort you get two entries, two renders and half the
hit rate, for a difference nobody intended.

The excluded set is where the thinking is:

```js
export const NON_CACHEABLE_PARAMS = new Set(['access_key', 'signature', 'cache', 'cache_ttl']);
```

**`access_key` and `signature` are excluded on purpose.** Two customers asking
for the same public page with the same options should share a hit. If the
credential were part of the key, every customer would render everything from
cold, and your hit rate would collapse quietly while your bill did not.

More importantly, including a credential makes cache behaviour depend on who
asked, which is the shape every cross-tenant cache bug has. Keep identity out
of the key, and the cache cannot serve one customer's result to another by
accident, because there is no "one customer's result". There is a render of a
public URL with a set of options.

**`cache` and `cache_ttl` are excluded** because they describe how to use the
cache rather than what to render. A request with `cache_ttl=60` and one with
`cache_ttl=3600` want the same picture.

## What is in the key is what changes the picture

Everything else is in: the URL, format, viewport, device scale factor, quality,
selector, full-page flag, colour scheme, blocking flags, injected CSS and JS,
cookies and headers.

That last group is the one to think about if you are building something
similar. Custom `cookies` and `headers` can produce a logged-in view of a page.
They are part of the key, so a session-specific render never collides with the
anonymous one. The moment a parameter can change what the page shows, it has to
be in the key or you are serving the wrong picture to someone.

## A hit is free, and that is a pricing decision

Cache hits are never billed. The response says so in `X-Billed: false` and
`X-Cache` tells you it was a hit.

That is unusual enough to be worth stating plainly. The compute cost of a hit
is approximately nothing, and charging for it would mean charging for a
rounding error while making the cache feel like a trick. It also aligns the
incentives: using the cache well is good for both sides, so the pricing should
not fight it.

Errors and timeouts are not billed either. Blank-flagged captures are unbilled
up to a cap, which has
[its own post](https://screenshotline.com/blog/the-screenshot-that-is-not-blank).

## Two levels, same shape

In production the first level is the CDN edge and this is the origin-side store
behind it. Swapping the filesystem calls for S3 or R2 changes nothing about the
key, which is the point of keeping the key logic in one pure function.

Files are stored under a two-level directory fan-out by the first four
characters of the hash, which keeps directory sizes sane on a filesystem
without anyone thinking about it again.

## What to copy

1. **Sort the parameters before hashing.** Order is not meaning.
2. **Keep credentials out of the key.** Identity in a cache key is how
   cross-tenant bugs start, and it destroys the hit rate on the way.
3. **Exclude parameters that describe the cache itself.**
4. **Include everything that can change the output**, including headers and
   cookies that produce a different view.
5. **Decide what a hit costs the customer**, explicitly. Free is a defensible
   answer and worth saying out loud.
6. **Keep the key function pure**, so the storage layer can change without
   touching correctness.

The cache is in
[`src/cache.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/cache.js).
On the hosted API caching is opt-in per request with `cache=true` and a TTL you
choose, and hits never count against the 500 free renders a month.
