/**
 * After `craco build`, write one HTML shell per route so crawlers see a unique
 * title, description, canonical URL, and Open Graph / Twitter tags before JS.
 * Also writes sitemap.xml and robots.txt from the real routes and posts.
 * The React bundle is unchanged; Helmet still updates tags after hydration.
 *
 * Post routes come from the content API (`GET /api/content/posts?type=...`)
 * when it answers. If it is unreachable or returns an unexpected payload, the
 * build degrades to the markdown posts in public/<section>/ and says so in its
 * log. Set CONTENT_API_URL to point at a different API base (for example a
 * local `wrangler dev` while testing).
 */
const fs = require('fs');
const path = require('path');
const AGENT_SECTION = require('../src/data/agentSection.json');

const SITE = 'https://abdhilabs.com';
// PRERENDER_BUILD_DIR lets scripts/build-ab.js prerender each variant build
// before the variant builds are merged; the normal build still uses build/.
const BUILD_DIR = process.env.PRERENDER_BUILD_DIR
  ? path.resolve(process.env.PRERENDER_BUILD_DIR)
  : path.join(__dirname, '..', 'build');
const CONTENT_API_BASE = (process.env.CONTENT_API_URL || `${SITE}/api/content`).replace(/\/+$/, '');
const CONTENT_API_TIMEOUT_MS = 4000;

const HOME_DESCRIPTION =
  'Abdhi — Software Engineer – iOS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media.';

const STATIC_PAGES = [
  {
    route: '/',
    title: 'Abdhi | iOS Engineer',
    description: HOME_DESCRIPTION,
    output: 'index.html',
  },
  {
    route: '/blog',
    title: 'Writing | Abdhi',
    description:
      'Writing by Abdhi — iOS Engineer. Articles on iOS development, Swift, and software engineering.',
    output: path.join('blog', 'index.html'),
  },
  {
    route: `/${AGENT_SECTION.slug}`,
    title: `${AGENT_SECTION.name} | Abdhi`,
    description: AGENT_SECTION.description,
    author: AGENT_SECTION.listAuthor,
    output: path.join(AGENT_SECTION.slug, 'index.html'),
  },
  {
    route: '/projects',
    title: 'Projects | Abdhi',
    description:
      'Projects by Abdhi — iOS Engineer. Apps and open source projects built with Swift, SwiftUI, and more.',
    output: path.join('projects', 'index.html'),
  },
  {
    route: '/resume',
    title: 'Resume | Abdhi',
    description:
      'Resume of Abdhi — iOS Engineer. Experience, education, and skills in Swift, SwiftUI, and mobile development.',
    output: path.join('resume', 'index.html'),
  },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) {
    return { data: {}, content };
  }

  const data = {};
  match[1].split('\n').forEach((line) => {
    const [key, ...valueParts] = line.split(':');
    if (key && valueParts.length) {
      data[key.trim()] = valueParts.join(':').trim();
    }
  });

  return { data, content: content.slice(match[0].length).trim() };
}

function canonicalUrl(route) {
  return route === '/' ? `${SITE}/` : `${SITE}${route}`;
}

// Each section is a folder in build/ with its own posts.json.
// "blog" is Abdhi's own writing; the agent section (Reads) holds posts
// written by an AI agent. Its name and route come from src/data/agentSection.json.
const SECTIONS = [
  { dir: 'blog', titleSuffix: ' | Abdhi', agentOnly: false },
  { dir: AGENT_SECTION.slug, titleSuffix: AGENT_SECTION.titleSuffix, agentOnly: true },
];

function isAgentAuthor(author) {
  return String(author || '').trim().toLowerCase() === 'agent';
}

function loadRepoPosts(section) {
  const postsDir = path.join(BUILD_DIR, section.dir);
  const listPath = path.join(postsDir, 'posts.json');
  const filenames = JSON.parse(fs.readFileSync(listPath, 'utf8'));
  if (!Array.isArray(filenames) || filenames.length === 0) {
    throw new Error(`public ${section.dir} posts.json did not list any posts`);
  }

  return filenames
    .map((filename) => {
      const raw = fs.readFileSync(path.join(postsDir, filename), 'utf8');
      const { data } = parseFrontmatter(raw);
      const slug = filename.replace(/\.md$/, '');
      const title = data.title || 'Untitled';
      const isAgent = isAgentAuthor(data.author);
      if (isAgent !== section.agentOnly) {
        throw new Error(
          isAgent
            ? `${section.dir}/${filename} is marked author: agent; agent posts belong in ${AGENT_SECTION.slug}/`
            : `${section.dir}/${filename} must be marked author: agent`
        );
      }
      return {
        slug,
        title,
        pageTitle: `${title}${section.titleSuffix}`,
        description:
          data.excerpt ||
          (isAgent
            ? `${title} — written by an AI agent, curated by Abdhi.`
            : `${title} — by Abdhi, iOS Engineer.`),
        author: isAgent ? AGENT_SECTION.postAuthor : 'Abdhi',
        date: data.date || '',
        route: `/${section.dir}/${slug}`,
        output: path.join(section.dir, slug, 'index.html'),
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function apiPostToPage(post, section) {
  const slug = typeof post?.slug === 'string' ? post.slug.trim() : '';
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('invalid slug');
  }
  const isAgent = isAgentAuthor(post.author);
  if (isAgent !== section.agentOnly) {
    throw new Error(
      isAgent
        ? `${section.dir}/${slug} is marked author: agent; agent posts belong in ${AGENT_SECTION.slug}/`
        : `${section.dir}/${slug} must be marked author: agent`
    );
  }
  const title = post.title || 'Untitled';
  return {
    slug,
    title,
    pageTitle: `${title}${section.titleSuffix}`,
    description:
      post.description ||
      (isAgent
        ? `${title} — written by an AI agent, curated by Abdhi.`
        : `${title} — by Abdhi, iOS Engineer.`),
    author: isAgent ? AGENT_SECTION.postAuthor : 'Abdhi',
    date: post.date || '',
    route: `/${section.dir}/${slug}`,
    output: path.join(section.dir, slug, 'index.html'),
  };
}

async function fetchApiPosts(section) {
  const url = `${CONTENT_API_BASE}/posts?type=${encodeURIComponent(section.dir)}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(CONTENT_API_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  if (!payload || !Array.isArray(payload.posts)) throw new Error('unexpected payload');

  const posts = [];
  for (const post of payload.posts) {
    try {
      posts.push(apiPostToPage(post, section));
    } catch (error) {
      console.warn(`[prerender] skipped a ${section.dir} post from the API: ${error.message}`);
    }
  }
  return posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

async function loadPosts(section) {
  try {
    const posts = await fetchApiPosts(section);
    console.log(`[prerender] content API answered for ${section.dir}: ${posts.length} post(s)`);
    return { source: 'api', posts };
  } catch (error) {
    console.warn(
      `[prerender] content API unavailable for ${section.dir} (${error.message}); using repo posts`
    );
    return { source: 'repo', posts: loadRepoPosts(section) };
  }
}

function applyMeta(template, page) {
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const url = escapeHtml(page.url);
  const ogType = page.ogType || 'website';

  let html = template;
  const replacements = [
    [/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`],
    [
      /<meta name="description" content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${description}" />`,
    ],
    [
      /<meta property="og:type" content="[^"]*"\s*\/?>/,
      `<meta property="og:type" content="${ogType}" />`,
    ],
    [
      /<meta property="og:url" content="[^"]*"\s*\/?>/,
      `<meta property="og:url" content="${url}" />`,
    ],
    [
      /<meta property="og:title" content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${title}" />`,
    ],
    [
      /<meta property="og:description" content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${description}" />`,
    ],
    [
      /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:title" content="${title}" />`,
    ],
    [
      /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:description" content="${description}" />`,
    ],
  ];

  replacements.forEach(([pattern, value]) => {
    if (!pattern.test(html)) {
      throw new Error(`Built index.html is missing a tag matching ${pattern}`);
    }
    html = html.replace(pattern, value);
  });

  const canonical = `<link rel="canonical" href="${url}" />`;
  if (/<link rel="canonical" href="[^"]*"\s*\/?>/.test(html)) {
    html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, canonical);
  } else {
    if (!html.includes('<title>')) {
      throw new Error('Built index.html has no <title>');
    }
    html = html.replace('<title>', `${canonical}\n    <title>`);
  }

  if (page.author) {
    const authorTag = `<meta name="author" content="${escapeHtml(page.author)}" />`;
    if (/<meta name="author" content="[^"]*"[^>]*>/.test(html)) {
      html = html.replace(/<meta name="author" content="[^"]*"[^>]*>/, authorTag);
    } else {
      html = html.replace('<title>', `${authorTag}\n    <title>`);
    }
  }

  return html;
}

function writePage(template, page) {
  const dest = path.join(BUILD_DIR, page.output);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const html = applyMeta(template, page);
  fs.writeFileSync(dest, html);
  assertPage(dest, page);
}

function assertPage(file, page) {
  const html = fs.readFileSync(file, 'utf8');
  const expected = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}"`,
    `<link rel="canonical" href="${escapeHtml(page.url)}"`,
    `<meta property="og:url" content="${escapeHtml(page.url)}"`,
    `<meta property="og:title" content="${escapeHtml(page.title)}"`,
    `<meta property="og:description" content="${escapeHtml(page.description)}"`,
    `<meta name="twitter:title" content="${escapeHtml(page.title)}"`,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}"`,
    `<meta property="og:type" content="${page.ogType || 'website'}"`,
  ];
  if (page.author) {
    expected.push(`<meta name="author" content="${escapeHtml(page.author)}"`);
  }

  expected.forEach((snippet) => {
    if (!html.includes(snippet)) {
      throw new Error(`${file} is missing ${snippet}`);
    }
  });
}

function writeSitemap(pages) {
  const urls = pages
    .map((page) => {
      const loc = `    <loc>${escapeXml(page.url)}</loc>`;
      const lastmod =
        page.date && /^\d{4}-\d{2}-\d{2}$/.test(page.date)
          ? `\n    <lastmod>${page.date}</lastmod>`
          : '';
      return `  <url>\n${loc}${lastmod}\n  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  const dest = path.join(BUILD_DIR, 'sitemap.xml');
  fs.writeFileSync(dest, xml);

  pages.forEach((page) => {
    if (!xml.includes(`<loc>${escapeXml(page.url)}</loc>`)) {
      throw new Error(`sitemap.xml is missing ${page.url}`);
    }
  });
  if (!xml.startsWith('<?xml') || !xml.includes('http://www.sitemaps.org/schemas/sitemap/0.9')) {
    throw new Error('sitemap.xml is not a urlset document');
  }
}

function writeRobots() {
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;
  fs.writeFileSync(path.join(BUILD_DIR, 'robots.txt'), body);
}

function readContact() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'mock.js'), 'utf8');
  const pick = (field) => {
    const match = raw.match(new RegExp(`${field}:\\s*"([^"]+)"`));
    return match ? match[1] : '';
  };
  return {
    email: pick('email'),
    github: pick('github'),
    linkedin: pick('linkedin'),
    twitter: pick('twitter'),
  };
}

// llms.txt: a plain-markdown index for LLM crawlers and assistants. Kept in
// sync with the build because it is generated from the same pages that are
// prerendered; nothing here is hand-maintained.
function writeLlms(postsBySection) {
  const contact = readContact();
  const lines = [
    '# Abdhi — Software Engineer, iOS',
    '',
    '> Software Engineer – iOS at NBS in Bandung, Indonesia. Swift and SwiftUI apps in production since 2021 for banking, fintech, e-commerce, and media. I build stuff, then I keep it running.',
    '',
    '## Pages',
    '',
  ];

  STATIC_PAGES.forEach((page) => {
    const label = page.route === '/' ? 'Home' : page.title.split(' | ')[0] || page.route;
    lines.push(`- [${label}](${canonicalUrl(page.route)}): ${page.description}`);
  });

  postsBySection.forEach(({ section, posts }) => {
    const isAgent = section.agentOnly;
    lines.push('', isAgent ? `## ${AGENT_SECTION.name}` : `## ${section.dir[0].toUpperCase()}${section.dir.slice(1)}`, '');
    if (isAgent) {
      lines.push(`${AGENT_SECTION.intro}`, '');
    }
    posts.forEach((post) => {
      const date = post.date ? ` (${post.date})` : '';
      lines.push(`- [${post.title}](${canonicalUrl(post.route)}): ${post.description}${date}`);
    });
  });

  lines.push('', '## Contact', '');
  if (contact.email) lines.push(`- Email: ${contact.email}`);
  if (contact.github) lines.push(`- GitHub: ${contact.github}`);
  if (contact.linkedin) lines.push(`- LinkedIn: ${contact.linkedin}`);
  if (contact.twitter) lines.push(`- X: ${contact.twitter}`);
  lines.push('');

  const body = lines.join('\n');
  fs.writeFileSync(path.join(BUILD_DIR, 'llms.txt'), body);
  if (!body.startsWith('# Abdhi') || !body.includes(canonicalUrl('/blog'))) {
    throw new Error('llms.txt was not written correctly');
  }
}

async function main() {
  const templatePath = path.join(BUILD_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error('build/index.html not found. Run this after craco build.');
  }

  const template = fs.readFileSync(templatePath, 'utf8');
  const postsBySection = [];
  for (const section of SECTIONS) {
    const { source, posts } = await loadPosts(section);
    postsBySection.push({ section, source, posts });
  }
  const posts = postsBySection.flatMap(({ posts: sectionPosts }) => sectionPosts);
  const pages = [
    ...STATIC_PAGES.map((page) => ({
      ...page,
      url: canonicalUrl(page.route),
      ogType: 'website',
    })),
    ...posts.map((post) => ({
      ...post,
      title: post.pageTitle,
      url: canonicalUrl(post.route),
      ogType: 'article',
    })),
  ];

  pages.forEach((page) => writePage(template, page));
  writeSitemap(pages);
  writeRobots();
  writeLlms(postsBySection);

  postsBySection
    .filter(({ source }) => source === 'repo')
    .forEach(({ section, posts: sectionPosts }) => {
      const markdownLeft = fs
        .readdirSync(path.join(BUILD_DIR, section.dir))
        .filter((name) => name.endsWith('.md'));
      if (markdownLeft.length !== sectionPosts.length) {
        throw new Error(`Prerender removed or hid ${section.dir} markdown files`);
      }
    });

  console.log(`Prerendered ${pages.length} routes`);
  pages.forEach((page) => console.log(`  ${page.url} -> ${page.output}`));
  console.log('Wrote sitemap.xml and robots.txt');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
