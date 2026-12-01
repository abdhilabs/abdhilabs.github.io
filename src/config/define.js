// Tap-to-define configuration. Everything here is public (it ships in the
// browser bundle). The Turnstile site key is public by design; the secret key
// lives only in the Worker.

// Same-origin route served by the abdhilabs-define Worker.
// Override for local dev in .env.local, e.g. http://localhost:8787/define.
export const DEFINE_ENDPOINT = process.env.REACT_APP_DEFINE_ENDPOINT || '/api/define';

// Turnstile widget "abdhilabs-define" (invisible, hostname abdhilabs.com).
// Set REACT_APP_TURNSTILE_SITE_KEY to "" to disable it (the Worker then answers
// 401 and the popup uses the dictionary fallback). Cloudflare's always-pass test
// key for local dev is 1x00000000000000000000BB.
export const TURNSTILE_SITE_KEY = process.env.REACT_APP_TURNSTILE_SITE_KEY ?? '0x4AAAAAAGahqnOwgrDwWMi-';

export const TURNSTILE_ACTION = 'define';

// Give up on the Worker after this long and show the fallback instead.
// Must exceed the Worker's own worst case (Siteverify 3 s + AI_TIMEOUT_MS 9 s),
// otherwise the browser aborts first: the Worker's 504 and the session token it
// issued are lost, and the next tap needs a new Turnstile token.
export const WORKER_TIMEOUT_MS = 13000;

// After a 429, skip the Worker for this long.
export const RATE_LIMIT_SKIP_MS = 60_000;

export const MAX_SENTENCE_CHARS = 400;
