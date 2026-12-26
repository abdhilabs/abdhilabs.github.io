// Heading ids and contents-rail data for article views.

// Lowercase slug: strip punctuation, collapse whitespace to single hyphens.
export const slugifyHeading = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

// Extract level-2 headings from markdown (outside fenced code blocks) in order.
// Only `##` headings appear in the "On this page" rail (spec §4.4).
export const extractH2 = (markdown) => {
  const headings = [];
  let inFence = false;
  String(markdown || '').split('\n').forEach((line) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    const match = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) return;
    const text = match[1].replace(/[*_`~]/g, '').trim();
    if (!text) return;
    headings.push({ id: slugifyHeading(text), text });
  });
  return headings;
};
