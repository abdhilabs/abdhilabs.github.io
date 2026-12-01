// Browser-side fallback when the Worker is unavailable: Free Dictionary API
// (Wiktionary data) for 2-3 senses, MyMemory for an Indonesian word gloss.
// Neither knows the sentence, so the UI labels the result as such.

import { translateSentenceUrl, wiktionaryUrl } from './text';

const DICT_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';
const FALLBACK_TIMEOUT_MS = 6000;

function withTimeout(signal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FALLBACK_TIMEOUT_MS);
  if (signal) signal.addEventListener('abort', () => ctrl.abort(), { once: true });
  return { signal: ctrl.signal, done: () => clearTimeout(timer) };
}

/** Flatten dictionaryapi.dev entries into up to 3 distinct senses. */
export function mapDictionaryEntries(entries, max = 3) {
  if (!Array.isArray(entries)) return [];
  const seen = new Set();
  const senses = [];
  for (const entry of entries) {
    for (const meaning of entry.meanings || []) {
      for (const def of meaning.definitions || []) {
        const text = typeof def.definition === 'string' ? def.definition.trim() : '';
        const key = text.toLowerCase();
        if (!text || seen.has(key)) continue;
        seen.add(key);
        senses.push({ partOfSpeech: meaning.partOfSpeech || '', definition: text });
        if (senses.length >= max) return senses;
      }
    }
  }
  return senses;
}

/** MyMemory response to a translation string, or null when it is unusable. */
export function mapMyMemory(data, word) {
  if (!data || Number(data.responseStatus) !== 200) return null;
  const text = data.responseData && typeof data.responseData.translatedText === 'string'
    ? data.responseData.translatedText.trim()
    : '';
  if (!text || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(text)) return null;
  if (text.toLowerCase() === word.toLowerCase()) return null;
  return text;
}

async function getJson(url, signal, fetchImpl) {
  const t = withTimeout(signal);
  try {
    const res = await fetchImpl(url, { signal: t.signal, credentials: 'omit' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    t.done();
  }
}

/**
 * @returns {Promise<{ kind: 'fallback' | 'notfound', word, senses, translation, translateUrl, wiktionaryUrl }>}
 */
export async function defineWithFallback({ word, sentence, signal, fetchImpl = fetch }) {
  const [dict, mm] = await Promise.all([
    getJson(DICT_URL + encodeURIComponent(word.toLowerCase()), signal, fetchImpl),
    getJson(`${MYMEMORY_URL}?q=${encodeURIComponent(word)}&langpair=en%7Cid`, signal, fetchImpl),
  ]);
  const senses = mapDictionaryEntries(dict);
  const translation = mapMyMemory(mm, word);
  return {
    kind: senses.length || translation ? 'fallback' : 'notfound',
    word,
    senses,
    translation,
    translateUrl: translateSentenceUrl(sentence),
    wiktionaryUrl: wiktionaryUrl(word),
  };
}
