import { pageShell } from './landing-pages.js';
import { section, esc, longDate } from './md-section.js';

/**
 * The changelog: one Markdown file per shipped change in content/changelog/.
 *
 * Same engine as the blog, deliberately. An entry is a post with a date, so
 * parsePost does the work and the future-dated rule comes along for free: an
 * entry can be written with the change that causes it and go live on the day
 * it ships, without a deploy to publish it.
 *
 * Why a page per entry rather than one long page: each entry is a small,
 * specific thing someone can search for ("screenshotline blank header",
 * "screenshotline mcp endpoint"), and a page that answers one question ranks
 * where a wall of release notes does not. It is also the cheapest page type
 * there is, because the change already happened.
 */

const SITE = process.env.PUBLIC_BASE_URL || 'https://screenshotline.com';
const entries = section({ dirEnv: 'CHANGELOG_DIR', dirName: 'changelog' });

export const publishedEntries = (now = Date.now()) => entries.published(now);

const EXTRA_CSS = `  .entry{padding:0 0 26px;border-bottom:1px solid var(--rule);margin:0 0 26px}
  .entry:last-child{border-bottom:0}
  .entry h2{font-size:19px;margin:0 0 4px}
  .entry h2 a{text-decoration:none}
  .entry .when{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:var(--ink-3)}
  .entry p{margin:8px 0 0;color:var(--ink-2)}
  .post-meta{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:var(--ink-3);margin:26px 0 0}
  .post-body h2{margin:34px 0 8px}
  .post-body pre code{background:none;border:0;padding:0;white-space:pre;font-size:13px}
  .scheduled{background:var(--accent-soft);border:1px solid var(--accent);border-radius:6px;padding:10px 14px;margin:18px 0 0;font-size:14px}
`;

export function changelogIndex(now = Date.now()) {
  const list_ = publishedEntries(now);
  const list = list_.length
    ? list_
        .map(
          (e) => `<div class="entry">
  <p class="when"><time datetime="${e.date.toISOString()}">${longDate(e.date)}</time></p>
  <h2><a href="/changelog/${e.slug}">${esc(e.title)}</a></h2>
  <p>${esc(e.description)}</p>
</div>`,
        )
        .join('\n')
    : '<p>Nothing shipped yet.</p>';
  return pageShell({
    title: 'Changelog — Screenshotline',
    description:
      'Every change shipped to the Screenshotline screenshot API: new options, fixed bugs, and the reasoning behind each one.',
    canonical: `${SITE}/changelog`,
    extraCss: EXTRA_CSS,
    body: `<h1>Changelog</h1>
<p class="lede">What shipped, when, and why. Bugs included, because a changelog that only lists features is marketing.</p>
${list}`,
  });
}

export function changelogEntry(slug, { preview = false, now = Date.now() } = {}) {
  const found = entries.find(slug, { preview, now });
  if (!found) return null;
  const { entry, scheduled } = found;
  return pageShell({
    title: `${entry.title} — Screenshotline changelog`,
    description: entry.description,
    canonical: `${SITE}/changelog/${entry.slug}`,
    extraCss: EXTRA_CSS,
    extraHead: scheduled ? '\n<meta name="robots" content="noindex">' : '',
    body: `<article>
<p class="post-meta"><a href="/changelog">Changelog</a> &middot; <time datetime="${entry.date.toISOString()}">${longDate(entry.date)}</time></p>
${scheduled ? `<p class="scheduled"><strong>Scheduled, not yet public.</strong> Goes live ${entry.date.toISOString().replace('T', ' ').slice(0, 16)} UTC.</p>` : ''}
<h1>${esc(entry.title)}</h1>
<p class="lede">${esc(entry.description)}</p>
<div class="post-body">
${entry.html}
</div>
</article>`,
  });
}

/** Paths for the sitemap: the index, plus every entry already live. */
export function changelogSitemapPaths(now = Date.now()) {
  return entries.sitemapPaths('/changelog', now);
}

export default { changelogIndex, changelogEntry, changelogSitemapPaths, publishedEntries };
