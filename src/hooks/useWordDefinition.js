import { useCallback, useEffect, useRef, useState } from 'react';
import { defineWithWorker, WorkerUnavailableError } from '../utils/define/defineClient';
import { defineWithFallback } from '../utils/define/fallbackProviders';
import { getCached, setCached } from '../utils/define/defineCache';
import { translateSentenceUrl, wiktionaryUrl } from '../utils/define/text';

/**
 * Look up a word in its sentence: cache, then the Worker, then the dictionary
 * fallback. A new lookup aborts the previous one, so a stale answer never
 * replaces a newer one.
 */
export default function useWordDefinition({ worker = defineWithWorker, fallback = defineWithFallback } = {}) {
  const [state, setState] = useState({ status: 'idle', result: null });
  const controller = useRef(null);

  const cancel = useCallback(() => {
    if (controller.current) controller.current.abort();
    controller.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const lookup = useCallback(async (word, sentence) => {
    cancel();
    const cached = getCached(word, sentence);
    if (cached) {
      setState({ status: 'done', result: cached });
      return;
    }
    const ctrl = new AbortController();
    controller.current = ctrl;
    setState({ status: 'loading', result: null });
    let result;
    try {
      result = await worker({ word, sentence, signal: ctrl.signal });
    } catch (e) {
      if (ctrl.signal.aborted) return;
      // WorkerUnavailableError is the normal case; any other client error
      // still falls back rather than leaving the popup empty.
      if (e instanceof WorkerUnavailableError) {
        // Reason code only (e.g. model_timeout, turnstile_failed), never the
        // word or sentence. Makes "why the fallback?" answerable from DevTools.
        console.info(`define: using fallback (${e.reason})`);
      } else if (process.env.NODE_ENV !== 'production') {
        console.warn('define: unexpected error, using fallback', e);
      }
      try {
        result = await fallback({ word, sentence, signal: ctrl.signal });
      } catch {
        if (ctrl.signal.aborted) return;
        result = { kind: 'notfound', word, senses: [], translation: null,
          translateUrl: translateSentenceUrl(sentence), wiktionaryUrl: wiktionaryUrl(word) };
      }
    }
    if (ctrl.signal.aborted) return;
    controller.current = null;
    if (result.kind === 'llm' || result.kind === 'fallback') setCached(word, sentence, result);
    setState({ status: 'done', result });
  }, [cancel, worker, fallback]);

  const reset = useCallback(() => {
    cancel();
    setState({ status: 'idle', result: null });
  }, [cancel]);

  return { ...state, lookup, reset };
}
