---
title: Open-sourcing the thing you sell, without publishing your notes
description: AGPL plus a CLA, two repositories, and a release script that refuses to push. How Screenshotline publishes the same renderer that serves the hosted API while keeping the business plan out of git history.
date: 2027-03-16T13:00:00Z
---

[Screenshotline](https://screenshotline.com/?ref=blog) is open source, and the
hosted API runs the same renderer with nothing held back. No crippled
community edition, no features behind a licence check.

That decision has a licence, a mechanism and a cost. All three are worth
writing down, because "we're open source" usually hides at least one of them.

## AGPL, and what it actually protects

The licence is AGPL-3.0, with a contributor licence agreement in the repo.

AGPL is what makes it safe to publish the *whole* renderer instead of an
open-core version with the interesting parts removed. Someone can take the
code, run it, change it and self-host it. If they offer a modified version to
others over a network, they publish their changes.

Calling the hosted API from your application does **not** make your application
AGPL. That is the question people actually have, and it deserves a plain answer
on the pricing page rather than a link to a licence FAQ.

Does AGPL cost adoption? Probably, at the margin. Some companies ban it
outright. The trade is that it lets me publish everything, and "the same code,
nothing held back" is a stronger claim than any feature on the comparison
pages.

## Two repositories, because history is forever

The internal repository holds `handoff.txt`, `memory.md`, `90days.txt` and
`DEPLOY.md`: the business plan, the internal reasoning, the production server's
address, and three months of session notes.

Those cannot simply be deleted in a later commit. Git keeps history, and **39
of the first 58 commits touched one of them**. Filtering that history is a
rewrite with a long tail of mistakes.

So the public repository gets a squashed clean tree rather than a filtered
history. One script builds it:

```bash
bash tools/sync-public.sh          # dry run: show what would be published
bash tools/sync-public.sh --push   # squashed clean tree, force-pushed
```

It copies the tree from the current commit, drops the internal files, and then
scans for the things that must never ship: live payment tokens, webhook
secrets, provider API keys, the production server address, business strategy
and internal notes. If the scan finds anything, nothing is pushed.

The script is on its own exclusion list, because it names the things it looks
for and publishing it would trip its own scan.

## The time the scan refused

The mechanism justified itself within a fortnight.

I added a comment to `src/config.js` explaining a payment API version decision,
and the comment referenced `handoff.txt` by name. Harmless-looking, and it
meant the public repo would point at a file that does not exist there while
hinting at what it contains.

The scan refused to push. Nothing else would have caught it: the code was
correct, the tests passed, and nobody reads a config comment twice.

A release gate that can say no is worth more than a checklist that you follow
when you remember to.

## What it costs

**Every internal note is one careless paste from publication.** The gate helps;
discipline about where notes live helps more.

**Publishing the renderer publishes your mistakes.** The consent heuristic that
ate a news site's header, the IPv6 spelling that walked past a security check,
the billing flag that could be set from a query string: all public, all in the
history, all written up on this blog. That turns out to build more trust than
hiding them would, but it is not free.

**You get support requests for your own code.** CONTRIBUTING.md states the
boundary explicitly: free and self-hosted users get GitHub issues, best effort;
paying customers get email. Writing it down before the first issue arrives is
easier than inventing it under pressure.

**A keyword search finds you.** Proxy vendors and captcha solvers scan GitHub
for words like "proxy rotation", which appears in my docs on a do-not-build
list. That is a cold email, not a problem, and a plain no ends it.

## What to copy

1. **Pick the licence for what you want to publish**, not for what sounds
   friendly.
2. **Answer "does this infect my app" in plain words** where buyers will read
   it.
3. **Separate the repositories if your history has notes in it**, and publish a
   squashed tree.
4. **Make the release script scan, and refuse.** Gates beat checklists.
5. **Put the release tool on its own exclusion list.**
6. **Write the support boundary before the first issue**, and point to it
   politely.

The public repository is
[github.com/MAMubeenKhan/screenshotline](https://github.com/MAMubeenKhan/screenshotline),
and
[the self-hosting post](https://screenshotline.com/blog/self-hosted-screenshot-api)
covers running it yourself.
