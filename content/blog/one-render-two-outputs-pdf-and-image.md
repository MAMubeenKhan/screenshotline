---
title: Turning a URL into a PDF with the same pipeline that takes screenshots
description: HTML to PDF in Node without a second service. What changes between an image capture and a PDF, which heuristics stop applying, and when a PDF is the wrong answer to the question you are asking.
date: 2026-12-08T13:00:00Z
---

Most teams that need URL-to-PDF reach for a separate tool, and then run two
renderers with two sets of quirks. If you already have headless Chrome
rendering pages correctly, a PDF is the same render with a different final
step.

That is how [Screenshotline](https://screenshotline.com/?ref=blog) does it:
`format=pdf` on the same endpoint. Everything before the capture is identical,
which means the PDF gets the same consent sweep, the same ad-slot collapse, the
same settle budget and the same lazy-image scroll as a screenshot.

## The whole difference

```js
if (options.format === 'pdf') {
  capture = page.pdf({
    printBackground: !options.omitBackground,
    width: `${options.viewportWidth}px`,
    height: options.fullPage ? undefined : `${options.viewportHeight}px`,
    preferCSSPageSize: false,
  });
}
```

Four decisions in there are worth explaining.

**`printBackground` defaults on.** Chrome's print path drops backgrounds by
default, which is right for printing an article and wrong for reproducing a
page. A PDF of a dark-themed site with backgrounds dropped is black text on
white with the layout intact and the design gone.

**Width comes from the viewport, not from paper.** The page was rendered at a
viewport width, so the PDF uses the same width. Rendering at 1280 and then
printing to A4 reflows everything, and you get a document that matches neither
the screen nor the design.

**Height is undefined for full-page.** That produces one long page rather than
slicing the document into paper-sized pieces. If you want pagination, you want
a paper size, and that is a different request.

**`preferCSSPageSize: false`** keeps our width and height authoritative.
Sites that ship `@page` rules for their own print stylesheet would otherwise
override the dimensions you asked for.

## What stops applying

Two things switch off for PDFs, and both are deliberate.

The blank detector is skipped. It uses bytes-per-pixel as one of its two
signals, and that number means nothing in a vector format. A PDF of an empty
page and a PDF of a dense one can weigh similarly.

The device scale factor does nothing. It is a raster concept. Text in a PDF is
text, and asking for it at 2x produces the same document.

## When a PDF is the wrong answer

Three cases where people ask for PDF and want something else.

**Archiving a page for compliance.** A PDF is a reasonable container, but what
usually matters is the capture conditions: the time, the URL after redirects,
the upstream status. Those are response headers in the API, and a PDF on its
own does not carry them. Keep the headers alongside the file.

**Feeding a page to a model or a script.** A PDF of a web page is a picture
with a text layer glued on. If what you want is the content, ask for
[Markdown from the same render](https://screenshotline.com/blog/web-page-to-markdown)
and skip the layout entirely.

**Printing an invoice you generated yourself.** If the HTML is yours, you
control the print stylesheet, and `preferCSSPageSize: true` with a real paper
size is the better call than reproducing a viewport. Our default is tuned for
pages you do not control.

## What this costs

One render, same slot, same timeout, billed the same as an image. There is no
second service to deploy, no second set of fonts to install, and no second
place where consent banners have to be solved again.

The fonts point is not small. A PDF renderer in a container without CJK and
emoji fonts produces boxes for a third of the web, and if you run two
renderers, you get to discover that twice.

```bash
curl -o page.pdf "https://api.screenshotline.com/take?url=https://example.com&format=pdf&full_page=true" \
  -H "X-Access-Key: $KEY"
```

The capture path is in
[`src/render.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/render.js),
PDF works on the free tier, 500 renders a month, and the whole renderer
[self-hosts with Docker](https://screenshotline.com/blog/self-hosted-screenshot-api).
