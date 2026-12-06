import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePost } from './blog.js';

/**
 * Shared plumbing for a directory of Markdown pages.
 *
 * The blog, the changelog and the use-case pages are the same thing with
 * different layouts: files with front matter, sorted by date, where a future
 * date means "not yet public". This holds the part that is identical so the
 * third copy of it does not exist.
 *
 * Layout stays with each section, because that is the part that genuinely
 * differs: the blog shows reading time, the changelog shows a date list, the
 * use cases show a request you can paste.
 */

export function section({ dirEnv, dirName }) {
  const dir =
    process.env[dirEnv] ||
    path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', dirName);

  let loaded = null;
  const all = () => {
    if (!loaded) {
      loaded = fs.existsSync(dir)
        ? fs
            .readdirSync(dir)
            .filter((f) => f.endsWith('.md'))
            .map((f) => parsePost(fs.readFileSync(path.join(dir, f), 'utf8'), f))
            .sort((a, b) => b.date - a.date)
        : [];
    }
    return loaded;
  };

  const published = (now = Date.now()) => all().filter((e) => e.date.getTime() <= now);

  const find = (slug, { preview = false, now = Date.now() } = {}) => {
    const entry = all().find((e) => e.slug === slug);
    if (!entry) return null;
    const scheduled = entry.date.getTime() > now;
    if (scheduled && !preview) return null;
    return { entry, scheduled };
  };

  const sitemapPaths = (base, now = Date.now()) => [
    base,
    ...published(now).map((e) => `${base}/${e.slug}`),
  ];

  return { all, published, find, sitemapPaths };
}

export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const longDate = (d) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export default { section, esc, longDate };
