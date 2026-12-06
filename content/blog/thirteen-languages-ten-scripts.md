---
title: Screenshotting the web in ten scripts
description: Headless Chrome renders missing glyphs as boxes, and a container ships with almost no fonts. What it takes to capture Japanese, Arabic, Hebrew, Thai and Devanagari correctly, and why the test suite names the script next to every URL.
date: 2027-02-02T13:00:00Z
---

Headless Chrome in a container ships with almost no fonts, so a renderer that
works perfectly on English pages can be broken for a third of the web and show
no errors at all. Missing glyphs are drawn as boxes, the status code is 200,
and the image looks fine to anyone who cannot read the language.

[Screenshotline](https://screenshotline.com/?ref=blog)'s benchmark covers 13
languages in 10 scripts for that reason, and the entries name what each one is
testing:

```js
['jp-yahoo',      'https://www.yahoo.co.jp/',       'CJK'],
['kr-naver',      'https://www.naver.com/',         'Hangul'],
['ar-aljazeera',  'https://www.aljazeera.net/',     'Arabic RTL + shaping'],
['he-ynet',       'https://www.ynet.co.il/',        'Hebrew RTL'],
['th-thairath',   'https://www.thairath.co.th/',    'Thai shaping, no word spaces'],
['hi-jagran',     'https://www.jagran.com/',        'Devanagari'],
['tr-hurriyet',   'https://www.hurriyet.com.tr/',   'Turkish dotted/dotless i'],
['emoji',         'https://emojipedia.org/',        'Colour emoji font coverage'],
```

A note next to a URL is worth more than a count of how many languages you
support. It says what breaks if that page regresses.

## Fonts are a packaging problem, not a rendering one

A slim Debian image has almost no fonts. Chrome does not mind. It renders what
it can and draws boxes for the rest.

Three packages carry most of the web:

```dockerfile
fonts-liberation \
fonts-noto-cjk \
fonts-noto-color-emoji \
```

Liberation covers metric-compatible substitutes for the common Western faces,
so pages that ask for Arial or Times get the right widths and line breaks
rather than a fallback that reflows the layout.

Noto CJK covers Chinese, Japanese and Korean. Without it, yahoo.co.jp and
naver.com render as grids of boxes.

The emoji font is the one people forget. Colour emoji appear in headlines,
navigation, product names and buttons across the consumer web. Missing emoji
are the most recognisable sign that a screenshot came from a server rather than
a browser.

Arabic, Hebrew, Thai, Devanagari, Greek and Cyrillic are covered by the fonts
that come with those packages and the base system on this image. If you build
from a different base, check them explicitly rather than assuming.

## Shaping and direction are Chrome's job, if the glyphs exist

Arabic letters change form depending on position. Thai has no word spaces and
stacks marks above and below. Devanagari forms conjuncts. Hebrew and Arabic run
right to left, and a page can mix directions inside one line.

All of that is handled by the browser's text engine, and headless Chrome is the
same engine as the one on your desktop. So the work is not implementing
shaping. It is making sure the fonts are present and then checking the output
with your eyes, because a subtly wrong shaping result still passes every
automated check you are likely to write.

Turkish earns its place in the list for a different reason: the dotted and
dotless i. Any text processing that lowercases a string with the wrong locale
turns İ into i̇ and breaks matching. My consent and ad heuristics lowercase
class names and text, so a Turkish page is the one that would catch a careless
`toLowerCase` on the wrong side of a boundary.

## What the suite cannot test from here

Three Chinese sites, baidu.com, qq.com and sina.com.cn, are unreachable from
this network entirely. `curl` fails too, so they are not renderer bugs.

They stay in the suite, tagged `known-hard` with the note
"Network-unreachable from test host". That is the honest version: the
expectation records where it was measured rather than quietly dropping the
pages that make the number look worse.

If you run the benchmark from a host that can reach them, they are exactly the
CJK coverage you want.

## What to copy

1. **Install fonts deliberately**, and include colour emoji. Missing glyphs are
   silent.
2. **Name the script next to each test URL**, so a regression tells you what
   broke rather than which site is down.
3. **Include a right-to-left page and a complex-shaping page**, because layout
   bugs show up there first.
4. **Include Turkish** if you lowercase anything, anywhere.
5. **Look at the images.** No automated check I know of catches wrong shaping
   or a substituted font, and
   [the benchmark exists to make looking bearable](https://screenshotline.com/blog/benchmark-that-opens-the-image).
6. **Record where you measured.** Unreachable is not the same as broken.

The font set is in the
[Dockerfile](https://github.com/MAMubeenKhan/screenshotline/blob/main/Dockerfile),
explained line by line in
[its own post](https://screenshotline.com/blog/a-dockerfile-for-headless-chrome),
and the suite is in `bench/suite-200.js`.
