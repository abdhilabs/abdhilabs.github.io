import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';
import {
  isMissingFile,
  isCrawler,
  parsePercent,
  parseVariantCookie,
  resolveVariant,
  variantCookie,
  SECURITY_HEADERS,
  AB_COOKIE_MAX_AGE,
} from './routing.js';

const CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const GOOGLEBOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

function page(text, status = 200) {
  return new Response(`<!doctype html><html><body>${text}</body></html>`, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function assertSecurityHeaders(res) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    assert.equal(res.headers.get(name), value, name);
  }
}

function abAssets(extra = {}) {
  const map = {
    '/__ab/a': page('A home'),
    '/__ab/a/blog': page('A blog'),
    '/__ab/a/blog/hello': page('A article'),
    '/__ab/a/projects': page('A projects'),
    '/__ab/b': page('B home'),
    '/__ab/b/blog': page('B blog'),
    '/__ab/b/blog/hello': page('B article'),
    '/static/js/main.aaaaaaaa.js': new Response('// a', {
      headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=31536000, immutable' },
    }),
    '/static/js/main.bbbbbbbb.js': new Response('// b', {
      headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=31536000, immutable' },
    }),
    ...extra,
  };
  const calls = [];
  return {
    calls,
    ASSETS: {
      fetch: async (request) => {
        const pathname = new URL(request.url).pathname;
        calls.push(pathname);
        const found = map[pathname];
        if (!found) return new Response('null', { status: 404 });
        return found.clone();
      },
    },
  };
}

test('file-like and /static paths are missing files', () => {
  for (const p of ['/static/js/main.deadbeef.js', '/static/x', '/favicon.png', '/wp-login.php', '/api/define', '/reads/a.b']) {
    assert.equal(isMissingFile(p), true, p);
  }
  for (const p of ['/', '/blog', '/reads/some-slug', '/projects/']) {
    assert.equal(isMissingFile(p), false, p);
  }
});

test('missing static file returns 404 with security headers and never touches ASSETS', async () => {
  let called = false;
  const env = { ASSETS: { fetch: () => { called = true; throw new Error('should not be called'); } } };
  const res = await worker.fetch(new Request('https://abdhilabs.com/static/js/nope.js'), env);
  assert.equal(called, false);
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
});

test('parses the variant cookie defensively', () => {
  assert.equal(parseVariantCookie('ab_variant=a'), 'a');
  assert.equal(parseVariantCookie('theme=light; ab_variant=b; other=1'), 'b');
  assert.equal(parseVariantCookie('ab_variant=%62'), 'b');
  assert.equal(parseVariantCookie('ab_variant=A'), null);
  assert.equal(parseVariantCookie('ab_variant=c'), null);
  assert.equal(parseVariantCookie('ab_variant'), null);
  assert.equal(parseVariantCookie('ab_variant=%E0%A4%A'), null);
  assert.equal(parseVariantCookie(''), null);
  assert.equal(parseVariantCookie(undefined), null);
});

test('parses AB_B_PERCENT conservatively', () => {
  assert.equal(parsePercent(undefined), 50);
  assert.equal(parsePercent(null), 50);
  assert.equal(parsePercent(''), 50);
  assert.equal(parsePercent('abc'), 50);
  assert.equal(parsePercent('0'), 0);
  assert.equal(parsePercent('50'), 50);
  assert.equal(parsePercent('100'), 100);
  assert.equal(parsePercent('150'), 100);
  assert.equal(parsePercent('-5'), 0);
  assert.equal(parsePercent('33.6'), 34);
});

test('detects crawlers and pins missing user agents without catching phones', () => {
  for (const ua of [
    GOOGLEBOT_UA,
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (compatible; Applebot/0.1; +http://www.apple.com/go/applebot)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Twitterbot/1.0',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    '',
    undefined,
  ]) {
    assert.equal(isCrawler(ua), true, String(ua));
  }
  for (const ua of [
    CHROME_UA,
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 13; CUBOT X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
    'curl/8.7.1',
  ]) {
    assert.equal(isCrawler(ua), false, ua);
  }
});

test('resolves variant stickiness, rollout bounds and crawler pinning', () => {
  const randomAlways = (value) => () => value;

  // Crawlers always get A and never a cookie, even at 100%.
  assert.deepEqual(
    resolveVariant({ cookieValue: 'b', userAgent: GOOGLEBOT_UA, percent: '100', random: randomAlways(0) }),
    { variant: 'a', setCookie: false }
  );

  // Existing cookie sticks at an in-between percentage.
  assert.deepEqual(
    resolveVariant({ cookieValue: 'a', userAgent: CHROME_UA, percent: '50', random: randomAlways(0.01) }),
    { variant: 'a', setCookie: false }
  );
  assert.deepEqual(
    resolveVariant({ cookieValue: 'b', userAgent: CHROME_UA, percent: '50', random: randomAlways(0.99) }),
    { variant: 'b', setCookie: false }
  );

  // New visitors are assigned by the percentage and receive a cookie.
  assert.deepEqual(
    resolveVariant({ cookieValue: null, userAgent: CHROME_UA, percent: '50', random: randomAlways(0.49) }),
    { variant: 'b', setCookie: true }
  );
  assert.deepEqual(
    resolveVariant({ cookieValue: null, userAgent: CHROME_UA, percent: '50', random: randomAlways(0.5) }),
    { variant: 'a', setCookie: true }
  );

  // Rollback (0) and full rollout (100) override existing cookies.
  assert.deepEqual(
    resolveVariant({ cookieValue: 'b', userAgent: CHROME_UA, percent: '0', random: randomAlways(0.1) }),
    { variant: 'a', setCookie: true }
  );
  assert.deepEqual(
    resolveVariant({ cookieValue: 'a', userAgent: CHROME_UA, percent: '0', random: randomAlways(0.9) }),
    { variant: 'a', setCookie: false }
  );
  assert.deepEqual(
    resolveVariant({ cookieValue: 'a', userAgent: CHROME_UA, percent: '100', random: randomAlways(0.9) }),
    { variant: 'b', setCookie: true }
  );
  assert.deepEqual(
    resolveVariant({ cookieValue: 'b', userAgent: CHROME_UA, percent: '100', random: randomAlways(0.1) }),
    { variant: 'b', setCookie: false }
  );

  // Missing AB_B_PERCENT falls back to the 50/50 default.
  assert.deepEqual(
    resolveVariant({ cookieValue: null, userAgent: CHROME_UA, random: randomAlways(0.4) }),
    { variant: 'b', setCookie: true }
  );
});

test('variant cookie attributes', () => {
  assert.equal(
    variantCookie('b', true),
    `ab_variant=b; Path=/; Max-Age=${AB_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax; Secure`
  );
  assert.equal(variantCookie('a', false), `ab_variant=a; Path=/; Max-Age=${AB_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax`);
});

test('A/B build: an existing cookie keeps the visitor on that variant', async () => {
  const env = abAssets();
  const res = await worker.fetch(
    new Request('https://abdhilabs.com/blog', { headers: { 'User-Agent': CHROME_UA, Cookie: 'ab_variant=b' } }),
    env
  );
  assert.equal(res.status, 200);
  assert.match(await res.text(), /B blog/);
  assert.deepEqual(env.calls, ['/__ab/b/blog']);
  assert.equal(res.headers.get('X-AB-Variant'), 'b');
  assert.equal(res.headers.get('Vary'), 'Cookie');
  assert.equal(res.headers.get('Cache-Control'), 'no-cache');
  assert.equal(res.headers.get('Set-Cookie'), null);
  assertSecurityHeaders(res);
});

test('A/B build: a new visitor gets a consistent variant and a secure cookie', async () => {
  const env = abAssets();
  const res = await worker.fetch(
    new Request('https://abdhilabs.com/blog', { headers: { 'User-Agent': CHROME_UA } }),
    env
  );
  const variant = res.headers.get('X-AB-Variant');
  assert.ok(variant === 'a' || variant === 'b');
  assert.deepEqual(env.calls, [`/__ab/${variant}/blog`]);
  assert.match(await res.text(), new RegExp(`${variant.toUpperCase()} blog`));
  assert.equal(
    res.headers.get('Set-Cookie'),
    `ab_variant=${variant}; Path=/; Max-Age=${AB_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax; Secure`
  );
  assert.equal(res.headers.get('Vary'), 'Cookie');
});

test('A/B build: local http dev cookies omit Secure so cookie jars work', async () => {
  const env = abAssets();
  const res = await worker.fetch(
    new Request('http://127.0.0.1:8787/blog', { headers: { 'User-Agent': CHROME_UA } }),
    env
  );
  assert.match(res.headers.get('Set-Cookie'), /^ab_variant=[ab]; /);
  assert.doesNotMatch(res.headers.get('Set-Cookie'), /Secure/);
});

test('A/B build: crawlers always get variant A, no cookie, even with a b cookie', async () => {
  const env = abAssets();
  for (const extra of [{}, { Cookie: 'ab_variant=b' }]) {
    const res = await worker.fetch(
      new Request('https://abdhilabs.com/blog', {
        headers: { 'User-Agent': GOOGLEBOT_UA, ...extra },
      }),
      env
    );
    assert.equal(res.status, 200);
    assert.match(await res.text(), /A blog/);
    assert.equal(res.headers.get('X-AB-Variant'), 'a');
    assert.equal(res.headers.get('Set-Cookie'), null);
  }
});

test('A/B build: unknown routes fall back to the variant root shell', async () => {
  const env = abAssets();
  const res = await worker.fetch(
    new Request('https://abdhilabs.com/reads/not-a-post', {
      headers: { 'User-Agent': CHROME_UA, Cookie: 'ab_variant=a' },
    }),
    env
  );
  assert.equal(res.status, 200);
  assert.match(await res.text(), /A home/);
  assert.deepEqual(env.calls, ['/__ab/a/reads/not-a-post', '/__ab/a']);
  assert.equal(res.headers.get('X-AB-Variant'), 'a');
});

test('canonical trailing-slash redirect keeps the query string', async () => {
  const env = abAssets();
  const res = await worker.fetch(
    new Request('https://abdhilabs.com/blog/?x=1', {
      headers: { 'User-Agent': CHROME_UA, Cookie: 'ab_variant=a' },
    }),
    env
  );
  assert.equal(res.status, 307);
  assert.equal(res.headers.get('Location'), '/blog?x=1');
  assert.deepEqual(env.calls, []);
  assertSecurityHeaders(res);
});

test('rollout bounds force A or B over an existing cookie', async () => {
  let env = { ...abAssets(), AB_B_PERCENT: '0' };
  let res = await worker.fetch(
    new Request('https://abdhilabs.com/blog', { headers: { 'User-Agent': CHROME_UA, Cookie: 'ab_variant=b' } }),
    env
  );
  assert.match(await res.text(), /A blog/);
  assert.equal(res.headers.get('X-AB-Variant'), 'a');
  assert.match(res.headers.get('Set-Cookie'), /^ab_variant=a; /);

  env = { ...abAssets(), AB_B_PERCENT: '100' };
  res = await worker.fetch(
    new Request('https://abdhilabs.com/blog', { headers: { 'User-Agent': CHROME_UA, Cookie: 'ab_variant=a' } }),
    env
  );
  assert.match(await res.text(), /B blog/);
  assert.equal(res.headers.get('X-AB-Variant'), 'b');
  assert.match(res.headers.get('Set-Cookie'), /^ab_variant=b; /);
});

test('internal /__ab paths and /api paths are not served as pages', async () => {
  const env = abAssets();
  for (const path of ['/__ab', '/__ab/a', '/__ab/a/blog', '/api/content', '/api/define']) {
    const res = await worker.fetch(new Request(`https://abdhilabs.com${path}`, { headers: { 'User-Agent': CHROME_UA } }), env);
    assert.equal(res.status, 404, path);
  }
  assert.deepEqual(env.calls, []);
});

test('single-build deploy: unknown route falls back to the legacy root shell', async () => {
  const calls = [];
  const env = {
    ASSETS: {
      fetch: async (request) => {
        const pathname = new URL(request.url).pathname;
        calls.push(pathname);
        if (pathname === '/') return page('legacy home');
        return new Response('null', { status: 404 });
      },
    },
  };
  const res = await worker.fetch(new Request('https://abdhilabs.com/reads/unknown-slug'), env);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /legacy home/);
  assert.deepEqual(calls, ['/__ab/a/reads/unknown-slug', '/__ab/a', '/']);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    assert.equal(res.headers.get(name), value, name);
  }
  assert.equal(res.headers.get('Cache-Control'), 'no-cache');
  assert.equal(res.headers.get('X-AB-Variant'), null);
  assert.equal(res.headers.get('Set-Cookie'), null);
});

test('non-GET methods pass through to assets', async () => {
  const seen = [];
  const env = {
    ASSETS: {
      fetch: async (request) => {
        seen.push(`${request.method} ${new URL(request.url).pathname}`);
        return new Response('no', { status: 405 });
      },
    },
  };
  const res = await worker.fetch(new Request('https://abdhilabs.com/blog', { method: 'POST' }), env);
  assert.equal(res.status, 405);
  assert.deepEqual(seen, ['POST /blog']);
  assertSecurityHeaders(res);
  assert.equal(res.headers.get('Cache-Control'), 'no-cache');
});
