import { defineWithFallback, mapDictionaryEntries, mapMyMemory } from '../fallbackProviders';

const ENTRIES = [{
  word: 'ward',
  meanings: [
    { partOfSpeech: 'noun', definitions: [{ definition: 'A room in a hospital.' }, { definition: 'A person under guardianship.' }, { definition: 'A room in a hospital.' }] },
    { partOfSpeech: 'verb', definitions: [{ definition: 'To guard.' }, { definition: 'To fend off.' }] },
  ],
}];

it('maps up to three distinct senses', () => {
  expect(mapDictionaryEntries(ENTRIES)).toEqual([
    { partOfSpeech: 'noun', definition: 'A room in a hospital.' },
    { partOfSpeech: 'noun', definition: 'A person under guardianship.' },
    { partOfSpeech: 'verb', definition: 'To guard.' },
  ]);
  expect(mapDictionaryEntries({ title: 'No Definitions Found' })).toEqual([]);
});

it('maps MyMemory and drops warnings or echoes', () => {
  expect(mapMyMemory({ responseStatus: 200, responseData: { translatedText: 'bangsal' } }, 'ward')).toBe('bangsal');
  expect(mapMyMemory({ responseStatus: 200, responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL' } }, 'ward')).toBeNull();
  expect(mapMyMemory({ responseStatus: 200, responseData: { translatedText: 'Ward' } }, 'ward')).toBeNull();
  expect(mapMyMemory({ responseStatus: 429 }, 'ward')).toBeNull();
});

it('combines both providers with links', async () => {
  const fetchImpl = jest.fn((url) => Promise.resolve({
    ok: true,
    json: async () => (url.includes('dictionaryapi')
      ? ENTRIES
      : { responseStatus: 200, responseData: { translatedText: 'bangsal' } }),
  }));
  const r = await defineWithFallback({ word: 'ward', sentence: 'On the ward.', fetchImpl });
  expect(r.kind).toBe('fallback');
  expect(r.senses).toHaveLength(3);
  expect(r.translation).toBe('bangsal');
  expect(r.translateUrl).toContain('text=On%20the%20ward.');
  expect(fetchImpl.mock.calls[1][0]).toContain('langpair=en%7Cid');
});

it('reports notfound when both fail', async () => {
  const fetchImpl = jest.fn().mockResolvedValue({ ok: false, json: async () => ({}) });
  const r = await defineWithFallback({ word: 'zzzq', sentence: 'zzzq.', fetchImpl });
  expect(r.kind).toBe('notfound');
});
