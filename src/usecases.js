import { pageShell } from './landing-pages.js';
import { section, esc } from './md-section.js';

/**
 * Use-case pages: one page per job someone is actually trying to do.
 *
 * Separate URLs on purpose. A single "what you can build" page targets every
 * query and ranks for none of them, while "screenshot API for Open Graph
 * images" is a question someone types and a page can answer completely.
 *
 * Same Markdown engine as the blog and the changelog, so a page can be written
 * ahead and dated, and the front matter carries one extra field: `snippet`,
 * the request that does the job, shown on the index so the page is useful
 * before anyone clicks.
 */

const SITE = process.env.PUBLIC_BASE_URL || 'https://screenshotline.com';
const pages = section({ dirEnv: 'USECASES_DIR', dirName: 'use-cases' });

export const publishedUseCases = (now = Date.now()) => pages.published(now);

const EXTRA_CSS = `  .uc{padding:0 0 24px;border-bottom:1px solid var(--rule);margin:0 0 24px}
  .uc:last-child{border-bottom:0}
  .uc h2{font-size:19px;margin:0 0 6px}
  .uc h2 a{text-decoration:none}
  .uc p{margin:0 0 10px;color:var(--ink-2)}
  .post-meta{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:var(--ink-3);margin:26px 0 0}
  .post-body h2{margin:34px 0 8px}
  .post-body pre code{background:none;border:0;padding:0;white-space:pre;font-size:13px}
  .scheduled{background:var(--accent-soft);border:1px solid var(--accent);border-radius:6px;padding:10px 14px;margin:18px 0 0;font-size:14px}
`;

export function useCasesIndex(now = Date.now()) {
  const list = publishedUseCases(now);
  const body = list.length
    ? list
        .map(
          (p) => `<div class="uc">
  <h2><a href="/use-cases/${p.slug}">${esc(p.title)}</a></h2>
  <p>${esc(p.description)}</p>
</div>`,
        )
        .join('\n')
    : '<p>Nothing here yet.</p>';
  return pageShell({
    title: 'What people build with a screenshot API — Screenshotline',
    description:
      'Open Graph images, visual regression testing, page archiving, link previews, screenshots for AI agents and more, each with the request that does it.',
    canonical: `${SITE}/use-cases`,
    extraCss: EXTRA_CSS,
    body: `<h1>What people build with it</h1>
<p class="lede">One page per job, each with a request you can paste. Everything here works on the free tier.</p>
${body}`,
  });
}

export function useCasePage(slug, { preview = false, now = Date.now() } = {}) {
  const found = pages.find(slug, { preview, now });
  if (!found) return null;
  const { entry, scheduled } = found;
  return pageShell({
    title: `${entry.title} — Screenshotline`,
    description: entry.description,
    canonical: `${SITE}/use-cases/${entry.slug}`,
    extraCss: EXTRA_CSS,
    extraHead: scheduled ? '\n<meta name="robots" content="noindex">' : '',
    body: `<article>
<p class="post-meta"><a href="/use-cases">Use cases</a></p>
${scheduled ? '<p class="scheduled"><strong>Scheduled, not yet public.</strong></p>' : ''}
<h1>${esc(entry.title)}</h1>
<p class="lede">${esc(entry.description)}</p>
<div class="post-body">
${entry.html}
</div>
</article>

<div class="ctarow">
  <a class="btn primary" href="/account">Get a free key &mdash; 500 renders a month</a>
  <a class="btn" href="/docs">Read the docs</a>
</div>`,
  });
}

export function useCasesSitemapPaths(now = Date.now()) {
  return pages.sitemapPaths('/use-cases', now);
}

export default { useCasesIndex, useCasePage, useCasesSitemapPaths, publishedUseCases };
