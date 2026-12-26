import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.js';

const MIGRATION = fs.readFileSync(new URL('../migrations/0001_posts.sql', import.meta.url), 'utf8');

// Minimal D1-compatible shim over Node's built-in SQLite, for tests only.
function createTestD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(MIGRATION);
  return {
    raw: db,
    prepare(sql) {
      const statement = db.prepare(sql);
      let bound = [];
      const api = {
        bind(...args) {
          bound = args;
          return api;
        },
        async all() {
          return { results: statement.all(...bound), success: true };
        },
        async first() {
          return statement.get(...bound) ?? null;
        },
        async run() {
          const info = statement.run(...bound);
          return {
            success: true,
            meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) },
          };
        },
      };
      return api;
    },
  };
}

export const CONTENT_TOKEN = 'test-token-value';

export function createEnv({ token = CONTENT_TOKEN } = {}) {
  const env = { DB: createTestD1() };
  if (token !== null) env.CONTENT_TOKEN = token;
  return env;
}

export async function call(env, method, path, { token, body, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  let requestBody;
  if (body !== undefined) {
    requestHeaders['Content-Type'] = requestHeaders['Content-Type'] || 'application/json';
    requestBody = typeof body === 'string' ? body : JSON.stringify(body);
  }
  if (token !== undefined) requestHeaders.Authorization = `Bearer ${token}`;
  const request = new Request(`https://abdhilabs.com${path}`, {
    method,
    headers: requestHeaders,
    body: requestBody,
  });
  const pending = [];
  const ctx = { waitUntil: (promise) => pending.push(promise) };
  const response = await worker.fetch(request, env, ctx);
  await Promise.allSettled(pending);
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { status: response.status, headers: response.headers, data, text };
}

export function blogPost(overrides = {}) {
  return {
    title: 'A test post',
    description: 'Short summary',
    date: '2026-12-01',
    tags: ['swift', 'testing'],
    body: '# Hello\n\nBody text.',
    ...overrides,
  };
}
