import { PLANETS, angle, spot, labels, marsLine, toJd, helio3, dist, year, FIRST_DAY, LAST_DAY } from '../lib/orbits';
import type { Space } from './space';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const hero = $<HTMLElement>('.hero'), stage = $<HTMLElement>('#stage'), date = $<HTMLInputElement>('#date');
const readout = $<HTMLElement>('#readout'), said = $<HTMLElement>('#said'), play = $<HTMLButtonElement>('#play');
const speed = $<HTMLInputElement>('#speed'), picks = [...document.querySelectorAll<HTMLButtonElement>('#picks button')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const SPEEDS: [days: number, text: string][] = [[1, '1 day a second'], [7, '1 week a second'], [30.44, '1 month a second'], [365.25, '1 year a second'], [3652.5, '10 years a second']];

const today = () => { const d = new Date(); return toJd(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)); };
const asDate = (jd: number) => new Date((jd - 2440587.5) * 864e5);
const iso = (jd: number) => asDate(jd).toISOString().slice(0, 10);
const long = (jd: number) => asDate(jd).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const km = (au: number) => { const m = au * 149.5978707; return m >= 1000 ? `${(m / 1000).toFixed(2)} billion km` : `${Math.round(m)} million km`; };
const light = (au: number) => { const min = (au * 149597870.7) / 299792.458 / 60; return min >= 90 ? `${(min / 60).toFixed(1)} hours` : `${Math.round(min)} minutes`; };
const span = (y: number) => (y < 1.5 && Math.abs(y - 1) > 0.01 ? `${Math.round(y * 365.25)} days` : y < 1.5 ? '365 days' : `${y < 10 ? y.toFixed(1) : Math.round(y)} Earth years`);

function facts(jd: number, i: number) {
  if (i < 0) return marsLine(jd);
  const sun = km(Math.hypot(...helio3(i, jd)));
  if (i === 2) return `Earth is ${sun} from the Sun. Its year: 365 days.`;
  const d = dist(i, jd);
  return `${PLANETS[i]} is ${sun} from the Sun and ${km(d)} from Earth. Light from it takes ${light(d)}. Its year: ${span(year(i))}.`;
}

let jd = today(), focus = -1, playing = !calm.matches, space: Space | undefined;

// The flat drawing, used when there is no WebGL.
function flat() {
  const at = PLANETS.map((_, i) => angle(i, jd)), dots = document.querySelectorAll('.flat .planet'), names = $('.flat .names');
  at.forEach((a, i) => { const p = spot(i, a); dots[i].setAttribute('cx', p.x.toFixed(1)); dots[i].setAttribute('cy', p.y.toFixed(1)); });
  labels(at).forEach((l, i) => { const t = names.children[i]; t.setAttribute('x', l.x.toFixed(1)); t.setAttribute('y', l.y.toFixed(1)); t.setAttribute('text-anchor', l.anchor); });
  $('#orrery-title').textContent = `Diagram of the eight planets around the Sun on ${long(jd)}`;
}
function tell(aloud = false) {
  if (document.activeElement !== date) date.value = iso(jd);
  readout.textContent = facts(jd, focus);
  if (aloud) said.textContent = `${long(jd)}. ${facts(jd, focus)}`;
  if (!space) flat();
}
function setPlaying(on: boolean) { playing = on; play.textContent = on ? 'Pause' : 'Play'; wake(); }
function go(i: number, aloud = true) {
  focus = i;
  space?.visit(i);
  picks.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.go) === i)));
  tell(aloud); wake();
}

date.addEventListener('change', () => {
  if (!date.validity.valid || !date.value) return;
  setPlaying(false); glide(toJd(Date.parse(date.value + 'T12:00Z')));
});
$('#today').addEventListener('click', () => { setPlaying(false); glide(today()); });
$('#time').addEventListener('submit', (e) => e.preventDefault());
play.addEventListener('click', () => setPlaying(!playing));
speed.addEventListener('input', () => { $('#speed-text').textContent = SPEEDS[+speed.value][1]; speed.setAttribute('aria-valuetext', SPEEDS[+speed.value][1]); });
speed.setAttribute('aria-valuetext', SPEEDS[+speed.value][1]);
picks.forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.go))));

let from = 0, to = 0, glideStart = -1;
function glide(target: number) {
  if (!space || calm.matches) { jd = target; tell(true); return wake(); }
  from = jd; to = target; glideStart = performance.now(); wake();
}

let wake = () => {};
$<HTMLElement>('#time').hidden = false;
tell();

async function start() {
  const { Space } = await import('./space');
  const canvas = document.createElement('canvas');
  canvas.className = 'sky'; canvas.setAttribute('aria-hidden', 'true');
  space = new Space(canvas, jd); // throws without WebGL 2
  hero.prepend(canvas); hero.classList.add('live');
  $<HTMLElement>('#picks').hidden = $<HTMLElement>('#drag').hidden = false;

  const tags = ['Sun', ...PLANETS].map((name) => { const s = document.createElement('span'); s.className = 'tag'; s.textContent = name; s.setAttribute('aria-hidden', 'true'); hero.append(s); return s; });
  let widths = tags.map((t) => t.offsetWidth);
  document.fonts.ready.then(() => { widths = tags.map((t) => t.offsetWidth); });

  let box = { x: 0, y: 0, r: 1 }, dpr = 1, quality = 1, quiet: number[][] = [];
  const measure = () => {
    const h = hero.getBoundingClientRect(), s = stage.getBoundingClientRect();
    box = { x: s.left - h.left + s.width / 2, y: s.top - h.top + s.height / 2, r: Math.min(s.width, s.height * 1.3) / 2 };
    quiet = ['.words', '.console'].map((q) => { const t = $(q).getBoundingClientRect(); return [t.left - h.left, t.top - h.top, t.right - h.left, t.bottom - h.top]; });
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (h.width * h.height))) * quality;
    wake();
  };

  let seen = true, running = false, last = 0, told = 0, slow = 0, settle = 0, spin = 0, clock = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (dt > 0.034 && ++slow > 40 && quality > 0.5) { quality *= 0.75; slow = 0; measure(); } // a slow phone: draw fewer pixels
    if (glideStart >= 0) {
      const k = Math.min(1, (now - glideStart) / 1400), e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      jd = from + (to - from) * e; settle = 1;
      if (k === 1) { glideStart = -1; tell(true); }
    } else if (playing) {
      jd += SPEEDS[+speed.value][0] * dt * (focus < 0 ? 1 : 0.35);
      if (jd > LAST_DAY - 1 || jd < FIRST_DAY) { jd = Math.min(LAST_DAY - 1, Math.max(FIRST_DAY, jd)); setPlaying(false); }
      settle = 1;
    }
    if (!calm.matches) { clock += dt; spin *= 0.94; space!.yaw += spin + (playing && !held ? 0.02 * dt : 0); }
    if (now - told > 250) { told = now; tell(); }
    space!.jd = jd;
    space!.tilt = calm.matches ? 0 : Math.min(1, scrollY / hero.offsetHeight) * 0.75; // scrolling lifts the camera
    space!.draw(box, dpr, clock, calm.matches ? 1 : 1 - Math.exp(-dt * 4.5), quiet);
    place();
    settle = Math.max(0, settle - dt * 0.5);
    running = seen && !document.hidden && (playing || held || glideStart >= 0 || settle > 0 || Math.abs(spin) > 1e-4);
    if (running) requestAnimationFrame(frame);
  };
  wake = () => { settle = Math.max(settle, 1); if (!running && seen) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  // Names: the biggest first, and a name that would cover another one waits its turn.
  const ORDER = [0, 5, 6, 7, 8, 3, 4, 2, 1];
  function place() {
    const sun = space!.views[0], wide = canvas.clientWidth;
    const taken = [...quiet, [sun.x - sun.r, sun.y - sun.r, sun.x + sun.r, sun.y + sun.r]];
    for (const k of ORDER) {
      const v = space!.views[k], w = widths[k], x = v.x - w / 2, y = v.y + v.r + 5;
      const ok = v.visible && (focus < 0 ? k > 0 : k === focus + 1 ? false : v.r < 60) && x > 4 && x + w < wide - 4 && !taken.some((t) => x < t[2] && x + w > t[0] && y < t[3] && y + 20 > t[1]);
      tags[k].style.opacity = ok ? '1' : '0';
      if (ok) { tags[k].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; taken.push([x, y, x + w, y + 20]); }
    }
  }

  // Look around: drag sideways and up or down. On touch screens an up-down drag still scrolls the page.
  let held = false, px = 0, py = 0, moved = 0;
  const free = (e: Event) => !(e.target as Element).closest('a, button, input, label, h1, p, form');
  hero.addEventListener('pointerdown', (e) => { if (!free(e) || e.button) return; held = true; space!.turn = null; px = e.clientX; py = e.clientY; moved = 0; hero.setPointerCapture(e.pointerId); hero.classList.add('held'); wake(); });
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    if (!held) { hero.classList.toggle('over', e.pointerType === 'mouse' && free(e) && hit(e.clientX - r.left, e.clientY - r.top) >= 0); return; }
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    spin = -dx * 0.005; space!.yaw += spin; space!.pitch = Math.max(-0.4, Math.min(1.5, space!.pitch + dy * 0.005)); wake();
  });
  const release = (e: PointerEvent) => {
    if (!held) return;
    held = false; hero.classList.remove('held');
    if (e.type === 'pointerup' && moved < 6) { const r = hero.getBoundingClientRect(), k = hit(e.clientX - r.left, e.clientY - r.top); if (k > 0) go(k - 1); else if (focus >= 0) go(-1); }
    if (calm.matches) spin = 0;
    wake();
  };
  hero.addEventListener('pointerup', release); hero.addEventListener('pointercancel', release);
  const hit = (x: number, y: number) => {
    let best = -1, near = 1e9;
    space!.views.forEach((v, k) => { const d = Math.hypot(v.x - x, v.y - y) - Math.max(v.r, 14); if (k && v.visible && d < 6 && d < near) { near = d; best = k; } });
    return best;
  };

  addEventListener('scroll', () => { if (!calm.matches && seen) wake(); }, { passive: true });
  new ResizeObserver(measure).observe(hero);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  canvas.addEventListener('webglcontextlost', () => { space = undefined; wake = () => {}; canvas.remove(); tags.forEach((t) => t.remove()); hero.classList.remove('live'); setPlaying(false); $<HTMLElement>('#picks').hidden = $<HTMLElement>('#drag').hidden = true; });
  setPlaying(playing);
  measure();
}
start().catch(() => {
  // No WebGL 2: keep the drawing, and hide what only makes sense in 3D.
  space = undefined; hero.classList.remove('live'); document.querySelector('.sky')?.remove();
  playing = false; play.hidden = true; $<HTMLElement>('#speed-field').hidden = $<HTMLElement>('#speed-text').hidden = true;
  tell();
});
