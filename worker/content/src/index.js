// Content API for abdhilabs.com.
//
// Mounted at abdhilabs.com/api/content* on its own Worker so the static site
// Worker stays untouched. Posts live in D1 (binding DB). Public reads carry a
// short Cache-Control and are kept in the Cache API for a minute; writes need
// `Authorization: Bearer <CONTENT_TOKEN>` (Worker secret).
//
//   GET    /api/content/posts?type=blog|reads          list published posts
//   GET    /api/content/posts?type=...&include_drafts=true   (auth) all posts
//   GET    /api/content/posts/:type/:slug              one published post
//   GET    /api/content/posts/:type/:slug?include_drafts=true (auth) one post
//   PUT    /api/content/posts/:type/:slug              (auth) create or replace
//   DELETE /api/content/posts/:type/:slug              (auth) delete
//
// The list response includes each post's markdown body, so the site loads a
// whole section in one request.

import { authorizeRequest } from './auth.js';
import { deletePost, findExistingPost, getPost, listPosts, upsertPost } from './db.js';
import { ValidationError, isValidSlug, isValidType, POST_TYPES, validatePostPayload } from './validation.js';

const API_BASE = '/api/content';
const CACHE_TTL_MS = 60_000;
const PUBLIC_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';
const MAX_REQUEST_BYTES = 1_000_000;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
};

function json(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...headers,
    },
  });
}

function apiError(status, error, message, extra = {}, headers = {}) {
  return json({ error, message, ...extra }, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

function methodNotAllowed(allowed) {
  return apiError(405, 'method_not_allowed', `Use ${allowed.join(', ')}.`, {}, {
    Allow: allowed.join(', '),
  });
}

function parseSegments(pathname) {
  if (!pathname.startsWith(API_BASE)) return null;
  let rest = pathname.slice(API_BASE.length);
  if (rest === '' || rest === '/') return [];
  if (rest.endsWith('/')) rest = rest.slice(0, -1);
  return rest.split('/').filter(Boolean).map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  });
}

function defaultCache() {
  try {
    return typeof caches !== 'undefined' && caches.default ? caches.default : null;
  } catch {
    return null;
  }
}

async function cacheLookup(cache, keyUrl) {
  if (!cache) return null;
  try {
    const hit = await cache.match(keyUrl);
    if (!hit) return null;
    const cachedAt = Number(hit.headers.get('X-Content-Cached-At') || '0');
    if (!Number.isFinite(cachedAt) || Date.now() - cachedAt > CACHE_TTL_MS) return null;
    const headers = new Headers(hit.headers);
    headers.delete('X-Content-Cached-At');
    return new Response(hit.body, { status: hit.status, headers });
  } catch {
    return null;
  }
}

async function cacheStore(cache, ctx, keyUrl, response) {
  if (!cache) return;
  try {
    const headers = new Headers(response.headers);
    headers.set('X-Content-Cached-At', String(Date.now()));
    const stored = new Response(response.clone().body, { status: response.status, headers });
    const put = cache.put(keyUrl, stored).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(put);
    else await put;
  } catch {
    // Caching is best effort; the response is still valid without it.
  }
}

function listCacheKey(origin, type) {
  return `${origin}${API_BASE}/posts?type=${type}`;
}

function postCacheKey(origin, type, slug) {
  return `${origin}${API_BASE}/posts/${type}/${encodeURIComponent(slug)}`;
}

async function purgeKeys(keys) {
  const cache = defaultCache();
  if (!cache) return;
  await Promise.all(
    keys.map(async (key) => {
      try {
        await cache.delete(key);
      } catch {
        // ignore
      }
    })
  );
}

async function readJsonBody(request) {
  const contentType = request.headers.get('Content-Type') || '';
  if (contentType && !/^application\/json\b/i.test(contentType)) {
    return { error: apiError(415, 'unsupported_media_type', 'Send Content-Type: application/json.') };
  }
  const declaredLength = Number(request.headers.get('Content-Length') || '0');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return { error: apiError(413, 'payload_too_large', `Request body must be under ${MAX_REQUEST_BYTES} bytes.`) };
  }
  const text = await request.text();
  if (text.length > MAX_REQUEST_BYTES) {
    return { error: apiError(413, 'payload_too_large', `Request body must be under ${MAX_REQUEST_BYTES} bytes.`) };
  }
  try {
    return { value: JSON.parse(text) };
  } catch {
    return { error: apiError(400, 'invalid_json', 'Request body is not valid JSON.') };
  }
}

async function handleCollectionGet(request, env, ctx, url, origin) {
  const type = url.searchParams.get('type');
  if (!isValidType(type)) {
    return apiError(400, 'invalid_type', `type must be one of: ${POST_TYPES.join(', ')}.`);
  }
  const wantsDrafts = url.searchParams.get('include_drafts');
  let includeDrafts = false;
  if (wantsDrafts === 'true' || wantsDrafts === '1') {
    const auth = await authorizeRequest(request, env);
    if (!auth.ok) {
      return apiError(auth.status, auth.error, auth.message, {}, { 'WWW-Authenticate': 'Bearer' });
    }
    includeDrafts = true;
  }

  if (includeDrafts) {
    const posts = await listPosts(env.DB, type, { includeDrafts: true });
    return json({ posts }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const cache = defaultCache();
  const key = listCacheKey(origin, type);
  const hit = await cacheLookup(cache, key);
  if (hit) return hit;

  const posts = await listPosts(env.DB, type, { includeDrafts: false });
  const response = json({ posts }, { headers: { 'Cache-Control': PUBLIC_CACHE_CONTROL } });
  await cacheStore(cache, ctx, key, response);
  return response;
}

async function handleItemGet(request, env, ctx, url, origin, type, slug) {
  if (!isValidType(type)) {
    return apiError(400, 'invalid_type', `type must be one of: ${POST_TYPES.join(', ')}.`);
  }
  if (!isValidSlug(slug)) {
    return apiError(404, 'not_found', 'Post not found.');
  }
  const wantsDrafts = url.searchParams.get('include_drafts');
  let includeDrafts = false;
  if (wantsDrafts === 'true' || wantsDrafts === '1') {
    const auth = await authorizeRequest(request, env);
    if (!auth.ok) {
      return apiError(auth.status, auth.error, auth.message, {}, { 'WWW-Authenticate': 'Bearer' });
    }
    includeDrafts = true;
  }

  if (includeDrafts) {
    const post = await getPost(env.DB, type, slug);
    if (!post) return apiError(404, 'not_found', 'Post not found.');
    return json({ post }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const cache = defaultCache();
  const key = postCacheKey(origin, type, slug);
  const hit = await cacheLookup(cache, key);
  if (hit) return hit;

  const post = await getPost(env.DB, type, slug);
  if (!post || post.draft) {
    return apiError(404, 'not_found', 'Post not found.');
  }
  const response = json({ post }, { headers: { 'Cache-Control': PUBLIC_CACHE_CONTROL } });
  await cacheStore(cache, ctx, key, response);
  return response;
}

async function handleItemPut(request, env, origin, type, slug) {
  const auth = await authorizeRequest(request, env);
  if (!auth.ok) {
    return apiError(auth.status, auth.error, auth.message, {}, { 'WWW-Authenticate': 'Bearer' });
  }
  if (!isValidType(type)) {
    return apiError(400, 'invalid_type', `type must be one of: ${POST_TYPES.join(', ')}.`);
  }
  if (!isValidSlug(slug)) {
    return apiError(400, 'invalid_slug', 'slug must be lowercase letters, digits and single hyphens.');
  }

  const parsed = await readJsonBody(request);
  if (parsed.error) return parsed.error;

  const now = new Date();
  const existing = await findExistingPost(env.DB, type, slug);
  let post;
  try {
    post = validatePostPayload(parsed.value, {
      type,
      slug,
      now,
      existingPublishedAt: existing?.published_at || null,
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      return apiError(400, 'invalid_post', error.message, { details: error.details });
    }
    throw error;
  }

  const saved = await upsertPost(env.DB, post, now.toISOString(), existing);
  await purgeKeys([
    listCacheKey(origin, 'blog'),
    listCacheKey(origin, 'reads'),
    postCacheKey(origin, type, slug),
  ]);
  return json(
    { post: saved, created: !existing },
    { status: existing ? 200 : 201, headers: { 'Cache-Control': 'no-store' } }
  );
}

async function handleItemDelete(request, env, origin, type, slug) {
  const auth = await authorizeRequest(request, env);
  if (!auth.ok) {
    return apiError(auth.status, auth.error, auth.message, {}, { 'WWW-Authenticate': 'Bearer' });
  }
  if (!isValidType(type)) {
    return apiError(400, 'invalid_type', `type must be one of: ${POST_TYPES.join(', ')}.`);
  }
  if (!isValidSlug(slug)) {
    return apiError(404, 'not_found', 'Post not found.');
  }
  const removed = await deletePost(env.DB, type, slug);
  if (!removed) return apiError(404, 'not_found', 'Post not found.');
  await purgeKeys([
    listCacheKey(origin, 'blog'),
    listCacheKey(origin, 'reads'),
    postCacheKey(origin, type, slug),
  ]);
  return json({ deleted: true, type, slug }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function handleRequest(request, env, ctx = null) {
  const url = new URL(request.url);
  const origin = url.origin;
  const segments = parseSegments(url.pathname);
  if (segments === null) {
    return apiError(404, 'not_found', 'Not found.');
  }
  if (segments[0] !== 'posts') {
    return apiError(404, 'not_found', 'Not found.');
  }

  if (segments.length === 1) {
    if (request.method === 'GET') {
      return handleCollectionGet(request, env, ctx, url, origin);
    }
    return methodNotAllowed(['GET']);
  }

  if (segments.length === 3) {
    const [, type, slug] = segments;
    switch (request.method) {
      case 'GET':
        return handleItemGet(request, env, ctx, url, origin, type, slug);
      case 'PUT':
        return handleItemPut(request, env, origin, type, slug);
      case 'DELETE':
        return handleItemDelete(request, env, origin, type, slug);
      default:
        return methodNotAllowed(['GET', 'PUT', 'DELETE']);
    }
  }

  return apiError(404, 'not_found', 'Not found.');
}

// CORS is off unless ALLOWED_ORIGINS (comma-separated) matches the request's
// Origin header. Production serves the site and this API on the same origin,
// so no browser crosses origins there; local dev can add its dev-server origin.
function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return '';
  const list = String(env?.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return list.includes(origin) ? origin : '';
}

function withCors(origin, response) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Vary', 'Origin');
  return new Response(response.body, { status: response.status, headers });
}

function preflight(origin) {
  const headers = { 'Cache-Control': 'no-store' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, PUT, DELETE, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    headers['Access-Control-Max-Age'] = '600';
    headers.Vary = 'Origin';
  }
  return new Response(null, { status: 204, headers });
}

export default {
  async fetch(request, env, ctx) {
    const origin = allowedOrigin(request, env);
    if (request.method === 'OPTIONS') {
      return preflight(origin);
    }
    try {
      const response = await handleRequest(request, env, ctx);
      return withCors(origin, response);
    } catch (error) {
      console.error('content worker error', error && error.message);
      return withCors(origin, apiError(500, 'internal_error', 'Something went wrong.'));
    }
  },
};
