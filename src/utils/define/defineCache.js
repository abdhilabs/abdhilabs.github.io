// Two-level cache for lookups: in-memory Map, then localStorage.
// Key = lowercased word + hash of the lowercased sentence, so the same word in
// a different sentence is looked up again (that is the point of the feature).

const STORAGE_KEY = 'abdhi:define:v1';
const MAX_ENTRIES = 300;
const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;
// A fallback answer usually means the Worker was briefly unavailable, so keep
// it only for a few minutes; the next tap after that tries the Worker again.
export const TTL = { llm: 30 * DAY, fallback: 10 * MINUTE };

const memory = new Map();

/** FNV-1a 32-bit, twice with different seeds: a cache key, not security. */
function hash(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export function cacheKey(word, sentence) {
  return `${word.toLowerCase()}|${hash(sentence.toLowerCase())}`;
}

function storage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readStore() {
  const ls = storage();
  if (!ls) return { model: null, entries: {} };
  try {
    const parsed = JSON.parse(ls.getItem(STORAGE_KEY) || 'null');
    if (parsed && typeof parsed === 'object' && parsed.entries) return parsed;
  } catch {
    /* corrupt: start over */
  }
  return { model: null, entries: {} };
}

function writeStore(store) {
  const ls = storage();
  if (!ls) return;
  const keys = Object.keys(store.entries);
  if (keys.length > MAX_ENTRIES) {
    keys
      .sort((a, b) => store.entries[a].used - store.entries[b].used)
      .slice(0, keys.length - MAX_ENTRIES)
      .forEach((k) => delete store.entries[k]);
  }
  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Quota exceeded: drop the least recently used half and try once more.
    const sorted = Object.keys(store.entries).sort((a, b) => store.entries[a].used - store.entries[b].used);
    sorted.slice(0, Math.ceil(sorted.length / 2)).forEach((k) => delete store.entries[k]);
    try {
      ls.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      /* give up silently; memory cache still works */
    }
  }
}

function fresh(entry, model, now) {
  if (!entry || !entry.value) return false;
  const ttl = TTL[entry.value.kind] || 0;
  if (now - entry.saved > ttl) return false;
  if (entry.value.kind === 'llm' && model && entry.value.model && entry.value.model !== model) return false;
  return true;
}

export function getCached(word, sentence, now = Date.now()) {
  const key = cacheKey(word, sentence);
  const store = readStore();
  const mem = memory.get(key);
  if (fresh(mem, store.model, now)) return mem.value;
  const entry = store.entries[key];
  if (fresh(entry, store.model, now)) {
    entry.used = now;
    memory.set(key, entry);
    writeStore(store);
    return entry.value;
  }
  return null;
}

/** Store an `llm` or `fallback` result. Errors are never cached. */
export function setCached(word, sentence, value, now = Date.now()) {
  if (!value || (value.kind !== 'llm' && value.kind !== 'fallback')) return;
  const key = cacheKey(word, sentence);
  const entry = { value, saved: now, used: now };
  memory.set(key, entry);
  const store = readStore();
  if (value.kind === 'llm' && value.model && store.model !== value.model) {
    // Model changed: old LLM answers are stale.
    Object.keys(store.entries).forEach((k) => {
      if (store.entries[k].value.kind === 'llm') delete store.entries[k];
    });
    store.model = value.model;
  }
  store.entries[key] = entry;
  writeStore(store);
}

export function clearDefineCache() {
  memory.clear();
  const ls = storage();
  if (ls) ls.removeItem(STORAGE_KEY);
}
