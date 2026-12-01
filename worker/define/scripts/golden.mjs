#!/usr/bin/env node
// Run the trap-sentence golden set against a running define endpoint.
//
//   node scripts/golden.mjs --endpoint https://api.abdhilabs.com/define
//   node scripts/golden.mjs --endpoint http://localhost:8787/define --dev
//
// Intended for `npx wrangler dev --env dev` (calls Workers AI on the owner's
// Cloudflare account) with Cloudflare's always-pass Turnstile test secret in
// .dev.vars: the script sends the test dummy token once, then reuses the
// session token the Worker returns. Production rejects dummy tokens by design. It sends one request every
// 2.5 s to stay under the Worker's rate limits (~75 s for 31 cases).
// Prints a table and writes golden-results.json (git-ignored) for grading.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = {
    endpoint: '', origin: 'https://abdhilabs.com', delayMs: 2500, out: 'golden-results.json', only: '',
    turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--endpoint') args.endpoint = argv[++i];
    else if (a === '--origin') args.origin = argv[++i];
    else if (a === '--dev') args.origin = 'http://localhost:3000';
    else if (a === '--delay') args.delayMs = Number(argv[++i]);
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--only') args.only = argv[++i];
    else if (a === '--turnstile-token') args.turnstileToken = argv[++i];
    else if (a === '--help' || a === '-h') args.help = true;
  }
  return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const has = (text, needles) => needles.some((n) => text.toLowerCase().includes(n.toLowerCase()));

export function grade(c, body) {
  if (!body || body.error) return 'ERROR';
  const meaning = String(body.meaning || '');
  if (c.avoidAny && has(meaning, c.avoidAny)) return 'WRONG?';
  if (c.expectAny && !has(meaning, c.expectAny)) return 'CHECK';
  return 'ok?';
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.endpoint) {
    console.log('Usage: node scripts/golden.mjs --endpoint <url> [--dev | --origin <origin>] [--turnstile-token t] [--delay ms] [--only id1,id2] [--out file]');
    process.exit(args.help ? 0 : 1);
  }
  const set = JSON.parse(await readFile(join(here, '..', 'test', 'golden.json'), 'utf8'));
  const only = args.only ? new Set(args.only.split(',')) : null;
  const cases = set.cases.filter((c) => !only || only.has(c.id));

  const results = [];
  let validJson = 0;
  let session = '';
  for (const [i, c] of cases.entries()) {
    if (i > 0) await sleep(args.delayMs);
    const started = Date.now();
    let status = 0;
    let body = null;
    try {
      const res = await fetch(args.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: args.origin,
          ...(session ? { 'X-Define-Session': session } : { 'X-Turnstile-Token': args.turnstileToken }),
        },
        body: JSON.stringify({ v: 1, word: c.word, sentence: c.sentence }),
      });
      status = res.status;
      session = res.headers.get('X-Define-Session') || session;
      body = await res.json().catch(() => null);
    } catch (err) {
      body = { error: 'network', message: String(err) };
    }
    if (status === 200 && body && !body.error) validJson++;
    const hint = grade(c, body);
    const row = { id: c.id, word: c.word, status, ms: Date.now() - started, hint, ...(body || {}) };
    results.push(row);
    console.log(
      `${hint.padEnd(6)} ${String(status).padEnd(3)} ${c.id.padEnd(20)} [${row.partOfSpeech ?? '-'}] ${row.meaning ?? row.message ?? ''}  ->  ${row.translation ?? ''}`,
    );
  }
  console.log(`\nValid JSON 200s: ${validJson}/${cases.length}. Pass bar: 100% valid JSON, >= 27/30 senses correct (human graded), Indonesian acceptable.`);
  await writeFile(args.out, JSON.stringify({ endpoint: args.endpoint, at: new Date().toISOString(), results }, null, 2));
  console.log(`Wrote ${args.out}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
