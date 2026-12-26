#!/usr/bin/env node
// Publish, update, unpublish or delete posts through the content API.
//
//   node scripts/content.mjs publish <blog|reads> <markdown-file> [--slug <slug>] [--draft]
//   node scripts/content.mjs unpublish <blog|reads> <slug>
//   node scripts/content.mjs delete <blog|reads> <slug>
//   node scripts/content.mjs list [blog|reads] [--all]
//   node scripts/content.mjs get <blog|reads> <slug> [--all]
//
// Environment:
//   CONTENT_TOKEN    bearer token for writes (required for publish/unpublish/delete/--all)
//   CONTENT_API_URL  API base, default https://abdhilabs.com/api/content
import fs from 'node:fs';
import process from 'node:process';
import { markdownToPayload, slugFromFilename } from './lib/frontmatter.mjs';

const API_BASE = (process.env.CONTENT_API_URL || 'https://abdhilabs.com/api/content').replace(/\/+$/, '');
const TOKEN = process.env.CONTENT_TOKEN || '';
const TIMEOUT_MS = 15_000;

function usage() {
  console.log(`Usage:
  node scripts/content.mjs publish <blog|reads> <markdown-file> [--slug <slug>] [--draft]
  node scripts/content.mjs unpublish <blog|reads> <slug>
  node scripts/content.mjs delete <blog|reads> <slug>
  node scripts/content.mjs list [blog|reads] [--all]
  node scripts/content.mjs get <blog|reads> <slug> [--all]

CONTENT_TOKEN is required for writes. CONTENT_API_URL overrides the API base.`);
}

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const positional = [];
  const flags = new Set();
  let slug = null;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--slug') {
      slug = argv[index + 1];
      index += 1;
    } else if (arg.startsWith('--')) {
      flags.add(arg.slice(2));
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags, slug };
}

function requireToken() {
  if (!TOKEN) fail('CONTENT_TOKEN is not set. Export the Worker secret value first.');
}

async function apiRequest(method, path, { body, auth = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (auth) {
    if (!TOKEN) fail('CONTENT_TOKEN is not set. Export the Worker secret value first.');
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    fail(`request to ${API_BASE} failed: ${error.message}`);
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const detail = data && data.message ? data.message : text.slice(0, 200);
    fail(`${method} ${path} failed with HTTP ${response.status}: ${detail}`);
  }
  return data;
}

function requireType(type) {
  if (type !== 'blog' && type !== 'reads') fail('type must be blog or reads');
}

function summarize(post) {
  const state = post.draft ? 'draft' : 'published';
  console.log(`${post.type}/${post.slug} [${state}] ${post.date} — ${post.title}`);
}

async function commandPublish({ positional, flags, slug: slugFlag }) {
  const [type, file] = positional;
  requireType(type);
  if (!file) fail('publish needs a markdown file path');
  requireToken();
  const text = fs.readFileSync(file, 'utf8');
  const slug = slugFlag || slugFromFilename(file.split('/').pop());
  let converted;
  try {
    converted = markdownToPayload(text, { type, slug, draft: flags.has('draft') });
  } catch (error) {
    fail(error.message);
  }
  const result = await apiRequest('PUT', `/posts/${type}/${slug}`, { body: converted.payload, auth: true });
  summarize(result.post);
  console.log(result.created ? 'created' : 'updated');
}

async function commandUnpublish({ positional }) {
  const [type, slug] = positional;
  requireType(type);
  if (!slug) fail('unpublish needs a slug');
  requireToken();
  const { post } = await apiRequest(
    'GET',
    `/posts/${type}/${slug}?include_drafts=true`,
    { auth: true }
  );
  if (post.draft) {
    console.log(`${type}/${slug} is already a draft`);
    return;
  }
  const { post: saved } = await apiRequest('PUT', `/posts/${type}/${slug}`, {
    auth: true,
    body: {
      title: post.title,
      description: post.description,
      date: post.date,
      author: post.author,
      tags: post.tags,
      body: post.body,
      source_author: post.source_author,
      source_url: post.source_url,
      draft: true,
    },
  });
  summarize(saved);
  console.log('unpublished (kept as draft)');
}

async function commandDelete({ positional }) {
  const [type, slug] = positional;
  requireType(type);
  if (!slug) fail('delete needs a slug');
  requireToken();
  await apiRequest('DELETE', `/posts/${type}/${slug}`, { auth: true });
  console.log(`deleted ${type}/${slug}`);
}

async function commandList({ positional, flags }) {
  const requested = positional[0];
  const types = requested ? [requested] : ['blog', 'reads'];
  types.forEach(requireType);
  const includeDrafts = flags.has('all');
  for (const type of types) {
    const query = `type=${type}${includeDrafts ? '&include_drafts=true' : ''}`;
    const { posts } = await apiRequest('GET', `/posts?${query}`, { auth: includeDrafts });
    if (posts.length === 0) {
      console.log(`${type}: no posts`);
      continue;
    }
    posts.forEach(summarize);
  }
}

async function commandGet({ positional, flags }) {
  const [type, slug] = positional;
  requireType(type);
  if (!slug) fail('get needs a slug');
  const includeDrafts = flags.has('all');
  const { post } = await apiRequest(
    'GET',
    `/posts/${type}/${slug}${includeDrafts ? '?include_drafts=true' : ''}`,
    { auth: includeDrafts }
  );
  console.log(JSON.stringify(post, null, 2));
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  switch (command) {
    case 'publish':
      await commandPublish(args);
      break;
    case 'unpublish':
      await commandUnpublish(args);
      break;
    case 'delete':
      await commandDelete(args);
      break;
    case 'list':
      await commandList(args);
      break;
    case 'get':
      await commandGet(args);
      break;
    case undefined:
    case '-h':
    case '--help':
    case 'help':
      usage();
      break;
    default:
      fail(`unknown command: ${command}`);
  }
}

main().catch((error) => fail(error.message));
