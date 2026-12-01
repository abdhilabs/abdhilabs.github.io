// Input normalization and validation for POST /define.
// Rules follow docs in README.md (spec §4.3).

export const MAX_BODY_BYTES = 2048;
export const MAX_WORD_CHARS = 48;
export const MAX_SENTENCE_CHARS = 400;

const WORD_RE = /^\p{L}[\p{L}\p{M}'-]*( \p{L}[\p{L}\p{M}'-]*){0,3}$/u;
// C0/C1 control characters (tab/newline are collapsed later as whitespace).
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;

/**
 * NFC, typographic quotes -> ASCII, strip control chars, collapse whitespace, trim.
 * @param {string} s
 */
export function normalizeText(s) {
  return s
    .normalize('NFC')
    .replace(/[\u2018\u2019\u02BC\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(CONTROL_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @param {unknown} body parsed JSON
 * @returns {{ ok: true, word: string, sentence: string } | { ok: false, message: string }}
 */
export function validateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Body must be a JSON object.' };
  }
  const { v, word, sentence } = /** @type {Record<string, unknown>} */ (body);
  if (v !== 1) return { ok: false, message: 'Unsupported version; expected v: 1.' };
  if (typeof word !== 'string' || typeof sentence !== 'string') {
    return { ok: false, message: 'word and sentence must be strings.' };
  }
  const w = normalizeText(word);
  const s = normalizeText(sentence);
  if (w.length < 1 || w.length > MAX_WORD_CHARS) {
    return { ok: false, message: `word must be 1-${MAX_WORD_CHARS} characters.` };
  }
  if (!WORD_RE.test(w)) {
    return { ok: false, message: 'word must be 1-4 words made of letters, apostrophes or hyphens.' };
  }
  if (s.length < 1 || s.length > MAX_SENTENCE_CHARS) {
    return { ok: false, message: `sentence must be 1-${MAX_SENTENCE_CHARS} characters.` };
  }
  if (!s.toLowerCase().includes(w.toLowerCase())) {
    return { ok: false, message: 'word must appear in sentence.' };
  }
  return { ok: true, word: w, sentence: s };
}
