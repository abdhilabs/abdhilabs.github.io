// Lazy, invisible Cloudflare Turnstile. The script loads on the first lookup
// that needs a token, never on page load.

import { TURNSTILE_ACTION, TURNSTILE_SITE_KEY } from '../../config/define';

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TOKEN_TIMEOUT_MS = 10_000;

let scriptPromise = null;
let widgetId = null;
let container = null;
let pending = null;

function loadScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('turnstile script failed'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export function turnstileEnabled() {
  return Boolean(TURNSTILE_SITE_KEY);
}

/** Resolve a fresh single-use token, or reject (the caller falls back). */
export async function getTurnstileToken() {
  if (!turnstileEnabled()) throw new Error('turnstile disabled');
  const ts = await loadScript();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending = null;
      reject(new Error('turnstile timeout'));
    }, TOKEN_TIMEOUT_MS);
    pending = {
      resolve: (t) => { clearTimeout(timer); pending = null; resolve(t); },
      reject: (e) => { clearTimeout(timer); pending = null; reject(e); },
    };
    if (widgetId === null) {
      container = document.createElement('div');
      container.setAttribute('aria-hidden', 'true');
      container.style.cssText = 'position:fixed;bottom:0;right:0;width:0;height:0;overflow:hidden;';
      document.body.appendChild(container);
      widgetId = ts.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        action: TURNSTILE_ACTION,
        execution: 'execute',
        appearance: 'interaction-only',
        callback: (token) => pending && pending.resolve(token),
        'error-callback': () => { if (pending) pending.reject(new Error('turnstile error')); return true; },
        'expired-callback': () => ts.reset(widgetId),
      });
    } else {
      ts.reset(widgetId);
    }
    ts.execute(container);
  });
}
