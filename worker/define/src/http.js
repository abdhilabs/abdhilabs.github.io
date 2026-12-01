// CORS and JSON response helpers.

export const PROD_ORIGINS = ['https://abdhilabs.com', 'https://www.abdhilabs.com'];
export const DEV_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];

/** @param {{ ENVIRONMENT?: string, ALLOWED_ORIGINS?: string }} env */
export function allowedOrigins(env) {
  const configured = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const base = configured.length ? configured : PROD_ORIGINS;
  return env.ENVIRONMENT === 'dev' ? [...base, ...DEV_ORIGINS] : base;
}

/**
 * Origin must be on the allowlist, or (unless ALLOW_SAME_ORIGIN = "false") equal to
 * the Worker's own origin. Same-origin lets the Worker run behind a path route such
 * as https://abdhilabs.com/api/define without config changes. Browsers send Origin
 * on every POST, including same-origin ones.
 * @param {string | null} origin
 * @param {{ ENVIRONMENT?: string, ALLOWED_ORIGINS?: string, ALLOW_SAME_ORIGIN?: string }} env
 * @param {string} [selfOrigin] origin of the request URL
 */
export function isAllowedOrigin(origin, env, selfOrigin) {
  if (!origin) return false;
  if (allowedOrigins(env).includes(origin)) return true;
  return env.ALLOW_SAME_ORIGIN !== 'false' && !!selfOrigin && origin === selfOrigin;
}

/** Hostnames Turnstile tokens may be issued for (from the allowlist + self). */
export function allowedHostnames(env, selfOrigin) {
  const list = [...allowedOrigins(env), ...(selfOrigin ? [selfOrigin] : [])];
  return [...new Set(list.map((o) => {
    try { return new URL(o).hostname; } catch { return null; }
  }).filter(Boolean))];
}

export const SESSION_HEADER = 'X-Define-Session';
export const SESSION_EXP_HEADER = 'X-Define-Session-Exp';
export const TURNSTILE_HEADER = 'X-Turnstile-Token';

/** @param {string | null} origin allowed origin or null */
export function corsHeaders(origin) {
  /** @type {Record<string, string>} */
  const h = { Vary: 'Origin' };
  if (origin) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type, X-Turnstile-Token, X-Define-Session';
    h['Access-Control-Expose-Headers'] = 'X-Define-Session, X-Define-Session-Exp, Retry-After';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}

/**
 * @param {number} status
 * @param {object} body
 * @param {string | null} origin allowed origin or null
 * @param {Record<string, string>} [extra]
 */
export function json(status, body, origin, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders(origin),
      ...extra,
    },
  });
}

/** @param {number} status @param {string} code @param {string} message @param {string|null} origin @param {Record<string,string>} [extra] */
export function error(status, code, message, origin, extra) {
  return json(status, { v: 1, error: code, message }, origin, extra);
}
