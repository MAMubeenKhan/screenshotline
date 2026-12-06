---
title: Login wall, captcha, or dead URL? Telling bot walls apart
description: Three different things hide behind a 200 when a site does not want robots, and only one is a successful capture. Why a text heuristic called a captcha real, and what an honest bot-wall header would report.
date: 2027-02-16T13:00:00Z
---

Point a renderer at the open web and you will meet sites that do not want
robots. What comes back is a valid page, a 200, and an image. Whether that
counts as success depends on which of three things you got.

[Screenshotline](https://screenshotline.com/?ref=blog) does not try to get past
any of them. It tries to tell you which one you hit.

## The three outcomes

**A login wall** is what any logged-out visitor sees. facebook.com,
instagram.com and quora.com show one to everybody. Capturing it is **correct**:
that is the page at that URL for an anonymous reader. If you wanted the content
behind it, you needed credentials, and the screenshot told you so accurately.

**A captcha** is a challenge shown only to suspected bots. walmart.com and
wsj.com do this. Capturing it is a **failure dressed as a pass**: a human would
have seen the product page. The image is real, the bytes are plentiful, and the
result is wrong.

**A dead URL** is your own mistake. An amazon ASIN in my suite went away and I
was quietly benchmarking a "product not found" page for weeks. The renderer did
everything right.

Same status code, same shape of response, three different meanings.

## Why no automated check sorted them for me

I tried text heuristics first. They fail in both directions.

A captcha page is full of navigation, footer links and legal text, so by
character count it looks like a real page. My heuristic scored wsj as "looks
real" on **zero extracted characters**, because the challenge sat in an iframe
while the chrome around it had plenty of words.

reuters.com is the same shape: a captcha wall whose visible text is inside an
iframe. `X-Text-Length` reads 0 and the picture shows a full page.

Meanwhile a legitimate sparse page, badssl.com, reads as nearly empty and is
exactly what the user asked for.

So the benchmark rule is to open the images. Pages tagged `known-hard` that
return something get looked at by eye, every run. Last time: 14 returned
something, 11 were the real page, 2 were captchas, 1 was that dead URL. That is
a result worth publishing. "14 of 20 passed" is not.

## The blank detector covers only one case

Some bot walls serve an empty document, and
[the blank detector](https://screenshotline.com/blog/the-screenshot-that-is-not-blank)
catches those: two signals, DOM emptiness and bytes-per-pixel, that have to
agree before a capture is flagged in `X-Blank-Suspected`.

A captcha is not blank. It has real text, real bytes and a real layout.
Nothing in the current product flags it, which is an honest gap rather than a
solved problem.

## What an honest bot-wall header would do

The idea on my list is `X-Bot-Wall-Suspected`, built on the same promise as the
blank detector: tell you when the picture is not the page.

Signals worth combining, none sufficient alone:

- **Known challenge vendor markers** in the DOM: PerimeterX, Akamai,
  Cloudflare Turnstile, DataDome.
- **Very low extracted text plus a challenge phrase**, in several languages.
- **A page whose only interactive element is a hold-to-confirm button.**
- **The upstream status**, since many walls answer 403 or 429 under the
  friendly page.

This is reporting, not evasion. Getting past those walls needs proxy rotation
and fingerprint spoofing, both of which are on the permanent do-not-build list
here. A bot wall comes back as a picture of a bot wall, and the header would
say so rather than letting your pipeline file it as a product page.

## What to copy

If you crawl or render pages you do not control:

1. **Separate "what an anonymous visitor sees" from "what a bot is shown".**
   The first is a correct capture.
2. **Do not trust character counts.** Challenge pages are full of words, and
   iframes hide the ones that matter.
3. **Keep a category of pages you expect to fail**, and check them by eye on a
   schedule.
4. **Verify your own URLs.** Some of your failures are your test data rotting.
5. **Report the condition rather than working around it**, unless evasion is
   genuinely the product you want to sell.

Every capture from the hosted API carries `X-Blank-Suspected` and
`X-Upstream-Status` today, and the bot-wall header is on the open list in the
[repo](https://github.com/MAMubeenKhan/screenshotline).
