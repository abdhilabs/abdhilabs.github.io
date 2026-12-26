// D1 queries for posts. Every row is addressed by (type, slug).

const COLUMNS =
  'type, slug, title, description, date, author, tags, body, draft, published_at, source_author, source_url, created_at, updated_at';

function parseTags(raw) {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((tag) => typeof tag === 'string') : [];
  } catch {
    return [];
  }
}

export function rowToPost(row) {
  if (!row) return null;
  return {
    type: row.type,
    slug: row.slug,
    title: row.title,
    description: row.description || '',
    date: row.date,
    author: row.author,
    tags: parseTags(row.tags),
    body: row.body,
    draft: Boolean(row.draft),
    published_at: row.published_at || null,
    source_author: row.source_author || '',
    source_url: row.source_url || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listPosts(db, type, { includeDrafts = false } = {}) {
  const sql = `SELECT ${COLUMNS} FROM posts WHERE type = ?${
    includeDrafts ? '' : ' AND draft = 0'
  } ORDER BY date DESC, slug ASC`;
  const { results } = await db.prepare(sql).bind(type).all();
  return (results || []).map(rowToPost);
}

export async function getPost(db, type, slug) {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM posts WHERE type = ? AND slug = ?`)
    .bind(type, slug)
    .first();
  return rowToPost(row);
}

export async function findExistingPost(db, type, slug) {
  const row = await db
    .prepare('SELECT created_at, published_at FROM posts WHERE type = ? AND slug = ?')
    .bind(type, slug)
    .first();
  return row ? { created_at: row.created_at, published_at: row.published_at || null } : null;
}

/**
 * Insert or replace one post. created_at is kept from the first version;
 * updated_at is always the write time.
 */
export async function upsertPost(db, post, nowIso, existing = null) {
  const createdAt = existing?.created_at || nowIso;
  const values = [
    post.type,
    post.slug,
    post.title,
    post.description,
    post.date,
    post.author,
    JSON.stringify(post.tags || []),
    post.body,
    post.draft ? 1 : 0,
    post.published_at,
    post.source_author,
    post.source_url,
    createdAt,
    nowIso,
  ];
  await db
    .prepare(
      `INSERT INTO posts (${COLUMNS})
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(type, slug) DO UPDATE SET
         title = excluded.title,
         description = excluded.description,
         date = excluded.date,
         author = excluded.author,
         tags = excluded.tags,
         body = excluded.body,
         draft = excluded.draft,
         published_at = excluded.published_at,
         source_author = excluded.source_author,
         source_url = excluded.source_url,
         updated_at = excluded.updated_at`
    )
    .bind(...values)
    .run();
  return {
    ...post,
    tags: post.tags || [],
    created_at: createdAt,
    updated_at: nowIso,
  };
}

export async function deletePost(db, type, slug) {
  const result = await db
    .prepare('DELETE FROM posts WHERE type = ? AND slug = ?')
    .bind(type, slug)
    .run();
  const changes = Number(result?.meta?.changes || 0);
  return changes > 0;
}
