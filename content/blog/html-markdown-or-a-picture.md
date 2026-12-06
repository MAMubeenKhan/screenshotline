---
title: HTML, Markdown or a picture? What to feed an agent a web page as
description: Three ways to hand a web page to a model, and what each one costs. Why raw HTML is mostly not content, why a screenshot makes the model do work you already did, and when a picture is still the right answer.
date: 2027-02-23T13:00:00Z
---

An agent needs to read a web page. You have three options: fetch the HTML, take
a screenshot, or render the page and extract the text. They differ by more than
convenience.

I build [Screenshotline](https://screenshotline.com/?ref=blog), which does the
second and third, so take the opinion with that in mind. The costs below are
the ones that made me build the third.

## Raw HTML is cheap and mostly not content

`fetch(url)` is the obvious move and works on plenty of sites. On plenty of
others it returns a shell.

A plain fetch of `app.netlify.com` returns 121 characters of visible text,
reading roughly "The Netlify dashboard needs JavaScript". The same URL rendered
first returns the dashboard. Any single-page app, and a growing share of
marketing sites, behaves the same way.

When HTML does come back full, it arrives with everything else: scripts,
styles, inline SVG, tracking pixels, navigation, cookie banners, three
newsletter prompts. Most of the tokens you pay for are not the article.

Use it when you control the site, when it is server-rendered, or when you
already have a parser tuned to that one source.

## A screenshot makes the model redo work you already did

Handing an agent a PNG means the text was in a DOM a moment ago and is now
pixels. To read it the model runs OCR or a vision pass, which costs more, loses
fidelity on small text, and cannot be diffed or searched.

A picture is right when the **layout** is the question: did the page render
correctly, does this element overlap, what does the competitor's pricing page
look like, is this the right brand colour. Vision models are good at that and
text cannot answer it.

It is wrong when the content is the question.

## Markdown from the rendered DOM

The third option is the one people reach for last: render the page like a
browser, then walk the live DOM and emit Markdown.

You get JavaScript executed, consent banners already removed, ad slots already
collapsed and lazy images already triggered, because
[the extraction runs after the same settle the screenshot uses](https://screenshotline.com/blog/web-page-to-markdown).
And you get headings, lists, tables and links preserved as structure rather
than flattened into a wall of text.

```bash
curl "https://api.screenshotline.com/extract?url=https://example.com&max_chars=20000" \
  -H "X-Access-Key: $KEY"
```

`max_chars` truncates with a `[truncated]` marker, which matters when the
destination is a context window with a budget.

Walking the live DOM rather than parsing saved HTML also buys two things that
are easy to miss: computed styles tell you what is actually hidden, and open
shadow roots are reachable, so component-built sites do not extract as empty
documents.

## Picking one

| Question you are asking | Feed it |
|---|---|
| What does this page say? | Markdown from a render |
| Does this page look right? | A screenshot |
| What is in this specific JSON-ish server-rendered page? | Raw HTML |
| Did this page change visually since yesterday? | Two screenshots |
| Did the content change? | Two Markdown extracts, diffed |

The last two rows are the useful ones. Diffing images tells you something moved
by four pixels. Diffing text tells you the price changed.

## What this does not do

No summarising, no cleverness beyond the DOM, and no model anywhere in the
path, which is worth saying because "web page to Markdown for LLMs" usually
implies one. You get the page's own words, structured.

It also does not get past bot walls. A captcha page extracts as a captcha
page, which is at least
[honest about what you captured](https://screenshotline.com/blog/login-wall-captcha-or-dead-url).

And it is not a readability clone. It does not try to find the one true article
and discard the rest, because a front page, a docs page and a product listing
are all legitimate things to read and none has an article in the middle.

The extractor is one file,
[`src/extract.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/extract.js),
about 250 lines with no dependencies. There is also a hosted MCP server with
`screenshot` and `read_page` tools if your agent speaks that, covered in
[its own post](https://screenshotline.com/blog/mcp-server-for-an-existing-api).
