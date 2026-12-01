import { describe, expect, it, vi } from 'vitest';
import {
  BadModelOutputError, ModelTimeoutError, ModelUnavailableError,
  MAX_OUTPUT_TOKENS, buildMessages, callModel, describeShape, extractPayload, normalizePos,
  parseModelOutput, repairJsonText,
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

  describe('Gemma 4 / OpenAI-style shapes', () => {
    const json = JSON.stringify(GOOD_OUTPUT);
    it.each([
      ['content as JSON string', { choices: [{ message: { content: json }, finish_reason: 'stop' }] }],
      ['content already an object', { choices: [{ message: { content: GOOD_OUTPUT } }] }],
      ['content as text parts', { choices: [{ message: { content: [{ type: 'text', text: json }] } }] }],
      ['content in ```json fences with a preamble', { choices: [{ message: { content: `Here you go:\n\`\`\`json\n${json}\n\`\`\`\nHope it helps.` } }] }],
      ['reasoning beside the answer', { choices: [{ message: { reasoning_content: 'The user wants...', content: json } }] }],
      ['message.parsed', { choices: [{ message: { content: null, parsed: GOOD_OUTPUT } }] }],
      ['choices[0].text', { choices: [{ text: json }] }],
      ['{ result } envelope', { result: { response: GOOD_OUTPUT } }],
      ['response null with choices', { response: null, choices: [{ message: { content: json } }] }],
      ['bare object', GOOD_OUTPUT],
      ['bare string', json],
      ['single-item array', { response: [GOOD_OUTPUT] }],
      ['nested under a key', { response: { definition: GOOD_OUTPUT } }],
    ])('accepts %s', (_name, result) => {
      expect(parseModelOutput(result)).toEqual(GOOD_OUTPUT);
    });

    it('maps snake_case and alternate field names', () => {
      const out = parseModelOutput({ response: {
        base_form: 'ward', part_of_speech: 'Noun', definition: GOOD_OUTPUT.meaning,
        example_sentence: GOOD_OUTPUT.example, indonesian: GOOD_OUTPUT.translation, confidence: 0.9,
      } });
      expect(out).toEqual(GOOD_OUTPUT);
    });

    it('ignores extra keys', () => {
      expect(parseModelOutput({ response: { ...GOOD_OUTPUT, notes: 'x', senses: [] } })).toEqual(GOOD_OUTPUT);
    });

    it('clips an over-long meaning or example at a word boundary', () => {
      const long = `${'word '.repeat(60)}end.`;
      const out = parseModelOutput({ response: { ...GOOD_OUTPUT, meaning: long, example: long } });
      expect(out.meaning.length).toBeLessThanOrEqual(200);
      expect(out.meaning.endsWith('…')).toBe(true);
      expect(out.example.length).toBeLessThanOrEqual(160);
    });

    it('keeps output plain text', () => {
      const out = parseModelOutput({ response: { ...GOOD_OUTPUT, meaning: 'A room\u0007 for 3 > 2\npatients.' } });
      expect(out.meaning).toBe('A room for 3 2 patients.');
    });
  });

  it('normalizes descriptive parts of speech', () => {
    expect(normalizePos('noun (countable)')).toBe('noun');
    expect(normalizePos('Verb, transitive')).toBe('verb');
    expect(normalizePos('adj/adverb')).toBe('adjective');
    expect(normalizePos('thingy')).toBeNull();
  });

  it('extractPayload never returns reasoning text', () => {
    expect(extractPayload({ choices: [{ message: { content: null, reasoning_content: 'secret' } }] })).toBeNull();
  });

  it('describeShape reports structure only, never text', () => {
    const shape = describeShape({
      choices: [{ message: { role: 'assistant', content: 'harness ward sentence', reasoning_content: 'xyz' }, finish_reason: 'length' }],
      usage: { prompt_tokens: 120, completion_tokens: 200, total_tokens: 320 },
    });
    expect(shape).toEqual({
      type: 'object', keys: ['choices', 'usage'], choices: 1, finishReason: 'length',
      messageKeys: ['role', 'content', 'reasoning_content'], content: 'string', contentLength: 21,
      completion_tokens: 200, prompt_tokens: 120, total_tokens: 320,
    });
    expect(JSON.stringify(shape)).not.toMatch(/harness|ward|xyz/);
  });

  it('attaches the shape to BadModelOutputError', () => {
    try {
      parseModelOutput({ choices: [{ message: { content: null }, finish_reason: 'length' }] });
      throw new Error('expected a throw');
    } catch (e) {
      expect(e).toBeInstanceOf(BadModelOutputError);
      expect(e.shape).toMatchObject({ choices: 1, finishReason: 'length', content: 'null' });
    }
  });

  it.each([
    ['plain text', { response: 'I do not know.' }],
    ['broken JSON', { response: '{"lemma": "ward", "meaning": ' }],
    ['array', { response: [] }],
    ['null', null],
    ['missing translation', { response: { ...GOOD_OUTPUT, translation: undefined } }],
    ['empty meaning', { response: { ...GOOD_OUTPUT, meaning: '   ' } }],
    ['unknown POS', { response: { ...GOOD_OUTPUT, partOfSpeech: 'thingy' } }],
    ['translation too long', { response: { ...GOOD_OUTPUT, translation: 'kata '.repeat(20) } }],
    ['lemma too long', { response: { ...GOOD_OUTPUT, lemma: 'x'.repeat(49) } }],
    ['reasoning only, no content', { choices: [{ message: { content: null, reasoning_content: '{"lemma":"ward"}' }, finish_reason: 'length' }] }],
    ['truncated JSON content', { choices: [{ message: { content: '{"lemma":"ward","partOfSpeech":"noun","meaning":"A ro' }, finish_reason: 'length' }] }],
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
  it('passes OpenAI-style JSON-schema options, room for the answer, and no reasoning', async () => {
    const ai = { run: vi.fn(async () => ({ response: GOOD_OUTPUT })) };
    await callModel(ai, 'm', 'ward', 'the ward', 1000);
    const [model, opts] = ai.run.mock.calls[0];
    expect(model).toBe('m');
    expect(opts.max_tokens).toBe(MAX_OUTPUT_TOKENS);
    expect(opts.temperature).toBe(0.2);
    expect(opts.chat_template_kwargs).toEqual({ enable_thinking: false });
    expect(opts.response_format.type).toBe('json_schema');
    expect(opts.response_format.json_schema.name).toBe('definition');
    expect(opts.response_format.json_schema.schema.required).toContain('translation');
  });

  it('retries once without response_format when the model rejects it', async () => {
    const ai = { run: vi.fn()
      .mockRejectedValueOnce(new Error('5006: Error: invalid input: response_format.json_schema'))
      .mockResolvedValueOnce({ response: GOOD_OUTPUT }) };
    await expect(callModel(ai, 'm', 'w', 'w', 1000)).resolves.toEqual({ response: GOOD_OUTPUT });
    expect(ai.run).toHaveBeenCalledTimes(2);
    expect(ai.run.mock.calls[1][1].response_format).toBeUndefined();
  });

  it('does not retry on capacity or quota errors', async () => {
    const ai = { run: vi.fn(async () => { throw new Error('3040: Capacity temporarily exceeded'); }) };
    await expect(callModel(ai, 'm', 'w', 'w', 1000)).rejects.toBeInstanceOf(ModelUnavailableError);
    expect(ai.run).toHaveBeenCalledTimes(1);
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
