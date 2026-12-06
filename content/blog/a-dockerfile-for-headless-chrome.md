---
title: A Dockerfile for headless Chrome, line by line
description: Every line in Screenshotline's image exists because something broke without it. tini as PID 1, the font set that stops a third of the web rendering as boxes, the unzip dependency Puppeteer 25 introduced, and the cache call that broke the build.
date: 2027-01-12T13:00:00Z
---

Containerising Puppeteer looks like a solved problem until you run it against
the real web for a week. This is
[Screenshotline](https://screenshotline.com/?ref=blog)'s production image,
explained by what goes wrong when each line is missing.

## tini as PID 1

```dockerfile
ENTRYPOINT ["/usr/bin/tini", "--"]
```

When Chrome crashes mid-render, its child processes are orphaned. Inside a
container, whatever is PID 1 reaps orphans, and if PID 1 is your Node process,
nothing does. They sit as `<defunct>` entries forever while your pool believes
those slots are free.

The symptom is not a crash. Throughput slowly collapses and memory climbs with
no obvious cause, which reads like a capacity problem and sends you shopping
for a bigger box.

`docker run --init` and `init: true` in Compose do the same thing. Bake it in
anyway, so the fix survives someone running the image a different way.

## The fonts, which are not optional

```dockerfile
fonts-liberation \
fonts-noto-color-emoji \
fonts-noto-cjk \
```

Without these, a container renders a third of the web as boxes. My benchmark
covers 13 languages in 10 scripts, which is how this surfaced immediately
rather than in a support ticket from a customer in Tokyo.

Liberation covers the metric-compatible substitutes for the usual Western
faces. Noto CJK covers Chinese, Japanese and Korean. The emoji font matters
more than it sounds, because emoji appear in headlines, navigation and product
names across the entire consumer web, and missing them is the most recognisable
"this screenshot was taken by a robot" artefact.

A missing glyph looks exactly like a rendering bug and is a packaging bug.

## unzip, which Puppeteer 25 made mandatory

```dockerfile
unzip \
```

Puppeteer 23 unpacked its Chromium download in-process with `extract-zip`.
Puppeteer 25 dropped that dependency, which is how a symlink path-traversal
advisory got fixed, and now shells out to the system `unzip`.

Without it the image does not build at all. That is the good case. A build
failure is the kind of error you fix in ten minutes, unlike the silent ones in
this post.

## Downloading Chromium in a step whose failure is legible

```dockerfile
ENV PUPPETEER_CACHE_DIR=/app/.puppeteer \
    PUPPETEER_SKIP_DOWNLOAD=1

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
RUN npx puppeteer browsers install chrome
```

`npm ci` would otherwise fetch Chromium inside a postinstall hook, where a
failure is buried in installer output. Skipping it there and fetching it
explicitly means a download failure is its own red build step.

This step used to call `trimCache()` first, to clear stale builds. Under
Puppeteer 25 that removes the executable but leaves the version folder behind,
and the installer then refuses to touch what it reads as an unfinished install.
The image stopped building entirely. A fresh image has no stale builds to trim,
so that call was only ever load-bearing for damage.

## Copy directories explicitly, and notice what you forgot

```dockerfile
COPY src ./src
COPY mcp ./mcp
COPY content ./content
COPY tools ./tools
COPY test ./test
```

Every directory the app reads needs its own line. I added a blog that reads
Markdown from `content/`, deployed, and served an empty blog in production
because the Dockerfile had no `COPY content` line. The app was fine. The
container had no posts in it.

`bench/` is deliberately **not** copied. A 202-page benchmark corpus does not
belong in a production image. `test/` is copied on purpose, so a self-hoster
can run the smoke suite inside their own container.

## Chrome must not run as root

```dockerfile
RUN groupadd -r screenshotline && useradd -r -g screenshotline -G audio,video screenshotline \
    && mkdir -p /app/.cache /app/.data /home/screenshotline \
    && chown -R screenshotline:screenshotline /app /home/screenshotline
USER screenshotline
```

This process executes untrusted pages by design. Root inside a container is not
a sandbox boundary you want to rely on. Creating the writable directories and
the home directory before dropping privileges saves a class of confusing
permission errors at first boot.

## A health check that proves the process answers

```dockerfile
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
```

The 40-second start period matters, because the pool launches browsers at boot
and a container marked unhealthy during startup gets restarted into the same
slow start forever.

Note what this check proves and does not. It proves the process answers. It
stays green while Chrome is broken, which is why there is a second endpoint
that renders a real page, and why the external monitor points at that one
instead.

## And the one setting that is not in the Dockerfile

```yaml
shm_size: "1gb"
```

Chrome uses `/dev/shm` for shared memory and Docker's default is 64 MB, which
is not enough for image-heavy pages. The code also passes
`--disable-dev-shm-usage`. Either alone is sufficient; both is fine.

The whole image is in the
[repo](https://github.com/MAMubeenKhan/screenshotline/blob/main/Dockerfile),
every line with the comment explaining what it fixes, and the
[self-hosting post](https://screenshotline.com/blog/self-hosted-screenshot-api)
covers the compose file around it.
