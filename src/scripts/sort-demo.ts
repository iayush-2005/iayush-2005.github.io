import { sampleNotes } from '../data/sample-notes';
import { sortNote, vectors, cosine, type Result } from '../lib/autosort';

const root = document.querySelector<HTMLElement>('.sort')!;
const canvas = root.querySelector('canvas')!, ctx = canvas.getContext('2d')!;
const form = root.querySelector('form')!, box = root.querySelector('textarea')!, result = root.querySelector<HTMLElement>('.result')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const folders = [...new Set(sampleNotes.map((n) => n.folder))];
const COLOURS = ['#8fb6ff', '#ffab8f', '#8ff0cf', '#e3b5ff'];

interface Dot { x: number; y: number; vx: number; vy: number; r: number; folder: number; title: string }
let W = 0, H = 0;
// Folder centres, as parts of the width and height; the inbox sits in the middle.
const HUBS = [[0.23, 0.27], [0.77, 0.27], [0.23, 0.77], [0.77, 0.77]];
const hub = (k: number) => (k < 0 ? [W / 2, H / 2] : [HUBS[k][0] * W, HUBS[k][1] * H]);
const dots: Dot[] = sampleNotes.map((n) => ({ x: 0, y: 0, vx: 0, vy: 0, r: 6, folder: folders.indexOf(n.folder), title: n.title }));
const me: Dot = { x: 0, y: 0, vx: 0, vy: 0, r: 10, folder: -1, title: 'Your note' };
const all = [...dots, me];
const vecs = vectors(sampleNotes);
const links = dots.flatMap((_, i) => dots.slice(i + 1).map((_, j) => [i, i + 1 + j, cosine(vecs[i], vecs[i + 1 + j])])).filter((l) => l[2] > 0.05);
let last: Result | undefined, shown = folders.map(() => 0), held: Dot | null = null, energy = 1, running = false, seen = false;

function step() {
  energy = 0;
  for (const d of all) {
    if (d === held) continue;
    const [hx, hy] = hub(d.folder);
    d.vx += (hx - d.x) * 0.012; d.vy += (hy - d.y) * 0.012;
    for (const o of all) {
      if (o === d) continue;
      const dx = d.x - o.x || 0.1, dy = d.y - o.y || 0.1, gap = Math.hypot(dx, dy), want = Math.min(W * 0.11, 58);
      if (gap < want) { const push = ((want - gap) / gap) * 0.045; d.vx += dx * push; d.vy += dy * push; }
    }
    d.vx *= 0.82; d.vy *= 0.82; d.x += d.vx; d.y += d.vy;
    energy += Math.abs(d.vx) + Math.abs(d.vy);
  }
  shown = shown.map((s, k) => { const goal = last?.scores[folders[k]] ?? 0, n = s + (goal - s) * 0.09; energy += Math.abs(goal - n); return n; });
}
function draw() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const R = Math.min(W * 0.19, H * 0.2), full = Math.max(0.3, ...shown);
  ctx.textAlign = 'center';
  folders.forEach((name, k) => {
    const [x, y] = hub(k), won = me.folder === k;
    ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fillStyle = COLOURS[k] + (won ? '2e' : '14'); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = COLOURS[k] + '44'; ctx.stroke();
    if (shown[k] > 0.003) { ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + 6.283 * (shown[k] / full) * 0.98); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = COLOURS[k]; ctx.stroke(); }
    ctx.font = '700 15px "Roboto Slab Variable", serif'; ctx.fillStyle = '#fff'; ctx.fillText(name, x, y - R - 9);
  });
  if (me.folder < 0) { ctx.font = '600 13px system-ui'; ctx.fillStyle = '#c9d0ff'; ctx.fillText('Inbox', W / 2, H / 2 + 34); }
  for (const [a, b, s] of links) line(dots[a], dots[b], `rgba(200,210,255,${Math.min(0.5, 0.12 + s)})`, 1);
  if (me.folder >= 0) for (const i of last!.because) line(me, dots[i], '#ffc93c', 2.5);
  for (const d of dots) { ball(d, COLOURS[d.folder]); if (W > 420) { ctx.font = '500 12px system-ui'; ctx.fillStyle = '#e4e8ff'; ctx.fillText(d.title, d.x, d.y + 20); } }
  ctx.shadowColor = '#ffc93c'; ctx.shadowBlur = 18; ball(me, '#ffc93c'); ctx.shadowBlur = 0;
}
const line = (a: Dot, b: Dot, colour: string, w: number) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = colour; ctx.lineWidth = w; ctx.stroke(); };
const ball = (d: Dot, colour: string) => { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fillStyle = colour; ctx.fill(); };
function frame() { step(); draw(); running = seen && (energy > 0.15 || !!held); if (running) requestAnimationFrame(frame); }
function wake() {
  if (calm.matches && !held) { for (let i = 0; i < 400; i++) step(); return draw(); }
  if (!running && seen) { running = true; requestAnimationFrame(frame); }
}
function size() {
  const first = !W, ow = W, oh = H;
  W = canvas.clientWidth; H = canvas.clientHeight; const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  all.forEach((d, i) => { if (first) { const [x, y] = hub(d.folder); d.x = x + 24 * Math.cos(i * 2.4); d.y = y + 24 * Math.sin(i * 2.4); } else { d.x *= W / ow; d.y *= H / oh; } });
  draw(); wake();
}
function sort() {
  const text = box.value.trim();
  if (!text) { result.textContent = 'Write a few words first.'; box.focus(); return; }
  last = sortNote([...sampleNotes, { title: '', body: text }]);
  const [x, y] = hub(-1);
  me.x = x; me.y = y; me.vx = me.vy = 0;
  me.folder = last.folder ? folders.indexOf(last.folder) : -1;
  const near = last.because.map((i) => `“${sampleNotes[i].title}”`).join(' and ');
  result.replaceChildren();
  const strong = document.createElement('strong');
  strong.textContent = !last.folder ? 'Stays in the Inbox.' : last.sure ? `Filed in ${last.folder}.` : `Suggests ${last.folder}.`;
  result.append(strong, !last.folder ? ' No folder clearly wins, so it doesn’t guess.' : last.sure ? ` It is closest to ${near}.` : ` It looks like ${near}, but not enough to move it without asking.`);
  wake();
}
form.addEventListener('submit', (e) => { e.preventDefault(); sort(); });
form.querySelectorAll<HTMLButtonElement>('[data-text]').forEach((b) => b.addEventListener('click', () => { box.value = b.dataset.text!; sort(); }));
box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sort(); } });
const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
canvas.addEventListener('pointerdown', (e) => { const [x, y] = at(e); held = all.find((d) => Math.hypot(d.x - x, d.y - y) < 22) ?? null; if (held) { canvas.setPointerCapture(e.pointerId); wake(); } });
canvas.addEventListener('pointermove', (e) => { const [x, y] = at(e); if (held) { held.x = x; held.y = y; held.vx = held.vy = 0; } canvas.style.cursor = held ? 'grabbing' : all.some((d) => Math.hypot(d.x - x, d.y - y) < 14) ? 'grab' : ''; });
for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, () => { held = null; wake(); });
new ResizeObserver(size).observe(canvas);
let ran = false;
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !ran) { ran = true; sort(); } else if (seen) wake(); }, { threshold: 0.25 }).observe(canvas);
