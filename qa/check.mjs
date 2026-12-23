// Checks the built site in dist/. Run:  npm run build && npm run qa
// Every check must pass, or the site is not published.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { extname, join } from 'node:path';

const DIST = 'dist';
const SITE = 'https://iayush-2005.github.io';
const LIMIT_KB = 100; // HTML, CSS, scripts and fonts of a first visit, gzipped, without images
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let passed = 0;
const failures = [];
const check = (name, ok, detail = '') => {
  if (ok) passed++;
  else failures.push(name);
  console.log(`[${ok ? 'pass' : 'FAIL'}] ${name}${detail ? '  ' + detail : ''}`);
};

const files = readdirSync(DIST, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => statSync(join(DIST, f)).isFile());
const pages = files.filter((f) => f.endsWith('.html')).map((f) => '/' + f.replace(/index\.html$/, ''));
const html = Object.fromEntries(pages.map((p) => [p, readFileSync(join(DIST, p.endsWith('/') ? p + 'index.html' : p), 'utf8')]));
const resolve = (path) => (path.endsWith('/') ? path + 'index.html' : path);

// 1. AstroNotes lives at /astronotes/ on the same address, and must keep it.
check('Nothing here takes the /astronotes or /autodep address', !files.some((f) => /^(astronotes|autodep)(\/|\.|$)/.test(f)));
check('No CNAME file (a custom domain would move AstroNotes too)', !files.includes('CNAME'));

// 2. Links, anchors, images and page details.
for (const p of pages) {
  const h = html[p];
  const broken = [];
  for (const [, , raw] of h.matchAll(/\s(href|src)="([^"]*)"/g)) {
    const u = new URL(raw.replaceAll('&amp;', '&'), SITE + p);
    if (u.origin !== SITE || u.pathname.startsWith('/astronotes/')) continue;
    if (!existsSync(join(DIST, resolve(u.pathname)))) broken.push(raw);
    else if (u.hash && !html[u.pathname]?.includes(`id="${decodeURIComponent(u.hash.slice(1))}"`)) broken.push(raw);
  }
  check(`${p}: links and files all exist`, !broken.length, broken.join(', '));
  const meta = (k) => h.match(new RegExp(`(?:property|name)="${k}" content="([^"]*)"`))?.[1];
  const image = meta('og:image');
  check(`${p}: title, description and link preview`,
    /<title>[^<]{5,}<\/title>/.test(h) && meta('description')?.length > 20 && meta('og:title') && meta('og:url')?.startsWith(SITE) &&
    image?.startsWith(SITE) && existsSync(join(DIST, new URL(image).pathname)));
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.pdf': 'application/pdf' };
const server = createServer((req, res) => {
  const file = join(DIST, resolve(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  const found = file.startsWith(DIST) && existsSync(file) && statSync(file).isFile();
  res.writeHead(found ? 200 : 404, { 'content-type': TYPES[extname(found ? file : '404.html')] ?? 'application/octet-stream' });
  res.end(readFileSync(found ? file : join(DIST, '404.html')));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });

// 3. Accessibility, layout, weight and privacy, on every page.
for (const p of pages) {
  for (const colorScheme of ['light', 'dark']) {
    for (const [device, width, height] of [['desktop', 1280, 800], ['phone', 390, 844]]) {
      const context = await browser.newContext({ colorScheme, viewport: { width, height } });
      const page = await context.newPage();
      const errors = [], outside = [], loaded = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('request', (r) => (r.url().startsWith(base) ? loaded.push(r.url()) : r.url().startsWith('data:') || outside.push(r.url())));
      await page.goto(base + p, { waitUntil: 'networkidle' });
      await page.evaluate(axe);
      const { violations } = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
      check(`${p} ${device} ${colorScheme}: accessibility (axe, WCAG 2.2 AA)`, !violations.length, violations.map((v) => `${v.id}: ${v.nodes[0].target}`).join('; '));
      if (colorScheme === 'light') {
        if (device === 'phone') await page.setViewportSize({ width: 320, height: 700 });
        check(`${p} ${device}: no sideways scrolling${device === 'phone' ? ' at 320 px' : ''}`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const blank = await page.evaluate(async () => {
          const shown = [...document.images].filter((i) => i.checkVisibility());
          for (const i of shown) { i.scrollIntoView(); await i.decode().catch(() => {}); }
          return shown.filter((i) => !i.naturalWidth).map((i) => i.src);
        });
        check(`${p} ${device}: every picture loads`, !blank.length, blank.join(', '));
        check(`${p} ${device}: no errors, no cookies, nothing loaded from other sites`, !errors.length && !outside.length && !(await context.cookies()).length, [...errors, ...outside].join('; '));
        if (device === 'desktop') {
          const paths = [...new Set(loaded.map((u) => resolve(new URL(u).pathname)))].filter((f) => !/\.(webp|png|jpe?g|avif|svg)$/.test(f));
          const kb = paths.reduce((n, f) => n + gzipSync(readFileSync(join(DIST, f)), { level: 9 }).length, 0) / 1024;
          check(`${p}: under ${LIMIT_KB} KB without images`, kb < LIMIT_KB, `${kb.toFixed(1)} KB`);
        }
      }
      await context.close();
    }
  }
}

// 4. The theme button, and AstroNotes' saved data on the shared address.
{
  const context = await browser.newContext({ colorScheme: 'light' });
  const page = await context.newPage();
  await page.goto(base);
  await page.evaluate(() => { localStorage.setItem('astronotes.v1', 'notes'); localStorage.setItem('astronotes.theme', 'light'); });
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await bg();
  await page.click('#theme');
  const dark = await bg();
  await page.reload();
  check('Theme button switches to dark, and the choice is kept', light !== dark && (await bg()) === dark);
  await page.click('#theme');
  const store = await page.evaluate(() => ({ ...localStorage }));
  check("AstroNotes' saved notes and theme are left alone", store['astronotes.v1'] === 'notes' && store['astronotes.theme'] === 'light' && Object.keys(store).length === 2);
  await context.close();
}

// 5. The planets: the same check AstroNotes runs, against output of its Rust engine.
{
  const { helio3 } = await import('../src/lib/orbits.ts');
  const rows = readFileSync('qa/fixtures/engine_fixture.txt', 'utf8').trim().split('\n').slice(0, 4).map((l) => l.split(',').map(Number));
  const worst = Math.max(...[2378496.5, 2451545.0, 2461388.5, 2470172.5].flatMap((jd, r) => [...Array(8).keys()].flatMap((i) => helio3(i, jd).map((v, k) => Math.abs(v - rows[r][i * 3 + k])))));
  check('Planet positions match the Rust engine to a billionth of an AU', worst < 1e-9, worst.toExponential(1));

  const { labels, spot, size, angle } = await import('../src/lib/orbits.ts');
  // Names must not cover planets: every tenth day for 30 years.
  let covered = 0, days = 0;
  for (let jd = 2461000; jd < 2461000 + 365 * 30; jd += 10, days++) {
    const at = rows[0].slice(0, 8).map((_, i) => angle(i, jd));
    const names = labels(at);
    covered += names.some((l, i) => at.some((a, j) => {
      const p = spot(j, a), w = [7, 5, 5, 4, 7, 6, 6, 7][i] * 8.6;
      const x0 = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2;
      if (x0 < 14 || x0 + w > 546) return true;
      return i !== j && p.x > x0 - size(j) && p.x < x0 + w + size(j) && p.y > l.y - 13 - size(j) && p.y < l.y + 4 + size(j);
    }));
  }
  check('Planet names stay clear of other planets and the edges', covered / days < 0.02, `${covered} of ${days} sampled days overlap`);

  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(base);
  const earth = () => page.getAttribute('.earth', 'cx');
  const before = await earth();
  await page.fill('#orrery-date', '2005-06-15');
  await page.dispatchEvent('#orrery-date', 'change');
  const moved = await earth();
  await page.click('#orrery-today');
  check('Choosing a date moves the planets, and Today brings them back', moved !== before && (await earth()) === before);
  await context.close();

  const plain = await browser.newContext({ javaScriptEnabled: false });
  const quiet = await plain.newPage();
  await quiet.goto(base);
  check('Works without JavaScript', (await quiet.isVisible('.earth')) && (await quiet.isVisible('#projects')) && !(await quiet.isVisible('#orrery-form')));
  await plain.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
