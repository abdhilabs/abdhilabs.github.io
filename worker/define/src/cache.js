// Cache key + Cache API helpers. Key = version + model + lowercased word + sha256(sentence).

export const CACHE_VERSION = 'v1';
export const CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

/** @param {string} text */
export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * @param {string} model
 * @param {string} word normalized
 * @param {string} sentence normalized
 */
export async function cacheKey(model, word, sentence) {
  const hash = (await sha256Hex(sentence.toLowerCase())).slice(0, 32);
  return `define:${CACHE_VERSION}:${model}:${word.toLowerCase()}:${hash}`;
}

/**
 * Synthetic GET URL used as the Cache API key. Only reachable through the cache,
 * the Worker never serves this path.
 * @param {string} origin e.g. https://api.abdhilabs.com
 * @param {string} key
 */
export function cacheRequest(origin, key) {
  return new Request(`${origin}/__define-cache/${encodeURIComponent(key)}`, { method: 'GET' });
}

/** @param {Cache | undefined} cache @param {Request} req */
export async function cacheGet(cache, req) {
  if (!cache) return null;
  try {
    const hit = await cache.match(req);
    if (!hit) return null;
    return await hit.json();
  } catch {
    return null;
  }
}

/** @param {Cache | undefined} cache @param {Request} req @param {object} data */
export async function cachePut(cache, req, data) {
  if (!cache) return;
  try {
    await cache.put(req, new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
      },
    }));
  } catch {
    // Cache is best effort.
  }
}
