// Word and sentence extraction for tap-to-define. Pure helpers plus a couple
// of DOM helpers; no React.

import { MAX_SENTENCE_CHARS } from '../../config/define';

const LETTER = /[\p{L}\p{M}]/u;
const JOINER = /['\u2019\u02BC-]/u;
export const WORD_RE = /^\p{L}[\p{L}\p{M}'-]*( \p{L}[\p{L}\p{M}'-]*){0,3}$/u;

/** Curly quotes to straight, collapse whitespace, trim punctuation around it. */
export function normalizeWord(raw) {
  if (typeof raw !== 'string') return '';
  let w = raw
    .normalize('NFC')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  w = w.replace(/^[^\p{L}]+/u, '').replace(/[^\p{L}\p{M}]+$/u, '');
  // Possessive plural ("agents'") loses its trailing apostrophe above; keep
  // "'s" as part of the word only when it is a contraction like "don't".
  if (w.length === 0 || w.length > 48 || !WORD_RE.test(w)) return '';
  return w;
}

function isWordChar(text, i) {
  const ch = text[i];
  if (ch === undefined) return false;
  if (LETTER.test(ch)) return true;
  // An apostrophe or hyphen counts only between two letters.
  return JOINER.test(ch) && LETTER.test(text[i - 1] || '') && LETTER.test(text[i + 1] || '');
}

/**
 * Expand an offset inside `text` to the surrounding word.
 * @returns {{ start: number, end: number, word: string } | null}
 */
export function expandWord(text, offset) {
  if (!text) return null;
  let i = Math.min(Math.max(offset, 0), text.length);
  // Tapping just after the last letter lands on offset === end of word.
  if (!isWordChar(text, i) && isWordChar(text, i - 1)) i -= 1;
  if (!isWordChar(text, i)) return null;
  let start = i;
  let end = i + 1;
  while (start > 0 && isWordChar(text, start - 1)) start -= 1;
  while (end < text.length && isWordChar(text, end)) end += 1;
  const word = normalizeWord(text.slice(start, end));
  return word ? { start, end, word } : null;
}

/**
 * Sentence around [start, end) in `text`, clipped to MAX_SENTENCE_CHARS and
 * centred on the word. Always contains the word.
 */
export function extractSentence(text, start, end, max = MAX_SENTENCE_CHARS) {
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  let from = start;
  while (from > 0 && !/[.!?]/.test(text[from - 1])) from -= 1;
  let to = end;
  while (to < text.length && !/[.!?]/.test(text[to])) to += 1;
  if (to < text.length) to += 1; // keep the closing punctuation
  let sentence = text.slice(from, to);
  if (sentence.length > max) {
    const wordLen = end - start;
    const room = Math.max(0, max - wordLen);
    let a = Math.max(from, start - Math.floor(room / 2));
    let b = Math.min(to, a + max);
    a = Math.max(from, b - max);
    sentence = text.slice(a, b);
  }
  return clean(sentence);
}

const IGNORE_SELECTOR = 'a, button, pre, code, kbd, input, textarea, select, [data-define-ignore]';

/** True when a tap on `el` must not open the popup. */
export function isIgnoredTarget(el) {
  if (!el || typeof el.closest !== 'function') return true;
  return Boolean(el.closest(IGNORE_SELECTOR));
}

const BLOCK_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, dd, dt, figcaption';

export function closestBlock(node, root) {
  const el = node && (node.nodeType === 1 ? node : node.parentElement);
  const block = el && el.closest(BLOCK_SELECTOR);
  if (block && root && !root.contains(block)) return null;
  return block || null;
}

/** Character offset of (node, offset) inside `block`'s textContent. */
export function offsetWithin(block, node, offset) {
  const doc = block.ownerDocument;
  const range = doc.createRange();
  range.setStart(block, 0);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** Caret (text node + offset) under a viewport point, or null. */
export function caretFromPoint(doc, x, y) {
  if (typeof doc.caretPositionFromPoint === 'function') {
    const pos = doc.caretPositionFromPoint(x, y);
    if (pos && pos.offsetNode) return { node: pos.offsetNode, offset: pos.offset };
  }
  if (typeof doc.caretRangeFromPoint === 'function') {
    const range = doc.caretRangeFromPoint(x, y);
    if (range) return { node: range.startContainer, offset: range.startOffset };
  }
  return null;
}

/**
 * Turn a caret or a short selection into a lookup target.
 * @returns {{ word: string, sentence: string, range: Range } | null}
 */
export function targetFromCaret(root, node, offset) {
  if (!node || node.nodeType !== 3) return null;
  if (isIgnoredTarget(node.parentElement)) return null;
  const hit = expandWord(node.data, offset);
  if (!hit) return null;
  const block = closestBlock(node, root);
  if (!block) return null;
  const doc = node.ownerDocument;
  const range = doc.createRange();
  range.setStart(node, hit.start);
  range.setEnd(node, hit.end);
  const blockText = block.textContent || '';
  const s = offsetWithin(block, node, hit.start);
  return { word: hit.word, sentence: extractSentence(blockText, s, s + (hit.end - hit.start)), range };
}

export function targetFromSelection(root, selection) {
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  if (isIgnoredTarget(startEl)) return null;
  const word = normalizeWord(range.toString());
  if (!word) return null;
  const block = closestBlock(range.startContainer, root);
  if (!block || !block.contains(range.endContainer)) return null;
  const s = offsetWithin(block, range.startContainer, range.startOffset);
  const e = offsetWithin(block, range.endContainer, range.endOffset);
  return { word, sentence: extractSentence(block.textContent || '', s, e), range: range.cloneRange() };
}

export function translateSentenceUrl(sentence) {
  return `https://translate.google.com/?sl=en&tl=id&op=translate&text=${encodeURIComponent(sentence)}`;
}

export function wiktionaryUrl(word) {
  return `https://en.wiktionary.org/wiki/${encodeURIComponent(word.toLowerCase().replace(/ /g, '_'))}`;
}
