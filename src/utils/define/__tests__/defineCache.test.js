import { cacheKey, clearDefineCache, getCached, setCached, TTL } from '../defineCache';

const llm = (model = 'm1') => ({ kind: 'llm', word: 'ward', meaning: 'a hospital room', translation: 'bangsal', model });

beforeEach(() => {
  clearDefineCache();
  localStorage.clear();
  jest.useRealTimers();
});

it('keys by word and sentence', () => {
  expect(cacheKey('Ward', 'A b.')).toBe(cacheKey('ward', 'A b.'));
  expect(cacheKey('ward', 'A b.')).not.toBe(cacheKey('ward', 'A c.'));
});

it('stores and reads back from memory and localStorage', () => {
  setCached('ward', 'On the ward.', llm());
  expect(getCached('ward', 'On the ward.')).toMatchObject({ meaning: 'a hospital room' });
  expect(localStorage.getItem('abdhi:define:v1')).toContain('bangsal');
});

it('survives a memory reset via localStorage', () => {
  setCached('ward', 'On the ward.', llm());
  const raw = localStorage.getItem('abdhi:define:v1');
  clearDefineCache();
  localStorage.setItem('abdhi:define:v1', raw);
  expect(getCached('ward', 'On the ward.')).toMatchObject({ translation: 'bangsal' });
});

it('expires entries after their TTL', () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-01T00:00:00Z'));
  setCached('ward', 'On the ward.', { kind: 'fallback', word: 'ward', senses: [], translation: 'x' });
  jest.setSystemTime(new Date(Date.now() + TTL.fallback + 1000));
  expect(getCached('ward', 'On the ward.')).toBeNull();
});

it('returns null for unknown keys', () => {
  expect(getCached('nope', 'Nope.')).toBeNull();
});
