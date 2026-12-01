import { describe, expect, it } from 'vitest';
import { cacheKey, sha256Hex } from '../src/cache.js';

describe('cacheKey', () => {
  it('includes version, model, lowercased word and a 32-char sentence hash', async () => {
    const k = await cacheKey('@cf/x/model', 'Ward', 'On the ward.');
    expect(k).toMatch(/^define:v1:@cf\/x\/model:ward:[0-9a-f]{32}$/);
  });

  it('is case-insensitive for word and sentence', async () => {
    expect(await cacheKey('m', 'Ward', 'On the WARD.')).toBe(await cacheKey('m', 'ward', 'on the ward.'));
  });

  it('differs by sentence (context) and by model', async () => {
    const a = await cacheKey('m', 'bank', 'We sat on the river bank.');
    const b = await cacheKey('m', 'bank', 'I went to the bank to pay.');
    const c = await cacheKey('m2', 'bank', 'We sat on the river bank.');
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
  });

  it('sha256Hex matches a known vector', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
