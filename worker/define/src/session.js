// Short-lived signed session token issued after a successful Turnstile verify,
// so a reader does not need a fresh Turnstile token for every tap.
//
// Format: base64url(JSON payload) + "." + base64url(HMAC-SHA256(payload, SESSION_SECRET))
// Payload: { v: 1, exp: <unix seconds>, ip: <first 16 hex of sha256(client IP)> }
// Bound to the client IP so a leaked token is only usable from the same address
// (and still subject to the per-IP rate limit). Stateless: no KV/DO needed.

export const DEFAULT_SESSION_TTL_SECONDS = 30 * 60;

const enc = new TextEncoder();

/** @param {ArrayBuffer | Uint8Array} buf */
function b64url(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} s */
function fromB64url(s) {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** @param {string} secret */
async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** @param {string} ip */
export async function ipTag(ip) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(`define-ip:${ip}`));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * @param {string} secret
 * @param {string} ip
 * @param {number} ttlSeconds
 * @param {number} [now] unix seconds
 */
export async function issueSession(secret, ip, ttlSeconds, now = Math.floor(Date.now() / 1000)) {
  const exp = now + ttlSeconds;
  const payload = b64url(enc.encode(JSON.stringify({ v: 1, exp, ip: await ipTag(ip) })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return { token: `${payload}.${b64url(sig)}`, exp };
}

/**
 * @param {string} secret
 * @param {string | null} token
 * @param {string} ip
 * @param {number} [now]
 * @returns {Promise<boolean>}
 */
export async function verifySession(secret, token, ip, now = Math.floor(Date.now() / 1000)) {
  if (!secret || !token || token.length > 512) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(sig), enc.encode(payload));
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    if (data.v !== 1 || typeof data.exp !== 'number' || data.exp <= now) return false;
    return data.ip === (await ipTag(ip));
  } catch {
    return false;
  }
}
