/**
 * Blog tests. No browser, no network.
 *
 * Scheduling is tested with an explicit `now` on both sides of each post's
 * date, never against the real clock - a test that passes on Friday and fails
 * the minute a post goes live on Monday would be worse than none.
 *
 *   node test/blog.js
 */
const blog = await import('../src/blog.js');

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  PASS  ${name}`);
    passed += 1;
  } catch (err) {
    console.log(`  FAIL  ${name}`);
    console.log(`        ${err.message}`);
    failed += 1;
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const FOREVER = Date.parse('2100-01-01T00:00:00Z');
const all = blog.publishedPosts(FOREVER);

console.log('\nblog:\n');

await check('every post in content/blog parses and renders', () => {
  assert(all.length >= 1, 'no posts found');
  for (const p of all) {
    assert(p.title && p.description && p.html.length > 500, `${p.slug} is missing content`);
    assert(!Number.isNaN(p.date.getTime()), `${p.slug} has a bad date`);
  }
  assert(all.some((p) => p.slug === 'headless-chrome-at-scale'), 'the launch article is missing');
});

await check('a scheduled post is invisible until its date, then everywhere at once', () => {
  const post = all.find((p) => p.slug === 'headless-chrome-at-scale');
  const before = post.date.getTime() - 1;
  const after = post.date.getTime() + 1;

  assert(blog.blogPost(post.slug, { now: before }) === null, 'readable before its date');
  assert(!blog.publishedPosts(before).some((p) => p.slug === post.slug), 'listed before its date');
  assert(!blog.blogSitemapPaths(before).includes(`/blog/${post.slug}`), 'in the sitemap before its date');
  assert(!blog.blogFeed(before).includes(post.slug), 'in the feed before its date');
  assert(!blog.blogIndex(before).includes(post.slug), 'on the index before its date');

  assert(blog.blogPost(post.slug, { now: after }), 'not readable after its date');
  assert(blog.blogSitemapPaths(after).includes(`/blog/${post.slug}`), 'missing from the sitemap after its date');
  assert(blog.blogFeed(after).includes(`<link>https://screenshotline.com/blog/${post.slug}</link>`), 'missing from the feed');
  assert(blog.blogIndex(after).includes(`/blog/${post.slug}`), 'missing from the index');
});

await check('a preview of a scheduled post says so and is not indexed; the live post is', () => {
  const post = all.find((p) => p.slug === 'headless-chrome-at-scale');
  const preview = blog.blogPost(post.slug, { preview: true, now: post.date.getTime() - 1 });
  assert(preview.includes('Scheduled, not yet public'), 'no scheduled banner');
  assert(preview.includes('<meta name="robots" content="noindex">'), 'a preview must be noindex');
  const live = blog.blogPost(post.slug, { now: post.date.getTime() + 1 });
  assert(!live.includes('noindex'), 'the live post must be indexable');
  assert(live.includes('"@type":"BlogPosting"'), 'missing structured data');
  assert(live.includes('rel="canonical" href="https://screenshotline.com/blog/headless-chrome-at-scale"'), 'wrong canonical');
});

await check('CRLF from a Windows checkout never reaches a reader', () => {
  const p = blog.parsePost('---\r\ntitle: T\r\ndescription: D\r\ndate: 2026-01-01\r\n---\r\n```js\r\nconst a = 1;\r\n```\r\n', 'crlf.md');
  assert(p.title === 'T', 'front matter not read through CRLF');
  assert(!p.html.includes('\r'), 'a carriage return leaked into the HTML');
});

await check('backslashes in code survive exactly - the article is about losing one', () => {
  const bs = String.fromCharCode(92);
  const code = `const ACTIONS = /${bs}${bs}b(ok)${bs}${bs}b/i;`;
  const p = blog.parsePost(`---\ntitle: T\ndescription: D\ndate: 2026-01-01\n---\nInline \`/${bs}b(ok)${bs}b/\`\n\n\`\`\`js\n${code}\n\`\`\`\n`, 'bs.md');
  assert(p.html.includes(code), 'a doubled backslash in a code block was changed');
  assert(p.html.includes(`/${bs}b(ok)${bs}b/`), 'a single backslash in inline code was changed');
});

await check('no rendered post contains a control character', () => {
  const collapsed = new RegExp(`[${String.fromCharCode(0, 8, 11, 12)}]`);
  for (const p of all) assert(!collapsed.test(p.html), `${p.slug} contains a control character`);
});

await check('a post without front matter fails loudly at boot, not silently', () => {
  let err = null;
  try {
    blog.parsePost('# Just markdown', 'nofront.md');
  } catch (e) {
    err = e;
  }
  assert(err && /front matter/.test(err.message), 'expected a front-matter error');
});


// --- changelog: same engine, same scheduling rule ---------------------------
const changelog = await import('../src/changelog.js');
const FUTURE = Date.parse('2030-01-01T00:00:00Z');

await check('every changelog entry parses and renders', () => {
  const entries = changelog.publishedEntries(FUTURE);
  assert(entries.length > 0, 'no changelog entries found');
  for (const e of entries) {
    const page = changelog.changelogEntry(e.slug, { now: FUTURE });
    assert(page && page.includes(e.title), `entry ${e.slug} did not render`);
  }
});

await check('a changelog entry dated in the future is invisible until it ships', () => {
  const e = changelog.publishedEntries(FUTURE)[0];
  const before = e.date.getTime() - 1000;
  const after = e.date.getTime();
  assert(changelog.changelogEntry(e.slug, { now: before }) === null, 'readable before its date');
  assert(!changelog.changelogIndex(before).includes('/changelog/' + e.slug), 'listed before its date');
  assert(!changelog.changelogSitemapPaths(before).includes('/changelog/' + e.slug), 'in the sitemap early');
  assert(changelog.changelogEntry(e.slug, { now: after }) !== null, 'missing after its date');
  assert(changelog.changelogSitemapPaths(after).includes('/changelog/' + e.slug), 'absent from the sitemap');
});

await check('a scheduled changelog entry previews as noindex', () => {
  const e = changelog.publishedEntries(FUTURE)[0];
  const before = e.date.getTime() - 1000;
  const preview = changelog.changelogEntry(e.slug, { now: before, preview: true });
  assert(preview && preview.includes('Scheduled, not yet public'), 'preview did not say scheduled');
  assert(preview.includes('noindex'), 'preview must not be indexable');
  const live = changelog.changelogEntry(e.slug, { now: e.date.getTime() });
  assert(!live.includes('noindex'), 'a live entry must be indexable');
});

await check('no rendered changelog entry contains a control character', () => {
  for (const e of changelog.publishedEntries(FUTURE)) {
    const page = changelog.changelogEntry(e.slug, { now: FUTURE });
    const at = page.search(/[\x00\x08\x0B\x0C]/);
    assert(at === -1, `entry ${e.slug} has a control character at ${at}`);
  }
});


// --- use-case pages: same engine again --------------------------------------
const usecases = await import('../src/usecases.js');

await check('every use-case page parses, renders and offers a key', () => {
  const pages = usecases.publishedUseCases(FUTURE);
  assert(pages.length >= 8, `expected at least 8 use-case pages, got ${pages.length}`);
  for (const p of pages) {
    const page = usecases.useCasePage(p.slug, { now: FUTURE });
    assert(page && page.includes(p.title), `use case ${p.slug} did not render`);
    assert(page.includes('/account'), `use case ${p.slug} has no call to action`);
  }
});

await check('the use-case index links every published page and nothing else', () => {
  const index = usecases.useCasesIndex(FUTURE);
  for (const p of usecases.publishedUseCases(FUTURE)) {
    assert(index.includes(`/use-cases/${p.slug}`), `index missing ${p.slug}`);
  }
  const early = usecases.useCasesIndex(Date.parse('2020-01-01T00:00:00Z'));
  assert(!early.includes('/use-cases/'), 'index listed a page before its date');
});

await check('use-case pages join the sitemap only once live', () => {
  const p = usecases.publishedUseCases(FUTURE)[0];
  const before = p.date.getTime() - 1000;
  assert(!usecases.useCasesSitemapPaths(before).includes(`/use-cases/${p.slug}`), 'in the sitemap early');
  assert(usecases.useCasesSitemapPaths(p.date.getTime()).includes(`/use-cases/${p.slug}`), 'missing when live');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
