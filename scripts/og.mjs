// Draws the link-preview pictures in public/og/ (home, and one per project).
// Run after adding a project:  npm run build && npm run og
// A project without its own picture uses the home one, so this step is optional.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';

const font = readFileSync('node_modules/@fontsource-variable/roboto-slab/files/roboto-slab-latin-wght-normal.woff2').toString('base64');
const html = readFileSync('dist/index.html', 'utf8');
const planets = html.match(/<svg viewBox="14 14 532 532"[\s\S]*?<\/svg>/)[0].replace(/<text[\s\S]*?<\/text>/g, '').replace(/<title[\s\S]*?<\/title>/, '');
const ids = readdirSync('dist/projects', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const pick = (h, re) => h.match(re)[1].trim();
const cards = [
  ['home', pick(html, /<h1[^>]*>([\s\S]*?)<\/h1>/), 'Ayush Thakur'],
  ...ids.map((id) => {
    const h = readFileSync(`dist/projects/${id}/index.html`, 'utf8');
    return [id, pick(h, /<h1[^>]*>([\s\S]*?)<\/h1>/), 'A project by Ayush Thakur', pick(h, /<meta name="description" content="([^"]*)"/)];
  }),
];
mkdirSync('public/og', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [id, title, who, line = ''] of cards) {
  await page.setContent(`<style>
    @font-face{font-family:S;font-weight:100 900;src:url(data:font/woff2;base64,${font})}
    body{margin:0;width:1200px;height:630px;background:#2434b0;color:#fff;font-family:S;position:relative;overflow:hidden}
    svg{position:absolute;right:-150px;top:-65px;width:760px;height:760px}
    .ring{fill:none;stroke:#fff;stroke-opacity:.32}.sun{fill:#ffc93c}.planet{fill:#fff}.earth{fill:#8ff0cf}.mars{fill:#ffab8f}
    div{position:absolute;left:72px;top:72px;bottom:64px;width:${line ? 545 : 600}px;display:flex;flex-direction:column}
    h1{font-size:${line ? 92 : 70}px;line-height:1.08;letter-spacing:-.02em;margin:0 0 28px}p{font-size:33px;line-height:1.35;margin:0}.who{margin-top:auto;font-weight:600}
  </style>${planets}<div><h1>${title}</h1><p>${line}</p><p class="who">${who}</p></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/og/${id}.png` });
  console.log(`public/og/${id}.png`);
}
await browser.close();
