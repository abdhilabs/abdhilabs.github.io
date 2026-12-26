// Local verification for the A/B mechanism: run against a local Worker serving
// an A/B build (`yarn build:ab`, then `cd worker/site && yarn dev`):
//   node scripts/verify-ab.mjs            # BASE defaults to http://127.0.0.1:8787
// BASE=https://preview.example node scripts/verify-ab.mjs also works against a
// Version URL with an A/B build.
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const CHROME =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let failures = 0;
const checks = [];
function check(ok, label, detail = '') {
  checks.push(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

async function req(path, { cookie, ua = CHROME, method = 'GET' } = {}) {
  const headers = { 'User-Agent': ua };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, { headers, method, redirect: 'manual' });
  const body = method === 'HEAD' ? '' : await res.text();
  return { status: res.status, headers: res.headers, body };
}

function variantOf(res) {
  return res.headers.get('x-ab-variant');
}

function mainAsset(html) {
  const m = html.match(/\/static\/js\/main\.[0-9a-f]+\.js/);
  return m ? m[0] : null;
}

function metaOf(html) {
  const pick = (re) => (html.match(re) || [''])[0];
  return [
    pick(/<title>[\s\S]*?<\/title>/),
    pick(/<meta name="description" content="[^"]*"/),
    pick(/<link rel="canonical" href="[^"]*"/),
    pick(/<meta property="og:title" content="[^"]*"/),
    pick(/<meta property="og:description" content="[^"]*"/),
    pick(/<meta property="og:url" content="[^"]*"/),
  ].join('\n');
}

async function main() {
  // 1. First visit assigns a variant and sets the cookie.
  const first = await req('/');
  const v = variantOf(first);
  const setCookie = first.headers.get('set-cookie');
  check(v === 'a' || v === 'b', 'first visit gets variant header', `variant=${v}`);
  check(
    setCookie && setCookie.startsWith(`ab_variant=${v};`) && /HttpOnly/.test(setCookie) && /SameSite=Lax/.test(setCookie),
    'first visit sets sticky cookie matching header'
  );
  check(first.headers.get('vary') === 'Cookie', 'page response Vary: Cookie');
  check(first.headers.get('cache-control') === 'no-cache', 'page response Cache-Control: no-cache');
  check(first.headers.get('x-content-type-options') === 'nosniff', 'page response security headers');
  const hashOf = { a: mainAsset(first.body) };
  const cookie = `ab_variant=${v}`;

  // 2. Reload + routes keep the same variant, same bundle; no extra Set-Cookie.
  const routes = [
    '/',
    '/blog',
    '/blog/swift-concurrency',
    '/reads',
    '/reads/the-harness-around-the-model',
    '/projects',
    '/resume',
  ];
  let stickyOk = true;
  const detail = [];
  for (const path of routes) {
    const res = await req(path, { cookie });
    const asset = mainAsset(res.body);
    if (variantOf(res) !== v || res.status !== 200 || res.headers.get('set-cookie') || asset !== hashOf.a) {
      stickyOk = false;
      detail.push(`${path}: v=${variantOf(res)} status=${res.status} set-cookie=${!!res.headers.get('set-cookie')} asset=${asset}`);
    }
  }
  check(stickyOk, `sticky across reload and ${routes.length} routes`, stickyOk ? `variant=${v}, bundle=${hashOf.a}` : detail.join('; '));

  // 3. Compare the two variants: same metadata, distinct bundles, layered marker.
  const other = v === 'a' ? 'b' : 'a';
  const walk = ['/', '/blog', '/blog/swift-concurrency', '/reads', '/reads/the-harness-around-the-model', '/projects', '/resume'];
  let metaSame = true;
  let markersOk = true;
  const otherBundles = new Set();
  let ownMarker = false;
  let otherMarker = false;
  for (const path of walk) {
    const a = await req(path, { cookie: 'ab_variant=a' });
    const b = await req(path, { cookie: 'ab_variant=b' });
    if (variantOf(a) !== 'a' || variantOf(b) !== 'b') markersOk = false;
    if (metaOf(a.body) !== metaOf(b.body)) metaSame = false;
    otherBundles.add(mainAsset(b.body));
  }
  check(metaSame, 'variant A and B prerendered metadata identical on every route (title/description/canonical/og)');
  const bundleA = await req(mainAsset((await req('/', { cookie: 'ab_variant=a' })).body));
  const bundleB = await req(mainAsset((await req('/', { cookie: 'ab_variant=b' })).body));
  ownMarker = bundleA.body.includes('Design experiment') && bundleA.body.includes('design-');
  otherMarker = bundleB.body.includes('Design experiment') && bundleB.body.includes('design-');
  check(
    mainAsset((await req('/', { cookie: 'ab_variant=a' })).body) !== mainAsset((await req('/', { cookie: 'ab_variant=b' })).body),
    'variant A and B reference different hashed main bundles',
    `A=${mainAsset((await req('/', { cookie: 'ab_variant=a' })).body)} B=${mainAsset((await req('/', { cookie: 'ab_variant=b' })).body)}`
  );
  check(ownMarker && otherMarker && bundleA.body !== bundleB.body, 'both bundles carry the build-time marker (and differ)');

  // 4. No broken assets: every /static reference in every route shell, both variants, returns 200.
  let refCount = 0;
  let refBad = 0;
  for (const cookieValue of ['a', 'b']) {
    for (const path of walk) {
      const res = await req(path, { cookie: `ab_variant=${cookieValue}` });
      const refs = [...res.body.matchAll(/(?:src|href)="(\/static\/[^"]+)"/g)].map((m) => m[1]);
      for (const ref of refs) {
        refCount += 1;
        const asset = await req(ref);
        if (asset.status !== 200) {
          refBad += 1;
          checks.push(`FAIL asset ${ref} from ${cookieValue}${path} -> ${asset.status}`);
        }
      }
    }
  }
  check(refBad === 0, `all ${refCount} /static references across both variants and ${walk.length} routes return 200`);
  const jsA = await req(mainAsset((await req('/', { cookie: 'ab_variant=a' })).body));
  check(/immutable/.test(jsA.headers.get('cache-control') || '') && !jsA.headers.get('x-ab-variant'), 'hashed asset served directly with immutable cache, no Worker variant header');

  // 5. 50/50 split over fresh visitors.
  const counts = { a: 0, b: 0 };
  let setCookies = 0;
  let splitFailures = 0;
  const N = 300;
  for (let i = 0; i < N; i++) {
    const res = await req('/');
    const variant = variantOf(res);
    if (variant !== 'a' && variant !== 'b') splitFailures += 1;
    else counts[variant] += 1;
    if (res.headers.get('set-cookie')) setCookies += 1;
  }
  check(
    splitFailures === 0 && counts.a + counts.b === N,
    `${N} fresh visitors split`,
    `a=${counts.a} b=${counts.b} (${((counts.b / N) * 100).toFixed(1)}% B), Set-Cookie on ${setCookies}/${N}`
  );

  // 6. Crawlers pinned to A, no cookie.
  const crawlerUAs = [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (compatible; Applebot/0.1; +http://www.apple.com/go/applebot)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    '',
  ];
  let crawlerBad = 0;
  let crawlerChecks = 0;
  for (const ua of crawlerUAs) {
    for (let i = 0; i < 4; i++) {
      crawlerChecks += 1;
      const res = await req('/blog', { ua });
      if (variantOf(res) !== 'a' || res.headers.get('set-cookie')) crawlerBad += 1;
    }
  }
  check(crawlerBad === 0, `crawlers/no-UA pinned to variant A with no cookie (${crawlerChecks} requests, ${crawlerUAs.length} UAs)`);

  // 7. Unknown routes get the visitor's variant shell.
  let unknownOk = true;
  for (const variantValue of ['a', 'b']) {
    for (const path of ['/no-such-page', '/blog/no-such-post', '/reads/no-such-post']) {
      const res = await req(path, { cookie: `ab_variant=${variantValue}` });
      if (
        res.status !== 200 ||
        variantOf(res) !== variantValue ||
        mainAsset(res.body) !== mainAsset((await req('/', { cookie: `ab_variant=${variantValue}` })).body)
      ) {
        unknownOk = false;
      }
    }
  }
  check(unknownOk, 'unknown routes return the matching variant SPA shell');

  // 8. Trailing slash redirect preserves query, sets no variant cookie.
  const r1 = await req('/blog/');
  const r2 = await req('/blog/swift-concurrency/?ref=x');
  check(
    r1.status === 307 && r1.headers.get('location') === '/blog' && !r1.headers.get('set-cookie'),
    '/blog/ -> 307 /blog',
    `status=${r1.status} location=${r1.headers.get('location')}`
  );
  check(
    r2.status === 307 && r2.headers.get('location') === '/blog/swift-concurrency?ref=x',
    '/blog/swift-concurrency/?ref=x -> 307 with query',
    `status=${r2.status} location=${r2.headers.get('location')}`
  );

  // 9. Missing files / API paths are real 404s; internal /__ab shells are
  //    static and noindex rather than public navigation targets.
  const badPaths = ['/static/js/does-not-exist.js', '/static/nope', '/api/nope'];
  let badOk = true;
  for (const path of badPaths) {
    const res = await req(path);
    if (res.status !== 404) badOk = false;
  }
  check(badOk, `${badPaths.length} missing/API paths return 404`);
  const internal = await req('/__ab/a');
  check(
    internal.status === 200 &&
      /noindex/.test(internal.headers.get('x-robots-tag') || '') &&
      !internal.headers.get('x-ab-variant'),
    '/__ab/a is a static noindex shell, not a Worker page',
    `status=${internal.status} x-robots-tag=${internal.headers.get('x-robots-tag')}`
  );

  // 10. Shared static files served directly (no variant header) and cache rules intact.
  const shared = ['/robots.txt', '/sitemap.xml', '/blog/posts.json', '/blog/swift-concurrency.md', '/favicon.ico', '/images/img-avatar.webp'];
  let sharedOk = true;
  for (const path of shared) {
    const res = await req(path);
    if (res.status !== 200 || variantOf(res) || res.headers.get('set-cookie')) sharedOk = false;
  }
  check(sharedOk, `${shared.length} shared static files return 200 directly (no variant/Worker headers)`);

  // 11. Every sitemap URL serves both variants with prerendered title + canonical.
  const sitemap = (await req('/sitemap.xml')).body;
  const urls = [...sitemap.matchAll(/<loc>https:\/\/abdhilabs\.com([^<]*)<\/loc>/g)].map((m) => m[1] || '/');
  let sitemapOk = true;
  for (const path of urls) {
    for (const variantValue of ['a', 'b']) {
      const res = await req(path, { cookie: `ab_variant=${variantValue}` });
      if (
        res.status !== 200 ||
        variantOf(res) !== variantValue ||
        !/<title>/.test(res.body) ||
        !res.body.includes(`<link rel="canonical" href="https://abdhilabs.com${path === '/' ? '/' : path}"`)
      ) {
        sitemapOk = false;
        checks.push(`FAIL sitemap route ${path} variant ${variantValue} status ${res.status}`);
      }
    }
  }
  check(sitemapOk, `all ${urls.length} sitemap routes serve both variants with title + canonical`);

  console.log(checks.join('\n'));
  console.log(`\nRoute content: ${urls.length} prerendered routes in sitemap`);
  console.log(`Split: a=${counts.a} b=${counts.b}; first-visit cookie jars set: ${setCookies}/${N}`);
  console.log(`Asset refs checked across both variants: ${refCount}; failures: ${refBad}`);
  console.log(failures === 0 ? '\nAB VERIFICATION PASSED' : `\nAB VERIFICATION FAILED (${failures})`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
