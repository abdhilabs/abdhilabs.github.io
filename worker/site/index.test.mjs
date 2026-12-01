import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { isMissingFile, SECURITY_HEADERS } from './index.js';

test('file-like and /static paths are missing files', () => {
  for (const p of ['/static/js/main.deadbeef.js', '/static/x', '/favicon.png', '/wp-login.php', '/api/define', '/reads/a.b']) {
    assert.equal(isMissingFile(p), true, p);
  }
  for (const p of ['/', '/blog', '/reads/some-slug', '/projects/']) {
    assert.equal(isMissingFile(p), false, p);
  }
});

test('missing static file returns 404 with security headers', async () => {
  const env = { ASSETS: { fetch: () => { throw new Error('should not be called'); } } };
  const res = await worker.fetch(new Request('https://abdhilabs.com/static/js/nope.js'), env);
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
});

test('unknown route falls through to assets with headers', async () => {
  let seen;
  const env = {
    ASSETS: {
      fetch: async (req) => {
        seen = new URL(req.url).pathname;
        return new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      },
    },
  };
  const res = await worker.fetch(new Request('https://abdhilabs.com/reads/unknown-slug'), env);
  assert.equal(seen, '/reads/unknown-slug');
  assert.equal(res.status, 200);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    assert.equal(res.headers.get(name), value, name);
  }
  assert.equal(res.headers.get('Cache-Control'), 'no-cache');
});
