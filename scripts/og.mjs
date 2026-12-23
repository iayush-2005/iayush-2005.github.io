// Draws the link-preview pictures in public/og/ (home, and one per project) from the 3D scene.
// Run after adding a project:  npm run build && npm run og
// A project without its own picture uses the home one, so this step is optional.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';

const ids = readdirSync('dist/projects', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const pick = (h, re) => h.match(re)[1].trim();
const VIEW = [-1, 5, 4, 2, 3, 7, 6]; // home shows everything; projects get a planet each
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
mkdirSync('public/og', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await page.route('http://site.test/**', (r) => {
  const path = 'dist' + new URL(r.request().url()).pathname.replace(/\/$/, '/index.html');
  return existsSync(path) ? r.fulfill({ body: readFileSync(path), contentType: TYPES[extname(path)] ?? 'application/octet-stream' }) : r.fulfill({ status: 404 });
});
for (const [k, id] of ['home', ...ids].entries()) {
  const h = readFileSync(id === 'home' ? 'dist/index.html' : `dist/projects/${id}/index.html`, 'utf8');
  const title = pick(h, /<h1[^>]*>([\s\S]*?)<\/h1>/), line = id === 'home' ? '' : pick(h, /<meta name="description" content="([^"]*)"/);
  await page.goto('http://site.test/');
  await page.waitForSelector('.hero.live');
  await page.evaluate((i) => document.querySelector(`[data-go="${i}"]`).click(), VIEW[k % VIEW.length]);
  await page.addStyleTag({ content: `header, .console, .tag, main > :not(.hero) { display: none !important } .hero { height: 630px } .words { visibility: hidden; position: absolute; left: 0; top: 0; width: 640px; height: 630px; max-width: none }
    .stage { position: absolute; left: 600px; top: 0; width: 600px; height: 630px } .hero .wrap { width: 100%; height: 630px; min-height: 0; padding: 0; display: block; max-width: none }
    #card { position: absolute; left: 72px; top: 72px; bottom: 60px; width: ${line ? 530 : 570}px; display: flex; flex-direction: column; font-family: var(--slab) }
    #card h1 { font-size: ${line ? 88 : 66}px; line-height: 1.08; margin: 0 0 26px } #card p { font-size: 32px; line-height: 1.35; margin: 0 } #card .who { margin-top: auto; font-weight: 600 }` });
  await page.evaluate(([t, l, w]) => { const d = document.createElement('div'); d.id = 'card'; d.innerHTML = `<h1>${t}</h1><p>${l}</p><p class="who">${w}</p>`; document.querySelector('.hero').append(d); }, [title, line, id === 'home' ? 'Ayush Thakur' : 'A project by Ayush Thakur']);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `public/og/${id}.jpg`, type: "jpeg", quality: 88 });
  console.log(`public/og/${id}.jpg`);
}
await browser.close();
