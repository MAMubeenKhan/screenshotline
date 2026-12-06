---
title: Deploying to a VPS without CI, and the checks that replace it
description: No pipeline, no registry, no git on the server. A tar archive over SSH, a database backup before every deploy, and the silent restart failure that leaves the old process serving.
date: 2027-01-19T13:00:00Z
---

[Screenshotline](https://screenshotline.com/?ref=blog) deploys with four
commands over SSH. There is no CI pipeline, no container registry, and no git
checkout on the server. For a one-person service on one box, that is less
machinery to maintain than it sounds, and the parts that replace a pipeline are
worth describing.

## The deploy

```bash
# 1. Back up the database, off the box
ssh server 'docker run --rm -v deploy_data:/d:ro -v /home/deploy/backups:/b \
  alpine tar -czf /b/pre-$(date +%s).tgz -C /d .'

# 2. Build a tar of the exact commit
git archive --format=tar HEAD -o deploy.tar
scp deploy.tar server:/tmp/deploy.tar

# 3. Extract and rebuild
ssh server 'cd /home/deploy/screenshotline && sudo -u deploy tar -xf /tmp/deploy.tar
  cd deploy && docker compose -f docker-compose.prod.yml up -d --build'
```

`git archive` rather than `git pull` because the private repo holds internal
notes and the server has no credentials, and I would rather it never did.
Shipping the archive of an exact commit also means the server cannot drift to
some other ref.

The environment file is gitignored, so extracting the archive never overwrites
production secrets. That is load-bearing and worth checking in your own setup
before you discover it.

## The backup goes first, every time

Not sometimes, not for risky changes. The whole deploy takes under two minutes
and the backup takes seconds, so there is no version of this where skipping it
is worth the reasoning.

It captures the data volume whole, which includes the SQLite file and its `wal`
and `shm` companions. It lands outside the container, in a directory on the
host, and gets pulled off the box separately.

## What replaces CI

Four things, in order of how often they catch something.

**A test suite that runs locally in about a minute.** Billing, blocking,
options, blog and limits, plus a smoke suite that boots a real server and
renders real pages. If I will not wait a minute for it, no pipeline was going
to save me.

**A benchmark with expectations attached.** 202 real sites, each tagged `ok` or
`known-hard` in advance, with blank captures failing the run. That is the check
a pipeline cannot do for you anyway, because
[somebody has to open the images](https://screenshotline.com/blog/benchmark-that-opens-the-image).

**A health check after the deploy.** The script waits for `/healthz`, then
calls `/healthz/render`, which renders a real page and returns 503 if that
fails. Green there means Chrome survived the rebuild.

**An external status page.** On someone else's infrastructure, so it does not
die with the box.

## The failure that wasted an afternoon

Restarting the server can fail silently with `EADDRINUSE` and leave the **old
process serving**. Everything looks fine. The site answers. Your change is not
there, and you spend an hour debugging code that is not running.

So the local workflow kills first and confirms:

```bash
taskkill //IM node.exe //F
PORT=3000 node src/index.js
```

Then confirm that the thing you deployed is actually in the container:

```bash
docker compose exec -T app grep -c "some string from the change" /app/src/whatever.js
```

That one-line check has caught more deploy problems than anything else here.
Verifying that your change reached production is a different question from
whether the deploy command exited zero.

## What this costs

**30 to 45 seconds of downtime** per deploy while the container rebuilds and
restarts. One box, nothing to roll, and the status page shows the blip. That
is acceptable for this service and would not be for many others.

**No deploy history beyond git.** No pipeline logs, no artefacts, no rollback
button. Rollback is `git checkout <sha>` and run the same four commands, which
works because the archive is built from a commit.

**It does not scale past one machine.** The day there are two app servers, this
becomes a pipeline. Not before.

## What to copy

1. **Ship an archive of an exact commit**, not a pull, when the server should
   not have repo credentials.
2. **Back up before every deploy**, not before risky ones.
3. **Keep secrets in a gitignored file on the server**, so extraction cannot
   clobber them.
4. **Verify the change is in the running container**, not just that the command
   succeeded.
5. **Expect a silent restart failure** and kill before you start.
6. **Point a health check at something that actually works**, not at a process
   that answers.

The deploy steps and the production compose file are in the repo's `deploy/`
directory, and the
[self-hosting guide](https://screenshotline.com/blog/self-hosted-screenshot-api)
covers running the same image yourself.
