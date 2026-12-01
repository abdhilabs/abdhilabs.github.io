import { defineWithWorker, resetDefineClient, WorkerUnavailableError } from '../defineClient';

jest.mock('../turnstile', () => ({ turnstileEnabled: () => true, getTurnstileToken: jest.fn() }));

const OK = {
  v: 1, source: 'llm', model: 'm', cached: false, word: 'ward', lemma: 'ward',
  partOfSpeech: 'noun', meaning: 'a hospital room', example: 'He is on the ward.', translation: 'bangsal',
};

function res(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    headers: { get: (k) => headers[k] ?? null },
  };
}

const args = (fetchImpl, tokenFn = jest.fn().mockResolvedValue('tok')) => ({
  word: 'ward', sentence: 'On the ward.', fetchImpl, tokenFn,
});

beforeEach(() => resetDefineClient());

it('sends a Turnstile token first, then reuses the session', async () => {
  const exp = String(Math.floor(Date.now() / 1000) + 3600);
  const fetchImpl = jest.fn()
    .mockResolvedValueOnce(res(200, OK, { 'X-Define-Session': 'sess', 'X-Define-Session-Exp': exp }))
    .mockResolvedValueOnce(res(200, OK));
  const a = args(fetchImpl);
  const r = await defineWithWorker(a);
  expect(r).toMatchObject({ kind: 'llm', meaning: 'a hospital room', translation: 'bangsal', partOfSpeech: 'noun' });
  const [url, init] = fetchImpl.mock.calls[0];
  expect(url).toBe('/api/define');
  expect(init.method).toBe('POST');
  expect(JSON.parse(init.body)).toEqual({ v: 1, word: 'ward', sentence: 'On the ward.' });
  expect(init.headers['X-Turnstile-Token']).toBe('tok');

  await defineWithWorker(a);
  expect(fetchImpl.mock.calls[1][1].headers['X-Define-Session']).toBe('sess');
  expect(a.tokenFn).toHaveBeenCalledTimes(1);
});

it('retries once with a fresh token on 401', async () => {
  const fetchImpl = jest.fn()
    .mockResolvedValueOnce(res(401, { error: 'turnstile_required' }))
    .mockResolvedValueOnce(res(200, OK));
  const a = args(fetchImpl);
  await expect(defineWithWorker(a)).resolves.toMatchObject({ kind: 'llm' });
  expect(fetchImpl).toHaveBeenCalledTimes(2);
  expect(a.tokenFn).toHaveBeenCalledTimes(2);
});

it('gives up after a second 403', async () => {
  const fetchImpl = jest.fn().mockResolvedValue(res(403, { error: 'turnstile_failed' }));
  await expect(defineWithWorker(args(fetchImpl))).rejects.toBeInstanceOf(WorkerUnavailableError);
  expect(fetchImpl).toHaveBeenCalledTimes(2);
});

it('does not retry origin_not_allowed', async () => {
  const fetchImpl = jest.fn().mockResolvedValue(res(403, { error: 'origin_not_allowed' }));
  await expect(defineWithWorker(args(fetchImpl))).rejects.toMatchObject({ reason: 'origin_not_allowed' });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});

it('skips the worker for a while after 429', async () => {
  const fetchImpl = jest.fn().mockResolvedValue(res(429, { error: 'rate_limited' }));
  await expect(defineWithWorker(args(fetchImpl))).rejects.toMatchObject({ reason: 'rate_limited' });
  await expect(defineWithWorker(args(fetchImpl))).rejects.toMatchObject({ reason: 'rate_limited_recently' });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});

it('returns invalid on 400', async () => {
  const fetchImpl = jest.fn().mockResolvedValue(res(400, { error: 'invalid_input' }));
  await expect(defineWithWorker(args(fetchImpl))).resolves.toEqual({ kind: 'invalid' });
});

it('maps 5xx and network errors to WorkerUnavailableError', async () => {
  await expect(defineWithWorker(args(jest.fn().mockResolvedValue(res(502, {})))))
    .rejects.toMatchObject({ reason: 'http_502' });
  await expect(defineWithWorker(args(jest.fn().mockRejectedValue(new TypeError('net')))))
    .rejects.toMatchObject({ reason: 'network_or_timeout' });
});

it('rejects a malformed success body', async () => {
  await expect(defineWithWorker(args(jest.fn().mockResolvedValue(res(200, { v: 1 })))))
    .rejects.toMatchObject({ reason: 'bad_response' });
});
