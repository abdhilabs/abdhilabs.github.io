#!/usr/bin/env node
// Self-test for scripts/smoke-test.sh: serves build/ the way production does
// (prerendered shells, SPA fallback, immutable /static, site headers) and
// breaks one thing at a time to prove the smoke test stays honest.
//
//   yarn build && node scripts/smoke-test.selftest.mjs
//
// The challenge cases model Cloudflare Bot Fight Mode answering with
// `cf-mitigated: challenge` instead of the site: a healthy build behind bot
// protection is reported BLOCKED and never claimed as verified, while a real
// 403 (no such header) still fails, with or without --tolerate-challenge.
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BUILD = path.join(ROOT, 'build')
const SCRIPT = path.join(ROOT, 'scripts', 'smoke-test.sh')

if (!fs.existsSync(path.join(BUILD, 'index.html'))) {
  console.error('build/index.html not found; run `yarn build` first')
  process.exit(2)
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const PAGE_HEADERS = {
  'x-content-type-options': 'nosniff',
  'cache-control': 'no-cache',
}

function challenge() {
  return {
    status: 403,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cf-mitigated': 'challenge', server: 'cloudflare' },
    body: '<!DOCTYPE html><html><head><title>Just a moment...</title></head><body><div id="challenge-error-text"></div></body></html>',
  }
}

function plain(status, body, headers = {}) {
  return { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers }, body }
}

function readFile(file, headers) {
  return { status: 200, headers: { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', ...headers }, file }
}

// route(mode, pathname) -> the response production would give, with one
// deliberate fault per mode.
function route(mode, p) {
  if (mode === 'challenge-all') return challenge()
  if (mode === 'real-403') return plain(403, 'forbidden')
  if (mode === 'challenge-one' && p === '/blog') return challenge()

  if (p.startsWith('/static/')) {
    if (mode === 'missing-asset' && /^\/static\/js\/main\..+\.js$/.test(p)) return plain(404, 'not found')
    const file = path.join(BUILD, p)
    if (file.startsWith(BUILD) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      return readFile(file, { 'cache-control': 'public, max-age=31536000, immutable' })
    }
    return plain(404, 'not found', PAGE_HEADERS)
  }

  const headers = { ...PAGE_HEADERS }
  if (mode === 'wrong-header' && p === '/') delete headers['x-content-type-options']

  if (p !== '/' && p.endsWith('/')) {
    return { status: 307, headers: { ...headers, location: p.replace(/\/+$/, '') }, body: '' }
  }

  if (mode === 'dead-route' && p === '/blog') return plain(404, 'not found', headers)

  const candidates = p === '/' ? [path.join(BUILD, 'index.html')] : [path.join(BUILD, p), path.join(BUILD, p, 'index.html')]
  for (const file of candidates) {
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return readFile(file, headers)
  }

  // Unknown extensionless route: the SPA shell, like the Worker serves.
  if (!path.extname(p)) return readFile(path.join(BUILD, 'index.html'), headers)
  return plain(404, 'not found', headers)
}

function serve(mode) {
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://127.0.0.1')
    const out = route(mode, decodeURIComponent(pathname))
    res.writeHead(out.status, out.headers)
    if (out.file) fs.createReadStream(out.file).pipe(res)
    else res.end(out.body ?? '')
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}

function run(base, args, summaryFile = '') {
  // Async spawn: the mock server runs in this process, so a blocking spawnSync
  // would stall the event loop and the requests would time out.
  return new Promise((resolve) => {
    const child = spawn(SCRIPT, [...args, base], {
      env: { ...process.env, SMOKE_ATTEMPTS: '1', GITHUB_STEP_SUMMARY: summaryFile },
    })
    let out = ''
    child.stdout.on('data', (chunk) => (out += chunk))
    child.stderr.on('data', (chunk) => (out += chunk))
    child.on('close', (status) => resolve({ status, out }))
  })
}

const cases = [
  { name: 'healthy build passes', mode: 'healthy', args: [], want: 0, has: ['Smoke test passed'], lacks: ['FAIL', 'BLOCKED'] },
  { name: 'dead route fails', mode: 'dead-route', args: [], want: 1, has: ['FAIL /blog status 404'] },
  { name: 'dead route fails even when challenged elsewhere', mode: 'dead-route', args: ['--tolerate-challenge'], want: 1, has: ['FAIL /blog status 404'] },
  { name: 'missing bundle fails', mode: 'missing-asset', args: [], want: 1, has: ['FAIL static asset'] },
  { name: 'wrong header fails', mode: 'wrong-header', args: [], want: 1, has: ['FAIL / missing X-Content-Type-Options'] },
  { name: 'real 403 fails', mode: 'real-403', args: [], want: 1, has: ['FAIL / status 403'], lacks: ['BLOCKED'] },
  { name: 'real 403 still fails with --tolerate-challenge', mode: 'real-403', args: ['--tolerate-challenge'], want: 1, has: ['FAIL / status 403'], lacks: ['BLOCKED'] },
  { name: 'bot challenge fails by default', mode: 'challenge-all', args: [], want: 1, has: ['bot protection challenged', 'Smoke test:'], lacks: ['BLOCKED', 'Smoke test passed'] },
  {
    name: 'bot challenge is reported, never verified, with --tolerate-challenge',
    mode: 'challenge-all',
    args: ['--tolerate-challenge'],
    want: 0,
    has: ['BLOCKED / ', 'could not be verified', 'SKIP static asset check', '::warning title=Smoke test not verified from this network::'],
    lacks: ['Smoke test passed', 'FAIL'],
    summaryHas: ['NOT verified', 'bot protection'],
  },
  {
    name: 'one challenged route is reported without hiding the rest',
    mode: 'challenge-one',
    args: ['--tolerate-challenge'],
    want: 0,
    has: ['BLOCKED /blog', 'OK   /', 'OK   /reads/posts.json', '1 check(s)'],
    lacks: ['FAIL', 'Smoke test passed'],
    summaryHas: ['NOT verified', '1 check(s)'],
  },
]

const summaryDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-selftest-'))

let failed = 0
for (const c of cases) {
  const server = await serve(c.mode)
  const base = `http://127.0.0.1:${server.address().port}`
  const summaryFile = path.join(summaryDir, `${c.mode}.md`)
  fs.rmSync(summaryFile, { force: true })
  const r = await run(base, c.args, summaryFile)
  await new Promise((resolve) => server.close(resolve))
  const summary = fs.existsSync(summaryFile) ? fs.readFileSync(summaryFile, 'utf8') : ''

  const problems = []
  if (r.status !== c.want) problems.push(`exit ${r.status}, want ${c.want}`)
  for (const needle of c.has ?? []) if (!r.out.includes(needle)) problems.push(`missing "${needle}"`)
  for (const needle of c.lacks ?? []) if (r.out.includes(needle)) problems.push(`unexpected "${needle}"`)
  for (const needle of c.summaryHas ?? []) if (!summary.includes(needle)) problems.push(`step summary missing "${needle}"`)
  if (!c.summaryHas && summary !== '') problems.push(`unexpected step summary "${summary.trim()}"`)
  if (c.mode === 'challenge-one' && (r.out.match(/^BLOCKED /gm) ?? []).length !== 1) {
    problems.push(`expected exactly 1 BLOCKED line, got ${(r.out.match(/^BLOCKED /gm) ?? []).length}`)
  }

  if (problems.length === 0) {
    console.log(`ok   ${c.name}`)
  } else {
    failed += 1
    console.log(`FAIL ${c.name}: ${problems.join('; ')}`)
    console.log(r.out.split('\n').map((line) => `       ${line}`).join('\n'))
  }
}

if (failed > 0) {
  console.error(`smoke-test self-test: ${failed} case(s) failed`)
  process.exit(1)
}
console.log(`smoke-test self-test: ${cases.length} cases passed`)
