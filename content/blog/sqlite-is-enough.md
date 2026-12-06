---
title: SQLite is enough for a paid API, with one condition
description: Running accounts, API keys and usage counters on node:sqlite with no dependencies and no database server. What it costs, what it rules out, and the one mistake that deletes every customer silently.
date: 2027-01-05T13:00:00Z
---

[Screenshotline](https://screenshotline.com/?ref=blog) has paying customers,
API keys, usage counters and a billing integration. Its entire datastore is one
SQLite file, read and written by Node's own `node:sqlite` module, with no
database server and no dependency.

That is a defensible choice for a service of this shape, and an indefensible
one for some others. Here is the line between them.

## Why the built-in module

```js
import { DatabaseSync } from 'node:sqlite';
```

Node 22 ships SQLite in core. It works unflagged with an experimental warning,
which means zero dependencies for the most security-sensitive part of the
system: the thing holding account records and API key hashes.

Every dependency in that path is a supply-chain question you get to answer
forever. The one I did not add is the one I never have to audit.

Synchronous is fine here, and that surprises people. The queries are
single-row lookups by primary key on a database measured in megabytes. The
expensive thing in this process is a headless Chrome render taking seconds. A
microsecond of synchronous SQLite inside that is not the bottleneck, and the
code is simpler for it.

## What actually lives in it

Accounts, API key hashes, usage rows per period, webhook delivery ids for
idempotency, and per-request analytics events. Keys are stored as SHA-256
hashes, never plaintext, with a test that asserts the plaintext never appears
in the row.

What does **not** live in it: rendered images. Those go to a cache directory
that can be thrown away and refilled. Separating regenerable data from
irreplaceable data is what makes the backup story simple.

## The one mistake that deletes every customer

This is the condition in the title.

```yaml
volumes:
  - cache:/app/.cache     # regenerable
  - data:/app/.data       # accounts, keys, usage - irreplaceable
```

Miss the second volume and the database lives inside the container. The app
starts, creates an empty database, serves traffic, and looks completely
healthy. Then your next deploy replaces the container and every account is
gone, with no error anywhere.

Both the Dockerfile and the compose file carry a comment saying so, because the
failure is silent and the recovery is a backup you may not have taken.

Backups take the whole set: the database file plus its `-wal` and `-shm`
companions. Copying only the `.db` during active writes gets you a file missing
the most recent transactions. Every deploy here takes one first, off the box,
because a snapshot stored on the machine it protects is not a backup.

## What this rules out

Being honest about the limits is the point of the post.

**One writer.** Everything runs in one process on one box. Scale to a second
app server and this design ends. That is a real ceiling, and it arrives the day
you need two machines, not before.

**No network access to the data.** No psql, no dashboard, no BI tool pointed at
production. Reports run as a script on the box.

**Migrations are yours.** No framework, no migration tool. The schema is a
`CREATE TABLE IF NOT EXISTS` block and changes are hand-written.

**Experimental API.** `node:sqlite` is marked experimental, so the interface
could shift in a future Node major. It is a small surface and pinned by the
container's Node version, but it is a real risk rather than a theoretical one.

## When I would not use it

If you need more than one application server, if several services write the
same data, if you need point-in-time recovery, or if your dataset outgrows what
fits comfortably in memory on a small box, you want Postgres. None of those are
true here yet, and adopting Postgres before they are true means operating a
database server for no benefit.

The useful question is not "is SQLite production-ready". It is "does this
service have one writer". Mine does.

## What to copy

1. **Use the platform's SQLite** if your runtime has one, and spend the
   dependency budget elsewhere.
2. **Separate regenerable from irreplaceable data** at the storage layer, and
   back up only the second.
3. **Mount the volume and comment why**, because a missing volume fails
   silently and looks healthy.
4. **Back up db, wal and shm together**, before every deploy.
5. **Write down what the choice rules out**, so the day you need Postgres you
   recognise it instead of arguing about it.

The store is in
[`src/store.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/store.js),
and the compose file with both volumes is in the
[repo root](https://github.com/MAMubeenKhan/screenshotline). Self-hosting
instructions are in
[the Docker post](https://screenshotline.com/blog/self-hosted-screenshot-api).
