// Cloudflare Turnstile server-side validation (Siteverify).
// The secret is a Worker secret (TURNSTILE_SECRET), never committed.

export const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const MAX_TOKEN_LENGTH = 2048;

/**
 * @param {object} opts
 * @param {string} opts.secret
 * @param {string} opts.token
 * @param {string} opts.ip
 * @param {string[] | null} opts.expectedHostnames null = skip hostname check (dev / test keys)
 * @param {string | null} opts.expectedAction null = skip action check
 * @param {typeof fetch} [opts.fetchImpl]
 * @param {number} [opts.timeoutMs]
 * @returns {Promise<{ ok: true } | { ok: false, reason: 'invalid' | 'unavailable', codes?: string[] }>}
 */
export async function verifyTurnstile({
  secret, token, ip, expectedHostnames, expectedAction, fetchImpl = fetch, timeoutMs = 3000,
}) {
  if (!token || token.length > MAX_TOKEN_LENGTH) return { ok: false, reason: 'invalid', codes: ['bad-token'] };
  let res;
  try {
    res = await fetchImpl(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: ip, idempotency_key: crypto.randomUUID() }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  if (!res.ok) return { ok: false, reason: 'unavailable' };
  let data;
  try {
    data = await res.json();
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  if (!data || data.success !== true) {
    const codes = Array.isArray(data?.['error-codes']) ? data['error-codes'] : [];
    // Our own misconfiguration (bad secret) is not the visitor's fault.
    if (codes.includes('invalid-input-secret') || codes.includes('missing-input-secret') || codes.includes('internal-error')) {
      return { ok: false, reason: 'unavailable', codes };
    }
    return { ok: false, reason: 'invalid', codes };
  }
  if (expectedHostnames && !expectedHostnames.includes(data.hostname)) {
    return { ok: false, reason: 'invalid', codes: ['hostname-mismatch'] };
  }
  if (expectedAction && data.action !== expectedAction) {
    return { ok: false, reason: 'invalid', codes: ['action-mismatch'] };
  }
  return { ok: true };
}
