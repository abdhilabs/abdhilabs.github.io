// abdhilabs-define: tap-to-define Worker.
// POST <path>/define { v: 1, word, sentence } -> in-context meaning + Indonesian translation.
// Route-agnostic: the hostname/route lives in wrangler.toml, accepted paths in DEFINE_PATHS.
// See README.md for the contract and deploy notes.

import { MAX_BODY_BYTES, validateInput } from './validate.js';
import {
  BadModelOutputError, ModelTimeoutError, callModel, parseModelOutput,
} from './model.js';
import { cacheGet, cacheKey, cachePut, cacheRequest } from './cache.js';
import {
  SESSION_EXP_HEADER, SESSION_HEADER, TURNSTILE_HEADER,
  allowedHostnames, corsHeaders, error, isAllowedOrigin, json,
} from './http.js';
import { DEFAULT_SESSION_TTL_SECONDS, issueSession, verifySession } from './session.js';
import { verifyTurnstile } from './turnstile.js';

export const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const DEFAULT_TIMEOUT_MS = 9000;
export const DEFAULT_PATHS = ['/define', '/api/define'];

/**
 * @typedef {{ limit: (o: { key: string }) => Promise<{ success: boolean }> }} RateLimit
 * @typedef {object} Env
 * @property {{ run: Function }} AI
 * @property {RateLimit} [RL_BURST]
 * @property {RateLimit} [RL_MINUTE]
 * @property {string} [MODEL]
 * @property {string} [ENVIRONMENT]        "production" | "dev"
 * @property {string} [ALLOWED_ORIGINS]    comma-separated
 * @property {string} [ALLOW_SAME_ORIGIN]  "false" to disable
 * @property {string} [DEFINE_PATHS]       comma-separated, default "/define,/api/define"
 * @property {string} [AI_TIMEOUT_MS]
 * @property {string} [TURNSTILE_MODE]     "on" (default) | "off" (honoured only when ENVIRONMENT=dev)
 * @property {string} [TURNSTILE_ACTION]   expected widget action, e.g. "define"
 * @property {string} [TURNSTILE_SECRET]   Worker secret
 * @property {string} [SESSION_SECRET]     Worker secret (HMAC key for session tokens)
 * @property {string} [SESSION_TTL_SECONDS]
 */

/** @param {Env} env @param {string} key */
async function checkRateLimit(env, key) {
  if (env.RL_BURST) {
    const { success } = await env.RL_BURST.limit({ key });
    if (!success) return { ok: false, retryAfter: 10 };
  }
  if (env.RL_MINUTE) {
    const { success } = await env.RL_MINUTE.limit({ key });
    if (!success) return { ok: false, retryAfter: 60 };
  }
  return { ok: true, retryAfter: 0 };
}

/** @param {Env} env */
function definePaths(env) {
  const list = (env.DEFINE_PATHS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_PATHS;
}

/**
 * @param {Request} request
 * @param {Env} env
 * @param {{ waitUntil: (p: Promise<unknown>) => void }} ctx
 * @param {{ cache?: Cache, fetchImpl?: typeof fetch, now?: number }} [deps] injectable for tests
 */
export async function handleRequest(request, env, ctx, deps = {}) {
  const url = new URL(request.url);
  const originHeader = request.headers.get('Origin');
  const allowed = isAllowedOrigin(originHeader, env, url.origin) ? originHeader : null;
  const isDev = env.ENVIRONMENT === 'dev';

  if (!definePaths(env).includes(url.pathname)) {
    return error(404, 'not_found', 'Not found.', allowed);
  }

  if (request.method === 'OPTIONS') {
    if (!allowed) return error(403, 'origin_not_allowed', 'Origin not allowed.', null);
    return new Response(null, { status: 204, headers: corsHeaders(allowed) });
  }

  if (request.method !== 'POST') {
    return error(405, 'method_not_allowed', 'Use POST.', allowed, { Allow: 'POST, OPTIONS' });
  }

  if (!allowed) return error(403, 'origin_not_allowed', 'Origin not allowed.', null);

  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return error(415, 'unsupported_media_type', 'Content-Type must be application/json.', allowed);
  }

  const declared = Number(request.headers.get('Content-Length') || '0');
  if (declared > MAX_BODY_BYTES) {
    return error(413, 'payload_too_large', `Body must be at most ${MAX_BODY_BYTES} bytes.`, allowed);
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return error(413, 'payload_too_large', `Body must be at most ${MAX_BODY_BYTES} bytes.`, allowed);
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return error(400, 'invalid_input', 'Body is not valid JSON.', allowed);
  }
  const input = validateInput(body);
  if (!input.ok) return error(400, 'invalid_input', input.message, allowed);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

  // --- Abuse gate: signed session, else Turnstile ---------------------------
  /** @type {Record<string, string>} */
  const sessionHeaders = {};
  const turnstileOff = isDev && env.TURNSTILE_MODE === 'off';
  if (!turnstileOff) {
    if (!env.TURNSTILE_SECRET || !env.SESSION_SECRET) {
      return error(503, 'misconfigured', 'Lookup is temporarily unavailable.', allowed);
    }
    const now = deps.now ?? Math.floor(Date.now() / 1000);
    const hasSession = await verifySession(env.SESSION_SECRET, request.headers.get(SESSION_HEADER), ip, now);
    if (!hasSession) {
      const token = request.headers.get(TURNSTILE_HEADER);
      if (!token) return error(401, 'turnstile_required', 'Verification required.', allowed);
      const rl = await checkRateLimit(env, `verify:${ip}`);
      if (!rl.ok) {
        return error(429, 'rate_limited', 'Too many lookups, try again shortly.', allowed, { 'Retry-After': String(rl.retryAfter) });
      }
      const result = await verifyTurnstile({
        secret: env.TURNSTILE_SECRET,
        token,
        ip,
        // Cloudflare's test secret keys report hostname "example.com" and no action,
        // so the dev environment skips these two checks.
        expectedHostnames: isDev ? null : allowedHostnames(env, url.origin),
        expectedAction: isDev ? null : (env.TURNSTILE_ACTION || null),
        fetchImpl: deps.fetchImpl,
      });
      if (!result.ok) {
        return result.reason === 'unavailable'
          ? error(503, 'turnstile_unavailable', 'Verification is temporarily unavailable.', allowed)
          : error(403, 'turnstile_failed', 'Verification failed.', allowed);
      }
      const ttl = Number(env.SESSION_TTL_SECONDS) > 0 ? Number(env.SESSION_TTL_SECONDS) : DEFAULT_SESSION_TTL_SECONDS;
      const session = await issueSession(env.SESSION_SECRET, ip, ttl, now);
      sessionHeaders[SESSION_HEADER] = session.token;
      sessionHeaders[SESSION_EXP_HEADER] = String(session.exp);
    }
  }

  // --- Cache ----------------------------------------------------------------
  const model = env.MODEL || DEFAULT_MODEL;
  const cache = deps.cache ?? (typeof caches !== 'undefined' ? /** @type {any} */ (caches).default : undefined);
  const key = await cacheKey(model, input.word, input.sentence);
  const cacheReq = cacheRequest(url.origin, key);

  const hit = await cacheGet(cache, cacheReq);
  if (hit) return json(200, { ...hit, cached: true }, allowed, sessionHeaders);

  // --- Rate limit (cache misses only) ---------------------------------------
  const rl = await checkRateLimit(env, `ip:${ip}`);
  if (!rl.ok) {
    return error(429, 'rate_limited', 'Too many lookups, try again shortly.', allowed, {
      'Retry-After': String(rl.retryAfter),
      ...sessionHeaders,
    });
  }

  // --- Model ----------------------------------------------------------------
  const timeoutMs = Number(env.AI_TIMEOUT_MS) > 0 ? Number(env.AI_TIMEOUT_MS) : DEFAULT_TIMEOUT_MS;
  let fields;
  try {
    const result = await callModel(env.AI, model, input.word, input.sentence, timeoutMs);
    fields = parseModelOutput(result);
  } catch (err) {
    if (err instanceof ModelTimeoutError) {
      return error(504, 'model_timeout', 'The model took too long.', allowed, sessionHeaders);
    }
    if (err instanceof BadModelOutputError) {
      // Shape only (types, keys, finish reason, token counts), never model text.
      console.log(JSON.stringify({ event: 'bad_model_output', reason: err.message, shape: err.shape }));
      return error(502, 'bad_model_output', 'The model returned an unusable answer.', allowed, sessionHeaders);
    }
    return error(503, 'model_unavailable', 'The model is unavailable right now.', allowed, sessionHeaders);
  }

  const data = {
    v: 1,
    source: 'llm',
    model,
    word: input.word,
    ...fields,
  };
  ctx.waitUntil(cachePut(cache, cacheReq, data));
  return json(200, { ...data, cached: false }, allowed, sessionHeaders);
}

export default {
  /** @param {Request} request @param {Env} env @param {ExecutionContext} ctx */
  async fetch(request, env, ctx) {
    const started = Date.now();
    const res = await handleRequest(request, env, ctx);
    // Status and latency only. Never log the word, sentence, tokens or IP.
    let code;
    if (!res.ok) code = await res.clone().json().then((b) => b && b.error, () => undefined);
    console.log(JSON.stringify({ status: res.status, ms: Date.now() - started, ...(code ? { error: code } : {}) }));
    return res;
  },
};
