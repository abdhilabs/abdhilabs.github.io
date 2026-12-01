import { describe, expect, it } from 'vitest';
import { normalizeText, validateInput } from '../src/validate.js';

const S = 'She spent three nights on the surgical ward after the operation.';

describe('normalizeText', () => {
  it('normalizes curly apostrophes, control chars and whitespace', () => {
    expect(normalizeText('  don\u2019t\u0007   stop\n\tnow ')).toBe("don't stop now");
  });
});

describe('validateInput', () => {
  it('accepts a normal word in its sentence', () => {
    expect(validateInput({ v: 1, word: 'ward', sentence: S })).toEqual({ ok: true, word: 'ward', sentence: S });
  });

  it('accepts phrases up to 4 words, hyphens and apostrophes', () => {
    expect(validateInput({ v: 1, word: 'look up', sentence: 'I had to look up the word.' }).ok).toBe(true);
    expect(validateInput({ v: 1, word: 'front-end', sentence: 'The front-end team shipped.' }).ok).toBe(true);
    expect(validateInput({ v: 1, word: 'don\u2019t', sentence: "Please don't go." }).ok).toBe(true);
    expect(validateInput({ v: 1, word: 'a b c d e', sentence: 'a b c d e' }).ok).toBe(false);
  });

  it('is case-insensitive for the word-in-sentence check', () => {
    expect(validateInput({ v: 1, word: 'iOS', sentence: 'I build apps for IOS and macOS.' }).ok).toBe(true);
  });

  it.each([
    [null, 'not an object'],
    [[], 'array'],
    [{ word: 'ward', sentence: S }, 'missing v'],
    [{ v: 2, word: 'ward', sentence: S }, 'wrong v'],
    [{ v: 1, word: 5, sentence: S }, 'non-string word'],
    [{ v: 1, word: '', sentence: S }, 'empty word'],
    [{ v: 1, word: 'x'.repeat(49), sentence: 'x'.repeat(49) }, 'word too long'],
    [{ v: 1, word: '123', sentence: 'I have 123 apples.' }, 'digits'],
    [{ v: 1, word: 'ward!', sentence: S }, 'punctuation'],
    [{ v: 1, word: '<b>', sentence: 'a <b> tag' }, 'markup'],
    [{ v: 1, word: 'ward', sentence: '' }, 'empty sentence'],
    [{ v: 1, word: 'ward', sentence: `ward ${'a'.repeat(400)}` }, 'sentence too long'],
    [{ v: 1, word: 'hospital', sentence: S }, 'word not in sentence'],
  ])('rejects %j (%s)', (body) => {
    expect(validateInput(body).ok).toBe(false);
  });
});
