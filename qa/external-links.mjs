// Checks links from the built site to other websites. Run:  npm run build && npm run links
// Fails when a page is gone (404 or 410). Sites that block robots, like LinkedIn, only give a note.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const OWN = 'https://iayush-2005.github.io';
const urls = new Set();
for (const f of readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.html')))
  for (const [, u] of readFileSync(join('dist', f), 'utf8').matchAll(/<a\s[^>]*href="(https?:[^"]+)"/g)) urls.add(u.replaceAll('&amp;', '&').split('#')[0]);

let gone = 0;
for (const url of [...urls].filter((u) => !u.startsWith(OWN) || u.startsWith(OWN + '/astronotes/')).sort()) {
  let status;
  try {
    status = (await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'portfolio-link-check' } })).status;
  } catch (e) {
    status = e.cause?.code ?? e.name;
  }
  // This site's own repository does not exist until the first publish.
  const own = url === 'https://github.com/iayush-2005/iayush-2005.github.io';
  const bad = (status === 404 || status === 410) && !own;
  gone += bad;
  console.log(`[${bad ? 'GONE' : status === 200 ? 'ok' : 'note'}] ${status} ${url}`);
}
if (gone) { console.log(`\n${gone} broken link(s)`); process.exit(1); }
