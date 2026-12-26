// Shared helpers for the repo content scripts (seed + API CLI).
// Same front matter rules as src/utils/blogUtils.js: `key: value` lines,
// colons inside values are kept.

export function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return { data: {}, content: text.trim() };
  const data = {};
  match[1].split('\n').forEach((line) => {
    const [key, ...valueParts] = line.split(':');
    if (key && valueParts.length) {
      data[key.trim()] = valueParts.join(':').trim();
    }
  });
  return { data, content: text.slice(match[0].length).trim() };
}

export function parseTags(value) {
  if (!value) return [];
  const cleaned = String(value).trim().replace(/^\[/, '').replace(/\]$/, '');
  return cleaned
    .split(',')
    .map((tag) => tag.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

export function isAgentAuthor(author) {
  return String(author || '').trim().toLowerCase() === 'agent';
}

export function slugFromFilename(filename) {
  return filename.replace(/\.md$/, '');
}

// Turn a markdown file into the JSON payload the content API expects.
export function markdownToPayload(text, { type, slug, draft = false }) {
  const { data, content } = parseFrontmatter(text);
  const rules = type === 'reads'
    ? { requireAgent: true }
    : { requireAgent: false };
  const author = data.author || (type === 'reads' ? 'agent' : 'Abdhi');
  if (rules.requireAgent && !isAgentAuthor(author)) {
    throw new Error(`Reads posts must be marked author: agent (got "${author}")`);
  }
  if (!rules.requireAgent && isAgentAuthor(author)) {
    throw new Error('Blog posts cannot be marked author: agent; put agent posts under reads');
  }
  if (!data.title) throw new Error('Front matter is missing title');
  return {
    type,
    slug,
    payload: {
      title: data.title,
      description: data.excerpt || data.description || '',
      date: data.date,
      author,
      tags: parseTags(data.tags),
      body: content,
      draft: Boolean(draft),
      source_author: data.source_author || '',
      source_url: data.source_url || '',
    },
  };
}
