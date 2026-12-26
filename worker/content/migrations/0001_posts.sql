-- Posts for the abdhilabs.com content API.
-- One row per post. `type` separates Abdhi's own writing (blog) from the
-- agent-written Reads section. Drafts stay in the table but are hidden from
-- public reads until `draft` flips back to 0.
CREATE TABLE IF NOT EXISTS posts (
  type TEXT NOT NULL CHECK (type IN ('blog', 'reads')),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  author TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  body TEXT NOT NULL,
  draft INTEGER NOT NULL DEFAULT 0 CHECK (draft IN (0, 1)),
  published_at TEXT,
  source_author TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (type, slug),
  CHECK (
    (type = 'reads' AND lower(trim(author)) = 'agent') OR
    (type = 'blog' AND lower(trim(author)) <> 'agent')
  )
);

CREATE INDEX IF NOT EXISTS idx_posts_type_date
  ON posts (type, date DESC);
