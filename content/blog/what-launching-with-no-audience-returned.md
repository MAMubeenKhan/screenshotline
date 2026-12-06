---
title: What launching with no audience actually returned
description: Show HN blocked, a Reddit site-wide ban, 9 upvotes on Product Hunt. The measured results of launching a developer tool to nobody, which channel worked, and what I would do differently with the same starting position.
date: 2027-03-23T13:00:00Z
---

I launched [Screenshotline](https://screenshotline.com/?ref=blog) in September
2026 with no audience: no newsletter, no following, a GitHub account nobody
watched, and accounts on the sites I planned to post to that were days old.

The numbers below are from the launch period, 14 September to 20 October 2026.
They are not impressive, which is the reason to publish them.

## Hacker News: blocked before it started

The plan opened with a Show HN. The post never went up. Hacker News was
temporarily restricting Show HN submissions from new accounts during an influx,
and my account was new.

The tempting workaround, posting it as a plain link or asking someone with
history to submit it, is evasion, and getting caught attaches the penalty to
the domain rather than the account. So nothing was posted.

What that cost: the single channel best matched to the product. What it taught:
account history is infrastructure. If you intend to launch on a community
site, your account should be months old and have comments on it before you need
anything from it.

## Reddit: a site-wide ban the same day

Two posts, both inside the rules. r/selfhosted requires projects younger than
three months to go in a weekly megathread, so the project went there in their
template, with AI involvement disclosed. r/devops confines self-promotion to a
weekly thread, so that went there with the disclosure at the top.

Hours later the account was banned site-wide. Not a subreddit removal, and not
for content: a brand-new account posting its own project links in two
subreddits within two days, with fast comments in between, is a pattern
Reddit's anti-spam systems act on.

One comment got 3 views and one upvote before it disappeared.

What that taught: the same rule as Hacker News, with less patience. Reddit
accounts need weeks of ordinary comments before they post anything of their
own, and spreading your project across several subreddits in one week is the
exact signal that gets you removed.

## Product Hunt: 9 points, position 222

Launched on a Saturday, deliberately, because weekends are quieter and the
badge is easier. Everything was prepared: tagline, gallery images generated
with the product itself, maker comment posted immediately, shoutouts to the
tools I actually use.

Result: **9 points, position 222, zero comments**. The site's own logs recorded
**two** visits from the launch link.

My own launch notes had predicted this. They said Product Hunt converts worst
for developer tools and is worth a backlink and a badge. Both halves were
right, including the part where I spent a Saturday watching a page not move.

## Dev.to: the only channel that worked

Articles cross-posted from my own blog with a canonical link back. No ban, no
gatekeeping, modest and real traffic, and the search value stays on my domain.

The mechanism matters: Dev.to imports an RSS feed as drafts and can mark the
original as canonical, so publishing is three clicks and the canonical tag
points home.

It is not a growth engine. It is a steady trickle that costs nothing extra
because the article already exists.

## What actually moved

Across the launch period the site saw roughly 40 to 100 human visitors a day,
most of it background. Google indexed the domain within a week and sent the
first clicks: 6 impressions, 1 click, average position 5.2, almost certainly
people searching the product name.

Signups: none during the launch period. Paying customers: none.

The things that worked were slow and unglamorous. The repository went public
and is indexed. The MCP server was accepted into the official registry, which
other directories ingest automatically. Three comparison pages and a set of
docs pages exist and rank for nothing yet. The blog publishes weekly.

## What I would do differently

1. **Build the accounts first.** Three months of ordinary comments on Hacker
   News and Reddit before you need them. This is the single biggest mistake,
   and it is free to avoid if you start early.
2. **One community per week, not three.** The cross-posting pattern is what
   triggers both bans and fatigue.
3. **Treat launch day as a backlink exercise.** The listings and the links are
   permanent; the attention is not.
4. **Start the writing earlier.** An article published on launch day has no
   search history. The ones published six months before launch are the ones
   bringing people in now.
5. **Instrument before you launch.** Attribution cannot be backfilled, and
   `?ref=` tags on every link cost nothing.
6. **Expect the timeline in the plan, not the one in your head.** My own
   90-day plan said search revenue arrives in months 6 to 12 and that
   ScreenshotOne took 28 months on search alone. Launch week does not change
   that.

If you are about to do this with no audience: the product being good is not
the bottleneck, and neither is launch-day tactics. Distribution is a slow
compounding thing that starts before you have anything to distribute.

The whole thing is open source at
[github.com/MAMubeenKhan/screenshotline](https://github.com/MAMubeenKhan/screenshotline),
and the hosted version has 500 free renders a month if you want to try it.
