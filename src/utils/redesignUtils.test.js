import { slugifyHeading, extractH2 } from './headings';
import { projectStackLine } from './projectStack';
import { calculateReadingTime } from './blogUtils';
import { projectsData } from '../data/mock';

describe('heading ids and contents rail', () => {
  it('slugifies heading text predictably', () => {
    expect(slugifyHeading('From Callbacks to Async/Await')).toBe('from-callbacks-to-asyncawait');
    expect(slugifyHeading('Old habits have evidence on their side')).toBe('old-habits-have-evidence-on-their-side');
    expect(slugifyHeading('  “Quoted” — dash  ')).toBe('quoted-dash');
  });

  it('extracts only h2 headings outside fenced code', () => {
    const md = [
      '# Title',
      '## First Section',
      '```md',
      '## Not a heading',
      '```',
      '### Sub heading',
      '## Second *Section*',
    ].join('\n');
    expect(extractH2(md)).toEqual([
      { id: 'first-section', text: 'First Section' },
      { id: 'second-section', text: 'Second Section' },
    ]);
  });

  it('keeps page headings slug-matched to markdown', () => {
    expect(slugifyHeading('Async/Await')).toBe('asyncawait');
  });
});

describe('home project stack line', () => {
  it('derives each card stack from real project tech', () => {
    const byName = Object.fromEntries(projectsData.map((p) => [p.name, projectStackLine(p)]));
    expect(byName.Socgent).toBe('iOS · SwiftUI · TCA · SwiftData');
    expect(byName.Blockr).toBe('iOS & macOS · SwiftUI · TCA · SQLite');
    expect(byName.HeliqSDK).toBe('iOS & macOS · Swift · WebSocket');
  });
});

describe('reading time', () => {
  it('rounds up and keeps the existing wording', () => {
    expect(calculateReadingTime('word '.repeat(200))).toBe('1 min read');
    expect(calculateReadingTime('word '.repeat(201))).toBe('2 min read');
  });
});
