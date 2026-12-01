import {
  expandWord, extractSentence, isIgnoredTarget, normalizeWord,
  targetFromCaret, targetFromSelection, translateSentenceUrl, wiktionaryUrl,
} from '../text';

describe('normalizeWord', () => {
  it('trims punctuation and curly quotes', () => {
    expect(normalizeWord('“ward,”')).toBe('ward');
    expect(normalizeWord('don’t')).toBe("don't");
    expect(normalizeWord('  state-of-the-art. ')).toBe('state-of-the-art');
  });
  it('rejects numbers, long phrases, and empty input', () => {
    expect(normalizeWord('2026')).toBe('');
    expect(normalizeWord('one two three four five')).toBe('');
    expect(normalizeWord('')).toBe('');
    expect(normalizeWord(null)).toBe('');
  });
  it('accepts up to four words', () => {
    expect(normalizeWord('carry on with it')).toBe('carry on with it');
  });
});

describe('expandWord', () => {
  const text = "The nurse's ward was quiet.";
  it('expands an offset inside a word', () => {
    expect(expandWord(text, 14)).toEqual({ start: 12, end: 16, word: 'ward' });
  });
  it('keeps apostrophes between letters', () => {
    expect(expandWord(text, 5).word).toBe("nurse's");
  });
  it('handles a tap just after the last letter', () => {
    expect(expandWord(text, 16).word).toBe('ward');
  });
  it('returns null on whitespace or punctuation', () => {
    expect(expandWord('a  b', 2)).toBeNull();
    expect(expandWord('...', 1)).toBeNull();
  });
});

describe('extractSentence', () => {
  it('returns the sentence around the word', () => {
    const t = 'First one. She sat on the ward bench! Last.';
    const s = t.indexOf('ward');
    expect(extractSentence(t, s, s + 4)).toBe('She sat on the ward bench!');
  });
  it('clips long sentences around the word', () => {
    const t = `${'a '.repeat(300)}target ${'b '.repeat(300)}`;
    const s = t.indexOf('target');
    const out = extractSentence(t, s, s + 6, 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out).toContain('target');
  });
});

describe('DOM helpers', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="root">
        <p id="p">The patient stayed on the ward. Then <a href="/x">link text</a> and <code>codeword</code>.</p>
      </div>`;
  });

  it('ignores links, code, and opted-out elements', () => {
    expect(isIgnoredTarget(document.querySelector('a'))).toBe(true);
    expect(isIgnoredTarget(document.querySelector('code'))).toBe(true);
    expect(isIgnoredTarget(document.getElementById('p'))).toBe(false);
    expect(isIgnoredTarget(null)).toBe(true);
  });

  it('builds a target from a caret', () => {
    const root = document.getElementById('root');
    const textNode = document.getElementById('p').firstChild;
    const t = targetFromCaret(root, textNode, textNode.data.indexOf('ward') + 1);
    expect(t.word).toBe('ward');
    expect(t.sentence).toBe('The patient stayed on the ward.');
  });

  it('returns null for a caret inside a link', () => {
    const root = document.getElementById('root');
    const linkText = document.querySelector('a').firstChild;
    expect(targetFromCaret(root, linkText, 2)).toBeNull();
  });

  it('builds a target from a short selection', () => {
    const root = document.getElementById('root');
    const textNode = document.getElementById('p').firstChild;
    const start = textNode.data.indexOf('stayed on');
    const range = document.createRange();
    range.setStart(textNode, start);
    range.setEnd(textNode, start + 'stayed on'.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const t = targetFromSelection(root, sel);
    expect(t.word).toBe('stayed on');
    expect(t.sentence).toBe('The patient stayed on the ward.');
  });
});

it('builds external URLs', () => {
  expect(translateSentenceUrl('Hi there.')).toBe('https://translate.google.com/?sl=en&tl=id&op=translate&text=Hi%20there.');
  expect(wiktionaryUrl('Carry On')).toBe('https://en.wiktionary.org/wiki/carry_on');
});
