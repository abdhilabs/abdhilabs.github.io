import { vi } from 'vitest';

export const ORIGIN = 'https://abdhilabs.com';
export const WARD_SENTENCE = 'She spent three nights on the surgical ward after the operation.';

export const GOOD_OUTPUT = {
  lemma: 'ward',
  partOfSpeech: 'noun',
  meaning: 'A room or section of a hospital where patients with a similar condition stay.',
  example: "He was moved to the children's ward.",
  translation: 'bangsal (rumah sakit)',
};

/** In-memory stand-in for caches.default. */
export function makeCache() {
  const store = new Map();
  return {
    store,
    match: vi.fn(async (req) => {
      const hit = store.get(req.url);
      return hit ? new Response(hit) : undefined;
    }),
    put: vi.fn(async (req, res) => {
      store.set(req.url, await res.text());
    }),
  };
}

export function makeLimiter(allow = true) {
  return { limit: vi.fn(async () => ({ success: allow })) };
}

export function makeEnv(overrides = {}) {
  return {
    AI: { run: vi.fn(async () => ({ response: JSON.stringify(GOOD_OUTPUT) })) },
    RL_BURST: makeLimiter(true),
    RL_MINUTE: makeLimiter(true),
    MODEL: '@cf/google/gemma-4-26b-a4b-it',
    ENVIRONMENT: 'production',
    ALLOWED_ORIGINS: 'https://abdhilabs.com,https://www.abdhilabs.com',
    AI_TIMEOUT_MS: '5000',
    TURNSTILE_ACTION: 'define',
    TURNSTILE_SECRET: 'test-turnstile-secret',
    SESSION_SECRET: 'test-session-secret',
    ...overrides,
  };
}

/** Mock Siteverify. Pass a body (or a function returning a Response / throwing). */
export function makeSiteverify(body = { success: true, hostname: 'abdhilabs.com', action: 'define', 'error-codes': [] }) {
  return vi.fn(async () => (typeof body === 'function' ? body() : new Response(JSON.stringify(body), { status: 200 })));
}

export function makeCtx() {
  const pending = [];
  return {
    pending,
    waitUntil: (p) => pending.push(p),
    flush: () => Promise.all(pending),
  };
}

export function defineRequest(body, {
  origin = ORIGIN, method = 'POST', contentType = 'application/json', headers = {},
  turnstile = 'turnstile-token', url = 'https://api.abdhilabs.com/define',
} = {}) {
  const h = { ...headers };
  if (turnstile) h['X-Turnstile-Token'] = turnstile;
  if (origin) h.Origin = origin;
  if (contentType) h['Content-Type'] = contentType;
  if (!('CF-Connecting-IP' in h)) h['CF-Connecting-IP'] = '203.0.113.7';
  const init = { method, headers: h };
  if (body !== undefined && method !== 'GET' && method !== 'OPTIONS') {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return new Request(url, init);
}
