import { describe, expect, it, vi } from 'vitest';
import {
  BadModelOutputError, ModelTimeoutError, ModelUnavailableError,
  buildMessages, callModel, parseModelOutput, repairJsonText,
} from '../src/model.js';
import { GOOD_OUTPUT } from './helpers.js';

describe('buildMessages', () => {
  it('puts the sentence only in the user message, marked as data', () => {
    const [sys, user] = buildMessages('ward', 'on the ward');
    expect(sys.role).toBe('system');
    expect(sys.content).toMatch(/untrusted data/);
    expect(user.content).toBe('WORD: ward\nSENTENCE: on the ward');
  });
});

describe('parseModelOutput', () => {
  it('accepts a JSON string in { response }', () => {
    expect(parseModelOutput({ response: JSON.stringify(GOOD_OUTPUT) })).toEqual(GOOD_OUTPUT);
  });

  it('accepts an already-parsed object (JSON mode)', () => {
    expect(parseModelOutput({ response: GOOD_OUTPUT })).toEqual(GOOD_OUTPUT);
  });

  it('accepts OpenAI-style choices', () => {
    expect(parseModelOutput({ choices: [{ message: { content: JSON.stringify(GOOD_OUTPUT) } }] })).toEqual(GOOD_OUTPUT);
  });

  it('repairs code fences, chatter and trailing commas', () => {
    const text = 'Sure!\n```json\n{"lemma":"ward","partOfSpeech":"Noun","meaning":"A hospital room.","example":"","translation":"bangsal",}\n```';
    expect(parseModelOutput({ response: text })).toEqual({
      lemma: 'ward', partOfSpeech: 'noun', meaning: 'A hospital room.', example: '', translation: 'bangsal',
    });
  });

  it('maps part-of-speech aliases', () => {
    expect(parseModelOutput({ response: { ...GOOD_OUTPUT, partOfSpeech: 'phrasal verb' } }).partOfSpeech).toBe('phrase');
    expect(parseModelOutput({ response: { ...GOOD_OUTPUT, partOfSpeech: 'adj.' } }).partOfSpeech).toBe('adjective');
  });

  it('defaults a missing example to empty string', () => {
    const { example, ...rest } = GOOD_OUTPUT;
    expect(parseModelOutput({ response: rest }).example).toBe('');
  });

  it.each([
    ['plain text', { response: 'I do not know.' }],
    ['broken JSON', { response: '{"lemma": "ward", "meaning": ' }],
    ['array', { response: [] }],
    ['null', null],
    ['missing translation', { response: { ...GOOD_OUTPUT, translation: undefined } }],
    ['empty meaning', { response: { ...GOOD_OUTPUT, meaning: '   ' } }],
    ['unknown POS', { response: { ...GOOD_OUTPUT, partOfSpeech: 'thingy' } }],
    ['meaning too long', { response: { ...GOOD_OUTPUT, meaning: 'a'.repeat(201) } }],
    ['HTML in output', { response: { ...GOOD_OUTPUT, meaning: '<script>x</script>' } }],
  ])('rejects %s', (_name, result) => {
    expect(() => parseModelOutput(result)).toThrow(BadModelOutputError);
  });
});

describe('repairJsonText', () => {
  it('handles braces inside strings', () => {
    expect(repairJsonText('x {"a":"}{","b":1} y')).toBe('{"a":"}{","b":1}');
  });
  it('returns null without an object', () => {
    expect(repairJsonText('nothing')).toBeNull();
  });
});

describe('callModel', () => {
  it('passes JSON-mode options and small max_tokens', async () => {
    const ai = { run: vi.fn(async () => ({ response: GOOD_OUTPUT })) };
    await callModel(ai, 'm', 'ward', 'the ward', 1000);
    const [model, opts] = ai.run.mock.calls[0];
    expect(model).toBe('m');
    expect(opts.max_tokens).toBe(200);
    expect(opts.temperature).toBe(0.2);
    expect(opts.response_format.type).toBe('json_schema');
  });

  it('times out', async () => {
    const ai = { run: vi.fn(() => new Promise(() => {})) };
    await expect(callModel(ai, 'm', 'w', 'w', 20)).rejects.toBeInstanceOf(ModelTimeoutError);
  });

  it('wraps AI errors (e.g. daily allocation exhausted) as unavailable', async () => {
    const ai = { run: vi.fn(async () => { throw new Error('4006: daily free allocation exceeded'); }) };
    await expect(callModel(ai, 'm', 'w', 'w', 1000)).rejects.toBeInstanceOf(ModelUnavailableError);
  });

  it('treats a missing binding as unavailable', async () => {
    await expect(callModel(undefined, 'm', 'w', 'w', 1000)).rejects.toBeInstanceOf(ModelUnavailableError);
  });
});
