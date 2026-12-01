import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DefinableArticle from '../DefinableArticle';
import useWordDefinition from '../../../hooks/useWordDefinition';
import { clearDefineCache } from '../../../utils/define/defineCache';
import { WorkerUnavailableError } from '../../../utils/define/defineClient';

const LLM = {
  kind: 'llm', word: 'ward', lemma: 'ward', partOfSpeech: 'noun',
  meaning: 'a room in a hospital for patients', example: 'She was moved to a ward.', translation: 'bangsal', model: 'm',
};

function setup({ worker, fallback } = {}) {
  const w = worker || jest.fn().mockResolvedValue(LLM);
  const f = fallback || jest.fn();
  const hook = () => useWordDefinition({ worker: w, fallback: f });
  const utils = render(
    <DefinableArticle lookupHook={hook}>
      <p>She spent three nights on the ward after surgery. Read <a href="#docs">the docs</a> or run <code>yarn</code>.</p>
    </DefinableArticle>,
  );
  return { ...utils, worker: w, fallback: f };
}

// jsdom has no caretRangeFromPoint; point it at a word in the paragraph.
function tapWord(word, el = screen.getByText(/She spent/)) {
  const node = el.firstChild;
  const offset = node.data.indexOf(word) + 1;
  document.caretRangeFromPoint = () => {
    const r = document.createRange();
    r.setStart(node, offset);
    r.collapse(true);
    return r;
  };
  fireEvent.click(el, { clientX: 10, clientY: 10 });
}

beforeEach(() => {
  clearDefineCache();
  localStorage.clear();
  window.getSelection().removeAllRanges();
});
afterEach(() => { delete document.caretRangeFromPoint; });

it('opens a popup with meaning, part of speech, example, and translation', async () => {
  const { worker } = setup();
  tapWord('ward');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(worker).toHaveBeenCalledWith(expect.objectContaining({
    word: 'ward', sentence: 'She spent three nights on the ward after surgery.',
  }));
  expect(await screen.findByText('a room in a hospital for patients')).toBeInTheDocument();
  expect(screen.getByText('noun')).toBeInTheDocument();
  expect(screen.getByText('She was moved to a ward.')).toBeInTheDocument();
  expect(screen.getByText('bangsal')).toBeInTheDocument();
  expect(screen.getByText(/AI-generated/)).toBeInTheDocument();
});

it('shows a loading state while waiting', async () => {
  let resolve;
  const worker = jest.fn(() => new Promise((r) => { resolve = r; }));
  setup({ worker });
  tapWord('nights');
  expect(screen.getByText(/Looking up/)).toBeInTheDocument();
  await act(async () => resolve({ ...LLM, word: 'nights', lemma: 'night' }));
  expect(await screen.findByText('bangsal')).toBeInTheDocument();
});

it('does not open on links or code', () => {
  const { worker } = setup();
  fireEvent.click(screen.getByText('the docs'));
  fireEvent.click(screen.getByText('yarn'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(worker).not.toHaveBeenCalled();
});

it('closes on Escape and on the close button', async () => {
  setup();
  tapWord('ward');
  await screen.findByText('bangsal');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  tapWord('ward');
  fireEvent.click(await screen.findByRole('button', { name: /close definition/i }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('uses the dictionary fallback with a sentence translate link', async () => {
  const worker = jest.fn().mockRejectedValue(new WorkerUnavailableError('http_503'));
  const fallback = jest.fn().mockResolvedValue({
    kind: 'fallback', word: 'ward', translation: 'bangsal',
    senses: [{ partOfSpeech: 'noun', definition: 'A room in a hospital.' }, { partOfSpeech: 'verb', definition: 'To guard.' }],
    translateUrl: 'https://translate.google.com/?sl=en&tl=id&op=translate&text=x', wiktionaryUrl: 'https://en.wiktionary.org/wiki/ward',
  });
  setup({ worker, fallback });
  tapWord('ward');
  expect(await screen.findByTestId('fallback-badge')).toHaveTextContent('Dictionary result — may not match this sentence');
  expect(screen.getByText('A room in a hospital.')).toBeInTheDocument();
  expect(screen.getByText('To guard.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /translate this sentence/i })).toHaveAttribute('href', expect.stringContaining('translate.google.com'));
  expect(screen.getByText(/CC BY-SA 3.0/)).toBeInTheDocument();
});

it('says when nothing was found', async () => {
  const worker = jest.fn().mockRejectedValue(new WorkerUnavailableError('network_or_timeout'));
  const fallback = jest.fn().mockResolvedValue({
    kind: 'notfound', word: 'ward', senses: [], translation: null, translateUrl: 'https://t', wiktionaryUrl: 'https://w',
  });
  setup({ worker, fallback });
  tapWord('ward');
  expect(await screen.findByText('No definition found.')).toBeInTheDocument();
});

it('serves a repeat lookup from cache', async () => {
  const { worker } = setup();
  tapWord('ward');
  await screen.findByText('bangsal');
  fireEvent.keyDown(document, { key: 'Escape' });
  tapWord('ward');
  await waitFor(() => expect(screen.getByText('bangsal')).toBeInTheDocument());
  expect(worker).toHaveBeenCalledTimes(1);
});

it('looks up a keyboard selection with "d"', async () => {
  const { container, worker } = setup();
  const node = screen.getByText(/She spent/).firstChild;
  const start = node.data.indexOf('surgery');
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, start + 'surgery'.length);
  window.getSelection().addRange(range);
  fireEvent.keyDown(container.firstChild, { key: 'd' });
  await screen.findByRole('dialog');
  expect(worker).toHaveBeenCalledWith(expect.objectContaining({ word: 'surgery' }));
});
