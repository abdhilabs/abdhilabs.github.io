// Loads section posts (blog / reads) from the content API, with the repo's
// static posts.json + markdown files as the fallback when the API is
// unreachable or returns something unexpected.
import {
  calculateReadingTime,
  generateSlug,
  getYear,
  isAgentAuthor,
  parseDate,
  parseFrontmatter,
  todayDateString,
} from './blogUtils';

export const DEFAULT_API_BASE = '/api/content';
export const API_TIMEOUT_MS = 8000;

export const contentApiBase = () =>
  (process.env.REACT_APP_CONTENT_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, '');

export const sortPostsNewestFirst = (posts) =>
  [...posts].sort((a, b) => parseDate(b.date) - parseDate(a.date));

// Shape one API post into the post object the pages already render.
export const apiPostToPost = (apiPost) => {
  if (!apiPost || typeof apiPost !== 'object') {
    throw new Error('Content API returned a malformed post');
  }
  if (typeof apiPost.slug !== 'string' || !apiPost.slug) {
    throw new Error('Content API post is missing a slug');
  }
  if (typeof apiPost.body !== 'string') {
    throw new Error(`Content API post ${apiPost.slug} is missing its body`);
  }
  const content = apiPost.body;
  const date = apiPost.date || todayDateString();
  return {
    id: apiPost.slug,
    slug: apiPost.slug,
    title: apiPost.title || 'Untitled',
    excerpt: apiPost.description || '',
    date,
    year: getYear(date),
    author: apiPost.author || '',
    isAgent: isAgentAuthor(apiPost.author),
    tags: Array.isArray(apiPost.tags) ? apiPost.tags : [],
    sourceAuthor: apiPost.source_author || '',
    sourceUrl: apiPost.source_url || '',
    content,
    readTime: calculateReadingTime(content),
  };
};

export const parsePostListPayload = (payload) => {
  if (!payload || !Array.isArray(payload.posts)) {
    throw new Error('Content API returned an unexpected payload');
  }
  return sortPostsNewestFirst(payload.posts.map(apiPostToPost));
};

async function fetchWithTimeout(fetchImpl, url, { timeoutMs = API_TIMEOUT_MS, headers = { Accept: 'application/json' } } = {}) {
  if (!timeoutMs || typeof AbortController === 'undefined') {
    return fetchImpl(url, { headers });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchApiPosts(section, { fetchImpl = fetch, apiBase = contentApiBase(), timeoutMs } = {}) {
  const url = `${apiBase}/posts?type=${encodeURIComponent(section)}`;
  const response = await fetchWithTimeout(fetchImpl, url, { timeoutMs });
  if (!response.ok) {
    throw new Error(`Content API responded with ${response.status}`);
  }
  const payload = await response.json();
  return parsePostListPayload(payload);
}

// The original static path: /<section>/posts.json plus one markdown file per post.
export async function fetchRepoPosts(section, { fetchImpl = fetch, timeoutMs } = {}) {
  const listResponse = await fetchWithTimeout(fetchImpl, `/${section}/posts.json`, { timeoutMs });
  if (!listResponse.ok) throw new Error('Failed to fetch posts list');
  const postFiles = await listResponse.json();
  if (!Array.isArray(postFiles)) throw new Error('Failed to fetch posts list');

  const postsData = await Promise.all(
    postFiles.map(async (filename) => {
      const response = await fetchWithTimeout(fetchImpl, `/${section}/${filename}`, {
        timeoutMs,
        headers: {},
      });
      if (!response.ok) throw new Error(`Failed to fetch ${filename}`);
      const rawContent = await response.text();
      const { data, content } = parseFrontmatter(rawContent);
      const slug = generateSlug(filename);
      const date = data.date || todayDateString();
      return {
        id: slug,
        slug,
        title: data.title || 'Untitled',
        excerpt: data.excerpt || '',
        date,
        year: getYear(date),
        author: data.author || '',
        isAgent: isAgentAuthor(data.author),
        tags: Array.isArray(data.tags) ? data.tags : [],
        sourceAuthor: data.source_author || '',
        sourceUrl: data.source_url || '',
        content,
        readTime: calculateReadingTime(content),
      };
    })
  );

  return sortPostsNewestFirst(postsData);
}

/**
 * Try the content API; fall back to the repo markdown only when the API
 * fails. A healthy API that returns an empty list is authoritative and is
 * returned as-is (the pages show their empty state).
 */
export async function loadSectionPosts(section, options = {}) {
  const { fetchImpl = fetch, apiBase = contentApiBase(), timeoutMs, onFallback } = options;
  try {
    const posts = await fetchApiPosts(section, { fetchImpl, apiBase, timeoutMs });
    return { posts, source: 'api' };
  } catch (apiError) {
    if (typeof onFallback === 'function') onFallback(apiError);
    const posts = await fetchRepoPosts(section, { fetchImpl, timeoutMs });
    return { posts, source: 'repo' };
  }
}
