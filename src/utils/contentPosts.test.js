import {
  apiPostToPost,
  loadSectionPosts,
  parsePostListPayload,
  sortPostsNewestFirst,
} from './contentPosts';

const apiPost = (overrides = {}) => ({
  type: 'blog',
  slug: 'first-post',
  title: 'First post',
  description: 'Short summary',
  date: '2026-12-01',
  author: 'Abdhi',
  tags: ['swift'],
  body: 'Hello world, this is the body.',
  draft: false,
  published_at: '2026-12-01T00:00:00.000Z',
  source_author: '',
  source_url: '',
  ...overrides,
});

const jsonResponse = (body, { ok = true, status = 200 } = {}) => ({
  ok,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
});

const markdownResponse = (body) => ({
  ok: true,
  status: 200,
  text: async () => body,
  json: async () => body,
});

describe('apiPostToPost', () => {
  it('maps API fields to the post shape the pages render', () => {
    const post = apiPostToPost(
      apiPost({
        type: 'reads',
        author: 'agent',
        source_author: 'Someone (@someone)',
        source_url: 'https://x.com/someone/status/1',
      })
    );
    expect(post).toMatchObject({
      id: 'first-post',
      slug: 'first-post',
      title: 'First post',
      excerpt: 'Short summary',
      date: '2026-12-01',
      year: '2026',
      isAgent: true,
      sourceAuthor: 'Someone (@someone)',
      sourceUrl: 'https://x.com/someone/status/1',
      content: 'Hello world, this is the body.',
    });
    expect(post.readTime).toMatch(/min read$/);
  });

  it('rejects posts without a slug or body', () => {
    expect(() => apiPostToPost(apiPost({ slug: '' }))).toThrow(/slug/);
    expect(() => apiPostToPost(apiPost({ body: undefined }))).toThrow(/body/);
    expect(() => apiPostToPost(null)).toThrow(/malformed/);
  });
});

describe('parsePostListPayload', () => {
  it('sorts posts newest first', () => {
    const posts = parsePostListPayload({
      posts: [
        apiPost({ slug: 'old', date: '2024-01-01' }),
        apiPost({ slug: 'new', date: '2026-06-01' }),
        apiPost({ slug: 'mid', date: '2025-05-05' }),
      ],
    });
    expect(posts.map((post) => post.slug)).toEqual(['new', 'mid', 'old']);
  });

  it('rejects a payload without a posts array', () => {
    expect(() => parsePostListPayload({})).toThrow(/unexpected payload/);
    expect(() => parsePostListPayload(null)).toThrow(/unexpected payload/);
  });

  it('keeps sortPostsNewestFirst stable for equal dates', () => {
    const sorted = sortPostsNewestFirst([
      { slug: 'a', date: '2026-01-01' },
      { slug: 'b', date: '2026-01-01' },
    ]);
    expect(sorted.map((p) => p.slug)).toEqual(['a', 'b']);
  });
});

describe('loadSectionPosts', () => {
  it('returns API posts when the content API succeeds', async () => {
    const fetchImpl = jest.fn(async (url) => {
      expect(url).toBe('/api/content/posts?type=blog');
      return jsonResponse({ posts: [apiPost()] });
    });
    const result = await loadSectionPosts('blog', { fetchImpl, apiBase: '/api/content', timeoutMs: 0 });
    expect(result.source).toBe('api');
    expect(result.posts).toHaveLength(1);
    expect(result.posts[0].slug).toBe('first-post');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('treats an empty API list as authoritative (no repo fallback)', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse({ posts: [] }));
    const result = await loadSectionPosts('reads', { fetchImpl, timeoutMs: 0 });
    expect(result).toEqual({ posts: [], source: 'api' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('falls back to repo markdown when the API fails', async () => {
    const fetchImpl = jest.fn(async (url) => {
      if (url.startsWith('/api/content/')) return jsonResponse({ error: 'down' }, { ok: false, status: 503 });
      if (url === '/blog/posts.json') return jsonResponse(['a.md']);
      if (url === '/blog/a.md') {
        return markdownResponse('---\ntitle: Repo post\nexcerpt: From repo\ndate: 2025-01-02\n---\n\nRepo body');
      }
      throw new Error(`unexpected url ${url}`);
    });
    const fallback = jest.fn();
    const result = await loadSectionPosts('blog', { fetchImpl, timeoutMs: 0, onFallback: fallback });
    expect(result.source).toBe('repo');
    expect(fallback).toHaveBeenCalled();
    expect(result.posts).toHaveLength(1);
    expect(result.posts[0]).toMatchObject({
      slug: 'a',
      title: 'Repo post',
      excerpt: 'From repo',
      date: '2025-01-02',
      content: 'Repo body',
      isAgent: false,
    });
  });

  it('falls back when the API returns a malformed payload', async () => {
    const fetchImpl = jest.fn(async (url) => {
      if (url.startsWith('/api/content/')) return jsonResponse({ nope: true });
      if (url === '/reads/posts.json') return jsonResponse(['r.md']);
      return markdownResponse('---\ntitle: A read\ndate: 2026-01-01\nauthor: agent\n---\n\nBody');
    });
    const result = await loadSectionPosts('reads', { fetchImpl, timeoutMs: 0 });
    expect(result.source).toBe('repo');
    expect(result.posts[0]).toMatchObject({ slug: 'r', title: 'A read', isAgent: true });
  });

  it('surfaces an error when both the API and the repo fallback fail', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new Error('offline');
    });
    await expect(loadSectionPosts('blog', { fetchImpl, timeoutMs: 0 })).rejects.toThrow('offline');
  });
});
