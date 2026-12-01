// Client for the abdhilabs-define Worker (same-origin POST /api/define).
// Returns a result object, or throws WorkerUnavailableError so the caller can
// run the dictionary fallback. Never throws for 400 (bad input).

import { DEFINE_ENDPOINT, RATE_LIMIT_SKIP_MS, WORKER_TIMEOUT_MS } from '../../config/define';
import { getTurnstileToken, turnstileEnabled } from './turnstile';

export class WorkerUnavailableError extends Error {
  constructor(reason) {
    super(`define worker unavailable: ${reason}`);
    this.name = 'WorkerUnavailableError';
    this.reason = reason;
  }
}

const state = { session: null, sessionExp: 0, skipUntil: 0 };

export function resetDefineClient() {
  state.session = null;
  state.sessionExp = 0;
  state.skipUntil = 0;
}

function sessionValid(nowSec) {
  return Boolean(state.session) && state.sessionExp - 30 > nowSec;
}

async function post(body, headers, signal, fetchImpl) {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), WORKER_TIMEOUT_MS);
  const onAbort = () => timeout.abort();
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  try {
    return await fetchImpl(DEFINE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: timeout.signal,
      credentials: 'omit',
    });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

async function authHeaders(forceToken, tokenFn) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (!forceToken && sessionValid(nowSec)) return { 'X-Define-Session': state.session };
  if (!turnstileEnabled()) return {};
  try {
    return { 'X-Turnstile-Token': await tokenFn() };
  } catch {
    return {};
  }
}

/**
 * @param {{ word: string, sentence: string, signal?: AbortSignal,
 *           fetchImpl?: typeof fetch, tokenFn?: () => Promise<string> }} args
 * @returns {Promise<{ kind: 'llm', word, lemma, partOfSpeech, meaning, example, translation, model }
 *                 | { kind: 'invalid' }>}
 */
export async function defineWithWorker({ word, sentence, signal, fetchImpl = fetch, tokenFn = getTurnstileToken }) {
  if (Date.now() < state.skipUntil) throw new WorkerUnavailableError('rate_limited_recently');
  const body = { v: 1, word, sentence };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const headers = await authHeaders(attempt > 0, tokenFn);
    let res;
    try {
      res = await post(body, headers, signal, fetchImpl);
    } catch (e) {
      if (signal && signal.aborted) throw e;
      throw new WorkerUnavailableError('network_or_timeout');
    }

    const session = res.headers && res.headers.get && res.headers.get('X-Define-Session');
    if (session) {
      state.session = session;
      state.sessionExp = Number(res.headers.get('X-Define-Session-Exp')) || 0;
    }

    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (!data || typeof data.meaning !== 'string' || typeof data.translation !== 'string') {
        throw new WorkerUnavailableError('bad_response');
      }
      return {
        kind: 'llm',
        word: data.word || word,
        lemma: data.lemma || word,
        partOfSpeech: data.partOfSpeech || '',
        meaning: data.meaning,
        example: data.example || '',
        translation: data.translation,
        model: data.model || '',
      };
    }

    const err = await res.json().catch(() => ({}));
    if (res.status === 400) return { kind: 'invalid' };
    if (res.status === 429) {
      state.skipUntil = Date.now() + RATE_LIMIT_SKIP_MS;
      throw new WorkerUnavailableError('rate_limited');
    }
    const retryable = res.status === 401 || (res.status === 403 && err.error === 'turnstile_failed');
    if (retryable && attempt === 0) {
      state.session = null;
      state.sessionExp = 0;
      if (turnstileEnabled()) continue;
    }
    throw new WorkerUnavailableError(err.error || `http_${res.status}`);
  }
  throw new WorkerUnavailableError('retry_exhausted');
}
