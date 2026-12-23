import { imports, makeGuard, type Kind } from '../lib/guard';

const root = document.querySelector<HTMLElement>('.guard')!;
const form = root.querySelector('form')!, box = root.querySelector('textarea')!, lanes = root.querySelector('ol')!, result = root.querySelector<HTMLElement>('.result')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const WORD: Record<Kind, string> = { builtin: 'Built in', ok: 'Passed', stopped: 'Stopped', unknown: 'Needs a closer look' };
let guard: ReturnType<typeof makeGuard> | undefined, run = 0;

async function check() {
  const mine = ++run;
  guard ??= makeGuard((await import('../data/packages.txt?raw')).default);
  if (mine !== run) return;
  const found = imports(box.value).slice(0, 12).map(guard);
  lanes.replaceChildren(...found.map((v, i) => {
    const li = document.createElement('li'); li.className = v.kind;
    const token = document.createElement('span'); token.className = 'token'; token.textContent = v.kind === 'ok' ? v.name : v.module;
    const note = document.createElement('span'); note.className = 'note';
    const word = document.createElement('strong'); word.textContent = WORD[v.kind];
    note.append(word, ` ${v.why}`);
    li.append(token, note);
    if (!calm.matches) requestAnimationFrame(() => {
      if (!li.isConnected) return;
      const delay = i * 230, gate = li.clientWidth * 0.5, w = token.offsetWidth, stop = Math.max(0, gate - w);
      token.textContent = v.module;
      // Every import runs to the gate. Trusted ones pass and turn into their package; others bounce.
      const timing = { duration: 1000, delay, fill: 'backwards' as const, easing: 'ease-in' };
      const move = v.kind === 'ok' || v.kind === 'builtin'
        ? token.animate([{ transform: `translateX(-${w + 30}px)`, opacity: 0 }, { transform: `translateX(${stop}px)`, opacity: 1, offset: 0.5 }, { transform: `translateX(${li.clientWidth}px)`, opacity: 0, offset: 0.8 }, { transform: 'none', opacity: 0, offset: 0.81 }, { transform: 'none', opacity: 1 }], timing)
        : token.animate([{ transform: `translateX(-${w + 30}px)`, opacity: 0 }, { transform: `translateX(${stop}px)`, opacity: 1, offset: 0.5 }, { transform: `translateX(${stop * 0.7}px) rotate(-5deg)`, offset: 0.62 }, { transform: `translateX(${stop * 0.8}px) rotate(3deg)`, offset: 0.72 }, { transform: 'none' }], timing);
      note.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], timing);
      root.querySelector('.gate')!.animate([{}, { '--flash': v.kind === 'stopped' ? '#ff8f7a' : v.kind === 'unknown' ? '#ffc93c' : '#8ff0cf', offset: 0.5 }, {}] as Keyframe[], { duration: 420, delay: delay + 380 });
      setTimeout(() => { token.textContent = v.kind === 'ok' ? v.name : v.module; }, delay + 800);
      move.onfinish = () => { token.textContent = v.kind === 'ok' ? v.name : v.module; };
    });
    return li;
  }));
  const count = (k: Kind) => found.filter((v) => v.kind === k).length, n = found.length;
  result.textContent = n ? `${n} import${n > 1 ? 's' : ''}: ${count('ok')} passed, ${count('stopped')} stopped, ${count('unknown')} to look into, ${count('builtin')} built in.` : 'No imports found. Try a line such as: import yaml';
}
form.addEventListener('submit', (e) => { e.preventDefault(); check(); });
form.querySelectorAll<HTMLButtonElement>('[data-line]').forEach((b) => b.addEventListener('click', () => {
  if (!box.value.split('\n').includes(b.dataset.line!)) box.value = box.value.trimEnd() + '\n' + b.dataset.line;
  box.scrollTop = box.scrollHeight; check();
}));
const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { watch.disconnect(); check(); } }, { threshold: 0.3 });
watch.observe(root);
