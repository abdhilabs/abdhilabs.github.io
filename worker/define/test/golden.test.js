import { describe, expect, it } from 'vitest';
import golden from './golden.json' with { type: 'json' };
import { validateInput } from '../src/validate.js';
import { grade } from '../scripts/golden.mjs';

describe('golden set file', () => {
  it('has about 30 cases including the known traps', () => {
    expect(golden.cases.length).toBeGreaterThanOrEqual(30);
    const words = golden.cases.map((c) => c.word);
    for (const w of ['ward', 'ship', 'bank', 'iOS', 'harness']) expect(words).toContain(w);
  });

  it('every case passes Worker input validation and has a unique id', () => {
    const ids = new Set();
    for (const c of golden.cases) {
      expect(validateInput({ v: 1, word: c.word, sentence: c.sentence }), c.id).toMatchObject({ ok: true });
      expect(ids.has(c.id), c.id).toBe(false);
      ids.add(c.id);
    }
  });

  it('grade() flags avoid-words and missing expect-words', () => {
    const c = { expectAny: ['hospital'], avoidAny: ['guard'] };
    expect(grade(c, { meaning: 'A room in a hospital.' })).toBe('ok?');
    expect(grade(c, { meaning: 'A guard.' })).toBe('WRONG?');
    expect(grade(c, { meaning: 'A room.' })).toBe('CHECK');
    expect(grade(c, { error: 'x' })).toBe('ERROR');
  });
});
