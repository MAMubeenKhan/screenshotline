---
title: Upgrading Puppeteer and Express in the same week
description: How to upgrade Puppeteer and Express majors safely. Two major versions in the dependency you cannot avoid. What actually broke, the advisory that forced a packaging change, and why a dependency major goes through a container build before it goes anywhere near the benchmark.
date: 2027-03-09T13:00:00Z
---

[Screenshotline](https://screenshotline.com/?ref=blog) has few dependencies on
purpose, which means the ones it has are load-bearing. In one week before
launch I moved Puppeteer from 23 to 25 and Express from 4 to 5, plus a `qs`
bump.

`npm audit` went from 4 high and 2 moderate to **0 vulnerabilities**. Here is
what the upgrade actually involved, because the surprises were not in the
application code.

## Puppeteer 23 to 25: no code changes, one packaging change

The code needed nothing. The pool already preferred `createBrowserContext` over
the older name, so the rename landed without a diff.

The image did need a change, and it failed loudly:

```dockerfile
unzip \
```

Puppeteer 23 unpacked its Chromium download in-process with `extract-zip`.
Puppeteer 25 dropped that dependency, which is how a symlink path-traversal
advisory was fixed, and now shells out to the system `unzip`. Without it the
image does not build.

That is the good kind of failure. A red build step takes ten minutes to
diagnose.

The bad kind was adjacent. The image used to call `trimCache()` before
installing Chromium, to clear stale builds. Under Puppeteer 25 that removes the
executable but leaves the version folder behind, and the installer then refuses
to touch what it reads as an unfinished install. The image stopped building at
all.

A fresh image has no stale builds to trim, so that call was only ever
load-bearing for damage. Deleting it was the fix.

## Express 4 to 5: the parts that matter for an API

Express 5 changes error handling for async handlers, tightens some routing
syntax, and moves a few middleware behaviours. For a service with a handful of
routes and no router gymnastics, the migration was small.

What I checked rather than assumed:

**The raw body for webhook signature verification.** The signature covers the
exact bytes received, so any change in how the body is parsed breaks payment
webhooks silently. There is a test that fails if the raw body stops being raw.

**Error shape.** The API returns JSON errors with a stable `code` field, and
customers match on those codes. An upgrade that changes an error body is a
breaking change for them even though no version of yours changed.

**Status codes on malformed input.** Easy to regress into a 500 where a 400
belongs.

## The rule that made it safe

A dependency major goes through a container build before it goes anywhere near
the benchmark.

The reason is specific to this machine. Development happens on Windows; the
production image is Debian. A browser automation dependency touches the
filesystem, the process tree and the executable layout, and those are exactly
the things that differ. Testing the upgrade locally and shipping it would have
hidden the `unzip` problem until deploy day.

So the order is: build the image, boot the container, run the smoke suite
against it, then run the 202-page benchmark, then look at the images. Four
gates, the last one with eyes, because
[a renderer's regressions are visual](https://screenshotline.com/blog/benchmark-that-opens-the-image).

## Why upgrade at all

The honest answer is the audit count. 4 high and 2 moderate advisories in a
service that executes untrusted pages is not a number to carry into a launch.

The dishonest answer, which I avoided, is that newer is better. Puppeteer 25
brought nothing I needed. It brought a fixed advisory and a packaging change,
and that was enough.

For dependencies this close to the core, the question is not "is there a new
version". It is "does this version fix something that matters to me, and can I
prove the upgrade did not change the output". The benchmark answers the second
half, which is the only reason the first half is safe to act on.

## What to copy

1. **Upgrade for a reason you can name.** An advisory is a reason. A version
   number is not.
2. **Build the container first** when the dependency touches the filesystem or
   spawns processes.
3. **Protect the raw request body** through any web framework upgrade if you
   verify signatures.
4. **Treat your error shape as public API.**
5. **Delete the cleanup code that only helps when something is already
   broken.** It is where upgrades go to die.
6. **Finish with your eyes on the output.** Zero advisories and a green suite
   still do not tell you the pictures are right.

The image and its comments are in the
[Dockerfile](https://github.com/MAMubeenKhan/screenshotline/blob/main/Dockerfile),
explained line by line in
[its own post](https://screenshotline.com/blog/a-dockerfile-for-headless-chrome).
