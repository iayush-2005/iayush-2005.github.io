/**
 * Auto-sort from my AstroNotes (src/lib/autosort.ts there, MIT): the same word weights, the same
 * folder score and the same limits. Only the parts for tags, caching and links are left out.
 */
export interface Note { title: string; body: string; folder?: string }

const STOP = new Set('a about above after again against all also am an and any are as at be because been before being below between both but by can did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours would could shall may might must one two three get got make made like use used using also via per etc note notes'.split(' '));

function stem(w: string): string {
  if (w.length > 5 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('es') && /(ss|sh|ch|x)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) return w.slice(0, -1);
  return w;
}
export const words = (text: string) =>
  text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)).map(stem);

type Vec = Map<string, number>;
function terms(n: Note): Vec {
  const m: Vec = new Map();
  for (const w of words(n.body)) m.set(w, (m.get(w) || 0) + 1);
  for (const w of words(n.title)) m.set(w, (m.get(w) || 0) + 3);
  return m;
}
const norm = (v: Vec) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0)) || 1;
export function cosine(a: Vec, b: Vec): number {
  let dot = 0;
  for (const [k, x] of a) dot += x * (b.get(k) ?? 0);
  return dot / (norm(a) * norm(b));
}
export function vectors(notes: Note[]): Vec[] {
  const all = notes.map(terms), df: Vec = new Map();
  for (const t of all) for (const k of t.keys()) df.set(k, (df.get(k) || 0) + 1);
  return all.map((t) => new Map([...t].map(([k, tf]) => [k, (1 + Math.log(tf)) * (Math.log((notes.length + 1) / (df.get(k)! + 1)) + 1)])));
}

export interface Result { folder: string | null; sure: boolean; scores: Record<string, number>; because: number[] }
/** Where does the last note belong? "sure" means AstroNotes would file it by itself. */
export function sortNote(notes: Note[]): Result {
  const v = vectors(notes), me = notes.length - 1;
  const folders = [...new Set(notes.slice(0, me).map((n) => n.folder!))];
  const ranked = folders.map((folder) => {
    const members = notes.map((n, i) => ({ i, f: n.folder, s: cosine(v[me], v[i]) })).filter((n) => n.f === folder && n.i !== me).sort((a, b) => b.s - a.s);
    const top = members.slice(0, 2);
    return { folder, score: top.reduce((s, x) => s + x.s, 0) / top.length, because: top.filter((x) => x.s > 0.05).map((x) => x.i) };
  }).sort((a, b) => b.score - a.score);
  const [best, second] = ranked, next = second?.score ?? 0;
  const ok = best.score >= 0.08 && best.score - next >= 0.04 && best.score >= 1.8 * next;
  return {
    folder: ok ? best.folder : null,
    sure: ok && best.score >= 0.1 && best.score >= 2.5 * next && words(notes[me].body).length >= 6,
    scores: Object.fromEntries(ranked.map((r) => [r.folder, r.score])),
    because: ok ? best.because : [],
  };
}
