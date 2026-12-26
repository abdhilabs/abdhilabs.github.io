// Capture full-page screenshots of routes at given viewport widths.
// Usage: node shoot.mjs <baseUrl> <outDir> <routesCsv> <widthsCsv> [--full] [--prefix=p]
// Example: node shoot.mjs http://localhost:3000 ../baseline /,/blog 1440,390
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const [baseUrl, outDir, routesCsv, widthsCsv] = process.argv.slice(2);
const fullPage = !process.argv.includes('--no-full');
const prefixArg = process.argv.find((a) => a.startsWith('--prefix='));
const prefix = prefixArg ? prefixArg.split('=')[1] : '';
const EXEC = '/root/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';

const routes = routesCsv.split(',').filter(Boolean);
const widths = widthsCsv.split(',').map(Number);

fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: EXEC,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});

const report = [];
for (const width of widths) {
  const height = width >= 1000 ? 900 : 844;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    reducedMotion: 'no-preference',
  });
  for (const route of routes) {
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
    const url = baseUrl.replace(/\/$/, '') + route;
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => {
      consoleErrors.push(`goto: ${e.message}`);
    });
    // Let React render and fonts settle.
    await page.waitForTimeout(1200);
    await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
    const name = `${prefix}${route === '/' ? 'home' : route.replace(/^\//, '').replace(/\//g, '-')}-${width}.png`;
    const file = path.join(outDir, name);
    await page.screenshot({ path: file, fullPage });
    const metrics = await page.evaluate(() => ({
      title: document.title,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      docH: document.documentElement.scrollHeight,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      h1: document.querySelector('h1')?.textContent?.trim() || null,
    }));
    report.push({ route, width, file: path.resolve(file), metrics, consoleErrors });
    await page.close();
  }
  await context.close();
}
await browser.close();
fs.writeFileSync(path.join(outDir, `${prefix}report.json`), JSON.stringify(report, null, 2));
for (const r of report) {
  console.log(`${r.route} @${r.width} -> ${path.basename(r.file)} | title="${r.metrics.title}" scrollW=${r.metrics.scrollW} h1="${(r.metrics.h1 || '').slice(0, 40)}" errors=${r.consoleErrors.length}`);
}
