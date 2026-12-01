import { describe, expect, it } from 'vitest';
import { handleRequest } from '../src/index.js';
import {
  GOOD_OUTPUT, ORIGIN, WARD_SENTENCE, defineRequest, makeCache, makeCtx, makeEnv, makeLimiter, makeSiteverify,
} from './helpers.js';

const BODY = { v: 1, word: 'ward', sentence: WARD_SENTENCE };

async function call(req, env = makeEnv(), cache = makeCache(), ctx = makeCtx(), fetchImpl = makeSiteverify()) {
  const res = await handleRequest(req, env, ctx, { cache, fetchImpl });
  await ctx.flush();
  const text = await res.text();
  return { res, body: text ? JSON.parse(text) : null, env, cache, ctx };
}

describe('happy path', () => {
  it('returns the contract shape with CORS headers', async () => {
    const { res, body } = await call(defineRequest(BODY));
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(res.headers.get('Vary')).toBe('Origin');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(body).toEqual({
      v: 1, source: 'llm', model: '@cf/google/gemma-4-26b-a4b-it', word: 'ward', cached: false, ...GOOD_OUTPUT,
    });
    expect(Object.keys(body)).not.toContain('meaningId');
  });
});

describe('CORS / Origin', () => {
  it('answers preflight for an allowed origin', async () => {
    const res = await handleRequest(defineRequest(undefined, { method: 'OPTIONS', contentType: null }), makeEnv(), makeCtx(), { cache: makeCache() });
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
    expect(res.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type, X-Turnstile-Token, X-Define-Session');
    expect(res.headers.get('Access-Control-Expose-Headers')).toContain('X-Define-Session');
    expect(res.headers.get('Access-Control-Max-Age')).toBe('86400');
  });

  it('allows www', async () => {
    const { res } = await call(defineRequest(BODY, { origin: 'https://www.abdhilabs.com' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://www.abdhilabs.com');
  });

  it.each([
    ['other site', 'https://evil.example'],
    ['lookalike', 'https://abdhilabs.com.evil.example'],
    ['http scheme', 'http://abdhilabs.com'],
    ['missing', null],
    ['localhost in production', 'http://localhost:3000'],
  ])('rejects %s with 403 and never calls the model', async (_n, origin) => {
    const env = makeEnv();
    const { res, body } = await call(defineRequest(BODY, { origin }), env);
    expect(res.status).toBe(403);
    expect(body.error).toBe('origin_not_allowed');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(env.AI.run).not.toHaveBeenCalled();
  });

  it('rejects preflight from a disallowed origin', async () => {
    const res = await handleRequest(defineRequest(undefined, { method: 'OPTIONS', origin: 'https://evil.example', contentType: null }), makeEnv(), makeCtx(), {});
    expect(res.status).toBe(403);
  });

  it('allows same-origin requests (path route such as abdhilabs.com/api/define)', async () => {
    const env = makeEnv({ ALLOWED_ORIGINS: 'https://example.org' });
    const { res } = await call(defineRequest(BODY, { url: 'https://abdhilabs.com/api/define', origin: 'https://abdhilabs.com' }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://abdhilabs.com');
  });

  it('can turn same-origin off', async () => {
    const env = makeEnv({ ALLOWED_ORIGINS: 'https://example.org', ALLOW_SAME_ORIGIN: 'false' });
    const { res } = await call(defineRequest(BODY, { url: 'https://abdhilabs.com/api/define', origin: 'https://abdhilabs.com' }), env);
    expect(res.status).toBe(403);
  });

  it('allows localhost only when ENVIRONMENT=dev', async () => {
    const env = makeEnv({ ENVIRONMENT: 'dev' });
    const { res } = await call(defineRequest(BODY, { origin: 'http://localhost:3000' }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');
  });
});

describe('request validation', () => {
  it('404s other paths', async () => {
    const res = await handleRequest(new Request('https://api.abdhilabs.com/', { headers: { Origin: ORIGIN } }), makeEnv(), makeCtx(), {});
    expect(res.status).toBe(404);
  });

  it('accepts /api/define and respects DEFINE_PATHS', async () => {
    const ok = await call(defineRequest(BODY, { url: 'https://api.abdhilabs.com/api/define' }));
    expect(ok.res.status).toBe(200);
    const only = makeEnv({ DEFINE_PATHS: '/api/define' });
    const res = await handleRequest(defineRequest(BODY), only, makeCtx(), { cache: makeCache(), fetchImpl: makeSiteverify() });
    expect(res.status).toBe(404);
  });

  it('405s GET', async () => {
    const { res, body } = await call(defineRequest(undefined, { method: 'GET', contentType: null }));
    expect(res.status).toBe(405);
    expect(body.error).toBe('method_not_allowed');
    expect(res.headers.get('Allow')).toBe('POST, OPTIONS');
  });

  it('415s non-JSON content type', async () => {
    const { res, body } = await call(defineRequest('word=ward', { contentType: 'text/plain' }));
    expect(res.status).toBe(415);
    expect(body.error).toBe('unsupported_media_type');
  });

  it('413s bodies over 2 KB', async () => {
    const { res, body } = await call(defineRequest({ ...BODY, pad: 'x'.repeat(2100) }));
    expect(res.status).toBe(413);
    expect(body.error).toBe('payload_too_large');
  });

  it('400s invalid JSON', async () => {
    const { res, body } = await call(defineRequest('{not json'));
    expect(res.status).toBe(400);
    expect(body.error).toBe('invalid_input');
  });

  it('400s a word that is not in the sentence, without calling the model', async () => {
    const env = makeEnv();
    const { res, body } = await call(defineRequest({ ...BODY, word: 'hospital' }), env);
    expect(res.status).toBe(400);
    expect(body).toMatchObject({ v: 1, error: 'invalid_input' });
    expect(env.AI.run).not.toHaveBeenCalled();
  });
});

describe('rate limiting', () => {
  it('429s with Retry-After when the burst limiter says no', async () => {
    const env = makeEnv({ RL_BURST: makeLimiter(false) });
    const { res, body } = await call(defineRequest(BODY), env);
    expect(res.status).toBe(429);
    expect(body.error).toBe('rate_limited');
    expect(res.headers.get('Retry-After')).toBe('10');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(env.AI.run).not.toHaveBeenCalled();
  });

  it('429s with Retry-After 60 when the minute limiter says no', async () => {
    const env = makeEnv({ RL_MINUTE: makeLimiter(false) });
    const { res } = await call(defineRequest(BODY), env);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('60');
  });

  it('keys limits by client IP', async () => {
    const env = makeEnv();
    await call(defineRequest(BODY, { headers: { 'CF-Connecting-IP': '198.51.100.9' } }), env);
    expect(env.RL_BURST.limit).toHaveBeenCalledWith({ key: 'ip:198.51.100.9' });
    expect(env.RL_MINUTE.limit).toHaveBeenCalledWith({ key: 'ip:198.51.100.9' });
  });

  it('does not rate-limit cache hits (with a valid session)', async () => {
    const cache = makeCache();
    const first = await call(defineRequest(BODY), makeEnv(), cache);
    const session = first.res.headers.get('X-Define-Session');
    const blocked = makeEnv({ RL_BURST: makeLimiter(false), RL_MINUTE: makeLimiter(false) });
    const { res, body } = await call(defineRequest(BODY, { turnstile: null, headers: { 'X-Define-Session': session } }), blocked, cache);
    expect(res.status).toBe(200);
    expect(body.cached).toBe(true);
    expect(blocked.RL_BURST.limit).not.toHaveBeenCalled();
  });
});

describe('caching', () => {
  it('stores a 200 and serves the second identical lookup from cache', async () => {
    const cache = makeCache();
    const env = makeEnv();
    const first = await call(defineRequest(BODY), env, cache);
    expect(first.body.cached).toBe(false);
    expect(cache.put).toHaveBeenCalledTimes(1);
    const second = await call(defineRequest({ ...BODY, word: 'Ward' }), env, cache);
    expect(second.res.status).toBe(200);
    expect(second.body.cached).toBe(true);
    expect(second.body.translation).toBe(GOOD_OUTPUT.translation);
    expect(env.AI.run).toHaveBeenCalledTimes(1);
  });

  it('uses a different entry for a different sentence', async () => {
    const cache = makeCache();
    const env = makeEnv();
    await call(defineRequest(BODY), env, cache);
    await call(defineRequest({ v: 1, word: 'ward', sentence: 'The ward of the court was a child.' }), env, cache);
    expect(env.AI.run).toHaveBeenCalledTimes(2);
    expect(cache.store.size).toBe(2);
  });

  it('caches with a 30-day max-age and never caches errors', async () => {
    const cache = makeCache();
    await call(defineRequest(BODY), makeEnv(), cache);
    const putRes = cache.put.mock.calls[0][1];
    expect(putRes.headers.get('Cache-Control')).toBe('public, max-age=2592000');

    const cache2 = makeCache();
    await call(defineRequest(BODY), makeEnv({ AI: { run: async () => ({ response: 'nope' }) } }), cache2);
    expect(cache2.put).not.toHaveBeenCalled();
  });

  it('still answers when the cache throws', async () => {
    const broken = { match: async () => { throw new Error('x'); }, put: async () => { throw new Error('y'); } };
    const { res } = await call(defineRequest(BODY), makeEnv(), broken);
    expect(res.status).toBe(200);
  });
});

describe('model failures', () => {
  it('502s on unparseable model output', async () => {
    const env = makeEnv({ AI: { run: async () => ({ response: 'Sorry, I cannot help.' }) } });
    const { res, body } = await call(defineRequest(BODY), env);
    expect(res.status).toBe(502);
    expect(body.error).toBe('bad_model_output');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  });

  it('504s when the model exceeds the timeout', async () => {
    const env = makeEnv({ AI_TIMEOUT_MS: '30', AI: { run: () => new Promise(() => {}) } });
    const { res, body } = await call(defineRequest(BODY), env);
    expect(res.status).toBe(504);
    expect(body.error).toBe('model_timeout');
  });

  it('503s when Workers AI errors (e.g. free allocation used up)', async () => {
    const env = makeEnv({ AI: { run: async () => { throw new Error('daily allocation exceeded'); } } });
    const { res, body } = await call(defineRequest(BODY), env);
    expect(res.status).toBe(503);
    expect(body.error).toBe('model_unavailable');
  });

  it('does not retry the model on bad output', async () => {
    let n = 0;
    const env = makeEnv({ AI: { run: async () => { n++; return { response: '???' }; } } });
    await call(defineRequest(BODY), env);
    expect(n).toBe(1);
  });
});

describe('Turnstile + session', () => {
  it('401s without a Turnstile token or session, before any model call', async () => {
    const env = makeEnv();
    const fetchImpl = makeSiteverify();
    const { res, body } = await call(defineRequest(BODY, { turnstile: null }), env, makeCache(), makeCtx(), fetchImpl);
    expect(res.status).toBe(401);
    expect(body.error).toBe('turnstile_required');
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(env.AI.run).not.toHaveBeenCalled();
  });

  it('verifies the token with siteverify (secret, token, ip) and issues a session', async () => {
    const fetchImpl = makeSiteverify();
    const { res } = await call(defineRequest(BODY, { headers: { 'CF-Connecting-IP': '198.51.100.20' } }), makeEnv(), makeCache(), makeCtx(), fetchImpl);
    expect(res.status).toBe(200);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    const sent = JSON.parse(init.body);
    expect(sent).toMatchObject({ secret: 'test-turnstile-secret', response: 'turnstile-token', remoteip: '198.51.100.20' });
    expect(sent.idempotency_key).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers.get('X-Define-Session')).toMatch(/^[\w-]+\.[\w-]+$/);
    expect(Number(res.headers.get('X-Define-Session-Exp'))).toBeGreaterThan(Date.now() / 1000);
  });

  it('accepts the session on the next tap without calling siteverify again', async () => {
    const env = makeEnv();
    const first = await call(defineRequest(BODY), env);
    const session = first.res.headers.get('X-Define-Session');
    const fetchImpl = makeSiteverify();
    const { res } = await call(
      defineRequest({ v: 1, word: 'nights', sentence: WARD_SENTENCE }, { turnstile: null, headers: { 'X-Define-Session': session } }),
      env, makeCache(), makeCtx(), fetchImpl,
    );
    expect(res.status).toBe(200);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(res.headers.get('X-Define-Session')).toBeNull();
  });

  it('rejects a session from another IP, a tampered session, and an expired one', async () => {
    const env = makeEnv();
    const first = await call(defineRequest(BODY), env);
    const session = first.res.headers.get('X-Define-Session');
    const otherIp = await call(defineRequest(BODY, { turnstile: null, headers: { 'X-Define-Session': session, 'CF-Connecting-IP': '192.0.2.99' } }), env);
    expect(otherIp.res.status).toBe(401);
    const tampered = await call(defineRequest(BODY, { turnstile: null, headers: { 'X-Define-Session': `${session}x` } }), env);
    expect(tampered.res.status).toBe(401);
    const later = await handleRequest(
      defineRequest(BODY, { turnstile: null, headers: { 'X-Define-Session': session } }),
      env, makeCtx(), { cache: makeCache(), fetchImpl: makeSiteverify(), now: Math.floor(Date.now() / 1000) + 31 * 60 },
    );
    expect(later.status).toBe(401);
  });

  it('rejects a session signed with another secret', async () => {
    const first = await call(defineRequest(BODY), makeEnv({ SESSION_SECRET: 'old-secret' }));
    const session = first.res.headers.get('X-Define-Session');
    const { res } = await call(defineRequest(BODY, { turnstile: null, headers: { 'X-Define-Session': session } }), makeEnv());
    expect(res.status).toBe(401);
  });

  it.each([
    ['failed challenge', { success: false, 'error-codes': ['invalid-input-response'] }],
    ['replayed token', { success: false, 'error-codes': ['timeout-or-duplicate'] }],
    ['wrong hostname', { success: true, hostname: 'evil.example', action: 'define' }],
    ['wrong action', { success: true, hostname: 'abdhilabs.com', action: 'login' }],
  ])('403s on %s', async (_n, verdict) => {
    const env = makeEnv();
    const { res, body } = await call(defineRequest(BODY), env, makeCache(), makeCtx(), makeSiteverify(verdict));
    expect(res.status).toBe(403);
    expect(body.error).toBe('turnstile_failed');
    expect(env.AI.run).not.toHaveBeenCalled();
  });

  it('503s when siteverify is down or our secret is wrong', async () => {
    const down = makeSiteverify(() => { throw new TypeError('network'); });
    const a = await call(defineRequest(BODY), makeEnv(), makeCache(), makeCtx(), down);
    expect(a.res.status).toBe(503);
    expect(a.body.error).toBe('turnstile_unavailable');
    const badSecret = makeSiteverify({ success: false, 'error-codes': ['invalid-input-secret'] });
    const b = await call(defineRequest(BODY), makeEnv(), makeCache(), makeCtx(), badSecret);
    expect(b.body.error).toBe('turnstile_unavailable');
  });

  it('rejects oversized tokens without calling siteverify', async () => {
    const fetchImpl = makeSiteverify();
    const { res } = await call(defineRequest(BODY, { turnstile: 'x'.repeat(2049) }), makeEnv(), makeCache(), makeCtx(), fetchImpl);
    expect(res.status).toBe(403);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('rate-limits verification attempts per IP', async () => {
    const env = makeEnv({ RL_BURST: makeLimiter(false) });
    const fetchImpl = makeSiteverify();
    const { res } = await call(defineRequest(BODY), env, makeCache(), makeCtx(), fetchImpl);
    expect(res.status).toBe(429);
    expect(env.RL_BURST.limit).toHaveBeenCalledWith({ key: 'verify:203.0.113.7' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('fails closed (503 misconfigured) in production when secrets are missing', async () => {
    const { res, body } = await call(defineRequest(BODY), makeEnv({ TURNSTILE_SECRET: undefined }));
    expect(res.status).toBe(503);
    expect(body.error).toBe('misconfigured');
  });

  it('ignores TURNSTILE_MODE=off in production', async () => {
    const { res } = await call(defineRequest(BODY, { turnstile: null }), makeEnv({ TURNSTILE_MODE: 'off' }));
    expect(res.status).toBe(401);
  });

  it('allows TURNSTILE_MODE=off only in dev', async () => {
    const env = makeEnv({ ENVIRONMENT: 'dev', TURNSTILE_MODE: 'off', TURNSTILE_SECRET: undefined, SESSION_SECRET: undefined });
    const { res } = await call(defineRequest(BODY, { turnstile: null, origin: 'http://localhost:3000' }), env);
    expect(res.status).toBe(200);
  });

  it('dev skips hostname/action checks so Cloudflare test keys work', async () => {
    const env = makeEnv({ ENVIRONMENT: 'dev' });
    const testKeyVerdict = makeSiteverify({ success: true, hostname: 'example.com', 'error-codes': [] });
    const { res } = await call(defineRequest(BODY, { origin: 'http://localhost:3000' }), env, makeCache(), makeCtx(), testKeyVerdict);
    expect(res.status).toBe(200);
  });
});
