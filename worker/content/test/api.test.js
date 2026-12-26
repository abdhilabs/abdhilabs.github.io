import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blogPost, call, CONTENT_TOKEN, createEnv } from './helpers.js';

const ITEM = '/api/content/posts/blog/first-post';

test('write endpoints reject missing and bad tokens with 401', async () => {
  const env = createEnv();
  const missing = await call(env, 'PUT', ITEM, { body: blogPost() });
  assert.equal(missing.status, 401);
  assert.equal(missing.data.error, 'unauthorized');

  const wrong = await call(env, 'PUT', ITEM, { token: 'not-the-token', body: blogPost() });
  assert.equal(wrong.status, 401);

  const delWrong = await call(env, 'DELETE', ITEM, { token: 'nope' });
  assert.equal(delWrong.status, 401);

  const draftsWrong = await call(env, 'GET', '/api/content/posts?type=blog&include_drafts=true', {
    token: 'nope',
  });
  assert.equal(draftsWrong.status, 401);

  const listed = await call(env, 'GET', '/api/content/posts?type=blog');
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.data.posts, []);
});

test('write endpoints fail closed when CONTENT_TOKEN is not configured', async () => {
  const env = createEnv({ token: null });
  const res = await call(env, 'PUT', ITEM, { token: CONTENT_TOKEN, body: blogPost() });
  assert.equal(res.status, 503);
  assert.equal(res.data.error, 'content_token_not_configured');
});

test('PUT creates a post, GET list and GET one return it', async () => {
  const env = createEnv();
  const created = await call(env, 'PUT', ITEM, { token: CONTENT_TOKEN, body: blogPost() });
  assert.equal(created.status, 201);
  assert.equal(created.data.created, true);
  assert.equal(created.data.post.type, 'blog');
  assert.equal(created.data.post.slug, 'first-post');
  assert.equal(created.data.post.author, 'Abdhi');
  assert.equal(created.data.post.draft, false);
  assert.deepEqual(created.data.post.tags, ['swift', 'testing']);
  assert.ok(created.data.post.published_at);
  assert.match(created.headers.get('Cache-Control'), /no-store/);

  const list = await call(env, 'GET', '/api/content/posts?type=blog');
  assert.equal(list.status, 200);
  assert.equal(list.data.posts.length, 1);
  assert.equal(list.data.posts[0].title, 'A test post');
  assert.equal(list.data.posts[0].body, '# Hello\n\nBody text.');
  assert.match(list.headers.get('Cache-Control'), /public/);
  assert.equal(list.headers.get('X-Content-Type-Options'), 'nosniff');

  const one = await call(env, 'GET', ITEM);
  assert.equal(one.status, 200);
  assert.equal(one.data.post.slug, 'first-post');
  assert.equal(one.data.post.description, 'Short summary');

  const readsList = await call(env, 'GET', '/api/content/posts?type=reads');
  assert.equal(readsList.status, 200);
  assert.deepEqual(readsList.data.posts, []);
});

test('PUT updates an existing post and keeps created_at', async () => {
  const env = createEnv();
  const first = await call(env, 'PUT', ITEM, { token: CONTENT_TOKEN, body: blogPost() });
  const created = first.data.post;
  const updated = await call(env, 'PUT', ITEM, {
    token: CONTENT_TOKEN,
    body: blogPost({ title: 'Updated title', tags: [] }),
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.created, false);
  assert.equal(updated.data.post.title, 'Updated title');
  assert.equal(updated.data.post.created_at, created.created_at);
  assert.equal(updated.data.post.published_at, created.published_at);
});

test('reads posts must be author agent and blog posts must not be', async () => {
  const env = createEnv();

  const readsOk = await call(env, 'PUT', '/api/content/posts/reads/some-read', {
    token: CONTENT_TOKEN,
    body: { title: 'A read', body: 'Text', author: 'agent' },
  });
  assert.equal(readsOk.status, 201);
  assert.equal(readsOk.data.post.author, 'agent');

  const readsBad = await call(env, 'PUT', '/api/content/posts/reads/other-read', {
    token: CONTENT_TOKEN,
    body: { title: 'A read', body: 'Text', author: 'Abdhi' },
  });
  assert.equal(readsBad.status, 400);
  assert.equal(readsBad.data.error, 'invalid_post');

  const blogBad = await call(env, 'PUT', ITEM, {
    token: CONTENT_TOKEN,
    body: { title: 'A post', body: 'Text', author: 'agent' },
  });
  assert.equal(blogBad.status, 400);
});

test('invalid payloads return 400 with field details', async () => {
  const env = createEnv();
  const res = await call(env, 'PUT', ITEM, {
    token: CONTENT_TOKEN,
    body: { title: '  ', body: '', date: '2026-13-40', tags: 'not-an-array', draft: 'yes' },
  });
  assert.equal(res.status, 400);
  assert.equal(res.data.error, 'invalid_post');
  const fields = res.data.details.map((item) => item.field);
  for (const field of ['title', 'body', 'date', 'tags', 'draft']) {
    assert.ok(fields.includes(field), `missing detail for ${field}`);
  }

  const badSlug = await call(env, 'PUT', '/api/content/posts/blog/Not_A_Slug', {
    token: CONTENT_TOKEN,
    body: blogPost(),
  });
  assert.equal(badSlug.status, 400);
  assert.equal(badSlug.data.error, 'invalid_slug');

  const badType = await call(env, 'PUT', '/api/content/posts/notes/x', {
    token: CONTENT_TOKEN,
    body: blogPost(),
  });
  assert.equal(badType.status, 400);
  assert.equal(badType.data.error, 'invalid_type');

  const notJson = await call(env, 'PUT', ITEM, { token: CONTENT_TOKEN, body: '{nope' });
  assert.equal(notJson.status, 400);
  assert.equal(notJson.data.error, 'invalid_json');

  const noStore = await call(env, 'GET', '/api/content/posts/blog/missing-post');
  assert.equal(noStore.status, 404);
  assert.equal(noStore.headers.get('Cache-Control'), 'no-store');
});

test('drafts are hidden from public reads and visible with auth', async () => {
  const env = createEnv();
  const saved = await call(env, 'PUT', ITEM, {
    token: CONTENT_TOKEN,
    body: blogPost({ draft: true }),
  });
  assert.equal(saved.status, 201);
  assert.equal(saved.data.post.draft, true);
  assert.equal(saved.data.post.published_at, null);

  const list = await call(env, 'GET', '/api/content/posts?type=blog');
  assert.deepEqual(list.data.posts, []);
  const one = await call(env, 'GET', ITEM);
  assert.equal(one.status, 404);

  const authList = await call(env, 'GET', '/api/content/posts?type=blog&include_drafts=true', {
    token: CONTENT_TOKEN,
  });
  assert.equal(authList.status, 200);
  assert.equal(authList.data.posts.length, 1);
  assert.equal(authList.data.posts[0].draft, true);

  const authOne = await call(env, 'GET', `${ITEM}?include_drafts=true`, { token: CONTENT_TOKEN });
  assert.equal(authOne.status, 200);
  assert.equal(authOne.data.post.slug, 'first-post');

  const published = await call(env, 'PUT', ITEM, {
    token: CONTENT_TOKEN,
    body: blogPost({ draft: false }),
  });
  assert.equal(published.status, 200);
  assert.equal(published.data.post.draft, false);
  assert.ok(published.data.post.published_at);
  const afterPublish = await call(env, 'GET', ITEM);
  assert.equal(afterPublish.status, 200);

  const unpublished = await call(env, 'PUT', ITEM, {
    token: CONTENT_TOKEN,
    body: blogPost({ draft: true }),
  });
  assert.equal(unpublished.data.post.published_at, null);
  const afterUnpublish = await call(env, 'GET', ITEM);
  assert.equal(afterUnpublish.status, 404);
});

test('list is ordered newest first and filtered by type', async () => {
  const env = createEnv();
  const posts = [
    ['/api/content/posts/blog/older', blogPost({ title: 'Older', date: '2024-01-01' })],
    ['/api/content/posts/blog/newer', blogPost({ title: 'Newer', date: '2026-06-01' })],
    ['/api/content/posts/reads/a-read', { title: 'Read', body: 'x', author: 'agent', date: '2025-01-01' }],
  ];
  for (const [path, body] of posts) {
    const res = await call(env, 'PUT', path, { token: CONTENT_TOKEN, body });
    assert.equal(res.status, 201, path);
  }
  const blog = await call(env, 'GET', '/api/content/posts?type=blog');
  assert.deepEqual(blog.data.posts.map((p) => p.slug), ['newer', 'older']);
  const reads = await call(env, 'GET', '/api/content/posts?type=reads');
  assert.deepEqual(reads.data.posts.map((p) => p.slug), ['a-read']);
});

test('DELETE removes a post and 404s the second time', async () => {
  const env = createEnv();
  await call(env, 'PUT', ITEM, { token: CONTENT_TOKEN, body: blogPost() });
  const removed = await call(env, 'DELETE', ITEM, { token: CONTENT_TOKEN });
  assert.equal(removed.status, 200);
  assert.equal(removed.data.deleted, true);

  const again = await call(env, 'DELETE', ITEM, { token: CONTENT_TOKEN });
  assert.equal(again.status, 404);

  const get = await call(env, 'GET', ITEM);
  assert.equal(get.status, 404);
});

test('routing errors: unknown routes, bad type, method not allowed', async () => {
  const env = createEnv();
  const unknown = await call(env, 'GET', '/api/content/nope');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.data.error, 'not_found');

  const badType = await call(env, 'GET', '/api/content/posts?type=notes');
  assert.equal(badType.status, 400);
  assert.equal(badType.data.error, 'invalid_type');

  const missingType = await call(env, 'GET', '/api/content/posts');
  assert.equal(missingType.status, 400);

  const method = await call(env, 'POST', '/api/content/posts?type=blog');
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('Allow'), 'GET');

  const deep = await call(env, 'GET', '/api/content/posts/blog/a/b');
  assert.equal(deep.status, 404);
});

test('CORS is only granted to configured origins', async () => {
  const env = { ...createEnv(), ALLOWED_ORIGINS: 'http://localhost:3000' };

  const allowed = await call(env, 'GET', '/api/content/posts?type=blog', {
    headers: { Origin: 'http://localhost:3000' },
  });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), 'http://localhost:3000');
  assert.equal(allowed.headers.get('Vary'), 'Origin');

  const other = await call(env, 'GET', '/api/content/posts?type=blog', {
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), null);

  const preflight = await call(env, 'OPTIONS', '/api/content/posts/blog/x', {
    headers: { Origin: 'http://localhost:3000' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), 'http://localhost:3000');
  assert.match(preflight.headers.get('Access-Control-Allow-Methods'), /PUT/);

  const blockedPreflight = await call(env, 'OPTIONS', '/api/content/posts/blog/x', {
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(blockedPreflight.headers.get('Access-Control-Allow-Origin'), null);
});
