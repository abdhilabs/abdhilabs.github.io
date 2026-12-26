// Bearer-token auth for write endpoints and draft reads.
// The token lives in the CONTENT_TOKEN Worker secret (never in the repo).

const encoder = new TextEncoder();

async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

// Compare digests so neither the token value nor its length leaks through timing.
export async function constantTimeEqual(provided, expected) {
  const [left, right] = await Promise.all([sha256(String(provided)), sha256(String(expected))]);
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

export function bearerToken(request) {
  const header = request.headers.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : '';
}

/**
 * Returns { ok: true } when the request carries the configured token, or
 * { ok: false, status, error, message } to send back. A missing server secret
 * fails closed with 503 instead of accepting an empty token.
 */
export async function authorizeRequest(request, env) {
  const expected = typeof env?.CONTENT_TOKEN === 'string' ? env.CONTENT_TOKEN.trim() : '';
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: 'content_token_not_configured',
      message: 'Write access is not configured on this Worker.',
    };
  }
  const provided = bearerToken(request);
  if (!provided) {
    return {
      ok: false,
      status: 401,
      error: 'unauthorized',
      message: 'Missing bearer token.',
    };
  }
  const matches = await constantTimeEqual(provided, expected);
  if (!matches) {
    return {
      ok: false,
      status: 401,
      error: 'unauthorized',
      message: 'Invalid bearer token.',
    };
  }
  return { ok: true };
}
