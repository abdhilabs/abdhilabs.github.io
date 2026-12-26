/**
 * Build both A/B variants of the site into one Workers Static Assets directory.
 *
 * Output layout (served by worker/site/index.js):
 *   build/__ab/a/**            variant A HTML shells (prerendered routes)
 *   build/__ab/b/**            variant B HTML shells
 *   build/static/**            content-hashed JS/CSS/fonts from BOTH builds
 *   build/images/**, favicons, robots.txt, sitemap.xml, posts.json, *.md
 *                              shared files (must be byte-identical across builds)
 *
 * The public route paths (/ , /blog, /blog/<slug>, ...) deliberately have no
 * HTML file in build/. They therefore fall through Workers Static Assets
 * asset-first routing to the Worker, which picks the cookie's variant and
 * fetches that variant's shell from __ab/<variant>. With
 * not_found_handling = "none", page navigations are not answered by an SPA
 * fallback before the Worker runs.
 *
 * Why both asset sets share build/static: the two builds produce different
 * content hashes, so each variant's HTML references its own bundle and both
 * bundles always exist. A visitor can never request a file that belongs only
 * to the other variant (no version-skew 404s), and static asset requests stay
 * on the free, unbilled Static Assets path.
 *
 * Variant source today: the only difference is REACT_APP_AB_VARIANT (visible
 * footer marker, data-ab-variant, and the Umami data-tag). To swap in a real
 * second design, build variant B from the other branch/commit while keeping
 * this function's build step and the output layout unchanged.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'build');
const WORK_DIR = path.join(ROOT, '.ab-build');
const VARIANTS = ['a', 'b'];

function run(command, args, env) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${result.status}`);
  }
}

function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else out.push(path.relative(base, full));
  }
  return out.sort();
}

function readBuffer(file) {
  return fs.readFileSync(file);
}

function walk(dir, base = dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full, base) : [path.relative(base, full)];
  });
}

function metadataOf(html) {
  const pick = (pattern) => {
    const match = html.match(pattern);
    return match ? match[0] : '';
  };
  return [
    pick(/<title>[\s\S]*?<\/title>/),
    pick(/<meta name="description" content="[^"]*"/),
    pick(/<link rel="canonical" href="[^"]*"/),
    pick(/<meta property="og:title" content="[^"]*"/),
    pick(/<meta property="og:description" content="[^"]*"/),
    pick(/<meta property="og:url" content="[^"]*"/),
  ].join('\n');
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function buildVariant(variant) {
  const dir = path.join(WORK_DIR, variant);
  fs.rmSync(dir, { recursive: true, force: true });
  run('yarn', ['craco', 'build'], {
    BUILD_PATH: dir,
    REACT_APP_AB_VARIANT: variant,
  });
  run(process.execPath, ['scripts/prerender-routes.js'], {
    PRERENDER_BUILD_DIR: dir,
  });
  return dir;
}

function main() {
  fs.rmSync(WORK_DIR, { recursive: true, force: true });
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(WORK_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const built = Object.fromEntries(VARIANTS.map((variant) => [variant, buildVariant(variant)]));

  // 1. Every index.html is a route shell and belongs to its variant only.
  const shells = { a: [], b: [] };
  const sharedFiles = {};
  for (const variant of VARIANTS) {
    const dir = built[variant];
    for (const rel of walk(dir)) {
      const from = path.join(dir, rel);
      const name = path.basename(rel);
      if (name === 'index.html') {
        shells[variant].push(rel);
        copyFile(from, path.join(OUT_DIR, '__ab', variant, rel));
      } else if (rel === 'asset-manifest.json') {
        // Per-variant build metadata, not served at the public root.
        copyFile(from, path.join(OUT_DIR, '__ab', variant, rel));
      } else {
        if (!sharedFiles[rel]) {
          sharedFiles[rel] = { from, variant };
          copyFile(from, path.join(OUT_DIR, rel));
        } else {
          const previous = readBuffer(sharedFiles[rel].from);
          const current = readBuffer(from);
          if (!previous.equals(current)) {
            throw new Error(
              `Shared build file differs between variants: ${rel} ` +
                `(variant ${sharedFiles[rel].variant} vs ${variant}). ` +
                'Only the variant marker may differ between builds.'
            );
          }
        }
      }
    }
  }

  // 2. Route sets and their prerendered metadata must match across variants.
  for (const variant of VARIANTS) shells[variant].sort();
  const routesA = shells.a.join('\n');
  const routesB = shells.b.join('\n');
  if (routesA !== routesB) {
    throw new Error('Variants prerendered different route sets; both variants must cover the same URLs.');
  }

  for (const shell of shells.a) {
    const htmlA = fs.readFileSync(path.join(OUT_DIR, '__ab', 'a', shell), 'utf8');
    const htmlB = fs.readFileSync(path.join(OUT_DIR, '__ab', 'b', shell), 'utf8');
    if (metadataOf(htmlA) !== metadataOf(htmlB)) {
      throw new Error(`Prerendered metadata differs between variants for ${shell}`);
    }
  }

  // 3. No public HTML route may remain at the root, or Static Assets would
  //    serve it asset-first and bypass variant routing.
  const strayHtml = listFiles(OUT_DIR).filter(
    (rel) => path.basename(rel).toLowerCase().endsWith('.html') && !rel.startsWith(`__ab${path.sep}`)
  );
  if (strayHtml.length > 0) {
    throw new Error(`HTML files at build root bypass variant routing: ${strayHtml.join(', ')}`);
  }

  // 4. Both variants must be distinct builds and every /static asset they
  //    reference must exist in the merged output.
  const refs = new Set();
  const bundles = { a: null, b: null };
  for (const variant of VARIANTS) {
    for (const shell of shells[variant]) {
      const html = fs.readFileSync(path.join(OUT_DIR, '__ab', variant, shell), 'utf8');
      for (const match of html.matchAll(/(?:src|href)="(\/static\/[^"]+)"/g)) {
        refs.add(match[1]);
      }
      const bundle = html.match(/src="(\/static\/js\/main\.[0-9a-f]+\.js)"/);
      if (!bundle) throw new Error(`${variant}/${shell} has no hashed main bundle script`);
      if (!bundles[variant]) bundles[variant] = bundle[1];
      if (bundles[variant] !== bundle[1]) {
        throw new Error(`${variant} shells reference different main bundles`);
      }
    }
  }
  for (const ref of refs) {
    if (!fs.existsSync(path.join(OUT_DIR, ref))) {
      throw new Error(`Prerendered HTML references missing asset ${ref}`);
    }
  }
  if (bundles.a === bundles.b) {
    throw new Error(
      'Variants built the same main bundle hash; the build-time variant marker did not change the bundle.'
    );
  }

  // 5. Assert the shared SEO files stayed shared and identical.
  for (const file of ['robots.txt', 'sitemap.xml']) {
    const a = path.join(built.a, file);
    const b = path.join(built.b, file);
    if (!fs.existsSync(path.join(OUT_DIR, file)) || !readBuffer(a).equals(readBuffer(b))) {
      throw new Error(`${file} is missing or differs between variants`);
    }
  }

  fs.rmSync(WORK_DIR, { recursive: true, force: true });

  console.log(
    `A/B build ready in build/: ${shells.a.length} route shells per variant, ` +
      `${refs.size} referenced static assets, bundles ${bundles.a} (a) and ${bundles.b} (b)`
  );
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
