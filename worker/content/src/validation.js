// Validation and normalisation for post payloads.
// The HTTP handlers pass the parsed JSON object here; the returned value is
// what gets written to D1. Client-side checks are not trusted.

export const POST_TYPES = ['blog', 'reads'];
export const MAX_BODY_CHARS = 200_000;
export const MAX_TITLE_CHARS = 300;
export const MAX_DESCRIPTION_CHARS = 500;
export const MAX_TAG_CHARS = 50;
export const MAX_TAGS = 20;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export class ValidationError extends Error {
  constructor(details) {
    super(details.map((item) => `${item.field}: ${item.message}`).join('; '));
    this.name = 'ValidationError';
    this.details = details;
  }
}

export function isValidType(type) {
  return POST_TYPES.includes(type);
}

export function isValidSlug(slug) {
  return typeof slug === 'string' && slug.length > 0 && slug.length <= 120 && SLUG_PATTERN.test(slug);
}

export function isAgentAuthor(author) {
  return String(author || '').trim().toLowerCase() === 'agent';
}

export function utcDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function isValidDateString(value) {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function normalizeTags(value, errors) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    errors.push({ field: 'tags', message: 'must be an array of strings' });
    return [];
  }
  if (value.length > MAX_TAGS) {
    errors.push({ field: 'tags', message: `at most ${MAX_TAGS} tags` });
    return [];
  }
  const seen = new Set();
  const tags = [];
  for (const raw of value) {
    if (typeof raw !== 'string') {
      errors.push({ field: 'tags', message: 'every tag must be a string' });
      return [];
    }
    const tag = raw.trim();
    if (!tag) continue;
    if (tag.length > MAX_TAG_CHARS) {
      errors.push({ field: 'tags', message: `tags are at most ${MAX_TAG_CHARS} characters` });
      return [];
    }
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

function normalizeIsoTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString();
}

/**
 * Validate a PUT payload for one post.
 * Returns the normalised row fields. Throws ValidationError with every
 * problem found so a client can fix the whole document in one go.
 */
export function validatePostPayload(input, { type, slug, now = new Date(), existingPublishedAt = null } = {}) {
  const errors = [];
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input : null;
  if (!source) {
    throw new ValidationError([{ field: 'body', message: 'must be a JSON object' }]);
  }

  if (!isValidType(type)) {
    errors.push({ field: 'type', message: `must be one of: ${POST_TYPES.join(', ')}` });
  }
  if (!isValidSlug(slug)) {
    errors.push({ field: 'slug', message: 'must be lowercase letters, digits and single hyphens' });
  }

  let title = '';
  if (typeof source.title !== 'string' || !source.title.trim()) {
    errors.push({ field: 'title', message: 'is required' });
  } else {
    title = source.title.trim();
    if (title.length > MAX_TITLE_CHARS) {
      errors.push({ field: 'title', message: `at most ${MAX_TITLE_CHARS} characters` });
    }
  }

  let body = '';
  if (typeof source.body !== 'string' || !source.body.trim()) {
    errors.push({ field: 'body', message: 'is required' });
  } else {
    body = source.body;
    if (body.length > MAX_BODY_CHARS) {
      errors.push({ field: 'body', message: `at most ${MAX_BODY_CHARS} characters` });
    }
  }

  let description = '';
  if (source.description !== undefined && source.description !== null) {
    if (typeof source.description !== 'string') {
      errors.push({ field: 'description', message: 'must be a string' });
    } else {
      description = source.description.trim();
      if (description.length > MAX_DESCRIPTION_CHARS) {
        errors.push({ field: 'description', message: `at most ${MAX_DESCRIPTION_CHARS} characters` });
      }
    }
  }

  let date = utcDateString(now);
  if (source.date !== undefined && source.date !== null && source.date !== '') {
    if (typeof source.date !== 'string' || !isValidDateString(source.date.trim())) {
      errors.push({ field: 'date', message: 'must be YYYY-MM-DD' });
    } else {
      date = source.date.trim();
    }
  }

  if (source.draft !== undefined && typeof source.draft !== 'boolean') {
    errors.push({ field: 'draft', message: 'must be true or false' });
  }
  const draft = source.draft === true;

  let author;
  if (source.author === undefined || source.author === null || source.author === '') {
    author = type === 'reads' ? 'agent' : 'Abdhi';
  } else if (typeof source.author !== 'string') {
    errors.push({ field: 'author', message: 'must be a string' });
    author = '';
  } else {
    author = source.author.trim().slice(0, 100);
  }
  if (author && type === 'reads' && !isAgentAuthor(author)) {
    errors.push({ field: 'author', message: 'reads posts must be authored by the agent (author: agent)' });
  }
  if (author && type === 'blog' && isAgentAuthor(author)) {
    errors.push({ field: 'author', message: 'blog posts cannot be authored by the agent; use type reads' });
  }

  const tags = normalizeTags(source.tags, errors);

  let sourceAuthor = '';
  if (source.source_author !== undefined && source.source_author !== null) {
    if (typeof source.source_author !== 'string') {
      errors.push({ field: 'source_author', message: 'must be a string' });
    } else {
      sourceAuthor = source.source_author.trim().slice(0, 200);
    }
  }

  let sourceUrl = '';
  if (source.source_url !== undefined && source.source_url !== null && source.source_url !== '') {
    if (typeof source.source_url !== 'string' || source.source_url.length > 500) {
      errors.push({ field: 'source_url', message: 'must be a URL string' });
    } else {
      try {
        const parsed = new URL(source.source_url.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol');
        sourceUrl = parsed.toString();
      } catch {
        errors.push({ field: 'source_url', message: 'must be an http(s) URL' });
      }
    }
  }

  let publishedAt = null;
  if (!draft) {
    const requestedPublishedAt = source.published_at;
    const hasRequestedPublishedAt =
      requestedPublishedAt !== undefined && requestedPublishedAt !== null && requestedPublishedAt !== '';
    if (hasRequestedPublishedAt && !normalizeIsoTimestamp(requestedPublishedAt)) {
      errors.push({ field: 'published_at', message: 'must be an ISO 8601 timestamp' });
    }
    publishedAt =
      normalizeIsoTimestamp(requestedPublishedAt) ||
      normalizeIsoTimestamp(existingPublishedAt) ||
      now.toISOString();
  }

  if (errors.length > 0) throw new ValidationError(errors);

  return {
    type,
    slug,
    title,
    description,
    date,
    author,
    tags,
    body,
    draft,
    published_at: publishedAt,
    source_author: sourceAuthor,
    source_url: sourceUrl,
  };
}
