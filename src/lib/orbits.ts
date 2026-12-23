/**
 * Planet positions, taken from my own AstroNotes engine (src/lib/engine.ts there, MIT).
 * JPL approximate elements, table 1, valid 1800 to 2050. qa/check.mjs compares this file
 * with the Rust engine's output, the same check AstroNotes runs.
 */
type Six = [number, number, number, number, number, number];
const EL: ReadonlyArray<readonly [Six, Six]> = [
  [[0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  [[0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418]],
  [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0]],
  [[1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  [[5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]]
];


const EARTH = 2;
const J2000 = 2451545;
const rad = (d: number) => d * Math.PI / 180;

function kepler(M: number, e: number): number {
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}
function elements(i: number, jd: number): Six {
  const t = (jd - J2000) / 36525;
  return EL[i][0].map((v, k) => { const x = v + EL[i][1][k] * t; return k >= 2 ? rad(x) : x; }) as Six;
}
function orbitPoint(el: Six, E: number): [number, number, number] {
  const [a, e, inc, , peri, node] = el, w = peri - node;
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(inc), si = Math.sin(inc);
  return [(cw * cn - sw * sn * ci) * xp + (-sw * cn - cw * sn * ci) * yp, (cw * sn + sw * cn * ci) * xp + (-sw * sn + cw * cn * ci) * yp, sw * si * xp + cw * si * yp];
}
export function helio3(i: number, jd: number): [number, number, number] {
  const el = elements(i, jd), d = (el[3] - el[4]) * 180 / Math.PI;
  const M = rad((((d + 180) % 360) + 360) % 360 - 180);
  return orbitPoint(el, kepler(M, el[1]));
}
export function dist(i: number, jd: number): number {
  const p = helio3(i, jd), o = i === EARTH ? [0, 0, 0] : helio3(EARTH, jd);
  return Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
}


export const PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
const SIZE = [4, 5.5, 5.5, 5, 9.5, 8.5, 7, 7];
export const CENTRE = 280;
export const ring = (i: number) => 46 + i * 28;
export const size = (i: number) => SIZE[i];

export const toJd = (ms: number) => ms / 864e5 + 2440587.5;
/** Direction from the Sun, in radians, seen from above its north pole. */
export const angle = (i: number, jd: number) => {
  const [x, y] = helio3(i, jd);
  return Math.atan2(y, x);
};
export const spot = (i: number, a: number) => ({ x: CENTRE + ring(i) * Math.cos(a), y: CENTRE - ring(i) * Math.sin(a) });

type Label = { x: number; y: number; anchor: 'start' | 'middle' | 'end' };
type Box = [left: number, top: number, right: number, bottom: number];

/** Where each name goes: the first spot around its planet that covers no other planet or name. */
export function labels(angles: number[]): Label[] {
  const dots = angles.map((a, i) => spot(i, a));
  const taken: Box[] = dots.map(({ x, y }, i) => [x - SIZE[i] - 2, y - SIZE[i] - 2, x + SIZE[i] + 2, y + SIZE[i] + 2]);
  taken.push([CENTRE - 19, CENTRE - 19, CENTRE + 19, CENTRE + 19]); // the Sun
  return dots.map(({ x, y }, i) => {
    const gap = SIZE[i] + 6, w = PLANETS[i].length * 8.6;
    const right: Label = { x: x + gap, y: y + 5, anchor: 'start' };
    const left: Label = { x: x - gap, y: y + 5, anchor: 'end' };
    const above: Label = { x, y: y - gap - 1, anchor: 'middle' };
    const below: Label = { x, y: y + gap + 10, anchor: 'middle' };
    const d = SIZE[i] * 0.7 + 3;
    const corners: Label[] = [
      { x: x + d, y: y - d, anchor: 'start' }, { x: x + d, y: y + d + 11, anchor: 'start' },
      { x: x - d, y: y - d, anchor: 'end' }, { x: x - d, y: y + d + 11, anchor: 'end' },
    ];
    const box = (l: Label): Box => {
      const from = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2;
      return [from, l.y - 13, from + w, l.y + 4];
    };
    const clashes = (l: Label) => {
      const [x0, y0, x1, y1] = box(l);
      const outside = x0 < 14 || x1 > 546 || y0 < 14 || y1 > 546 ? 1 : 0; // would be cut off on a phone
      return outside + taken.filter((t, k) => k !== i && x0 < t[2] && x1 > t[0] && y0 < t[3] && y1 > t[1]).length;
    };
    const options = [...(x >= CENTRE ? [right, above, below, left] : [left, above, below, right]), ...corners];
    const best = options.reduce((a, b) => (clashes(b) < clashes(a) ? b : a));
    taken.push(box(best));
    return best;
  });
}

export const marsLine = (jd: number) => {
  const km = dist(3, jd) * 149.5978707;
  return `Mars is ${Math.round(km)} million km from Earth, so its light takes ${Math.round((km * 1e6) / 299792.458 / 60)} minutes to arrive.`;
};

/** Length of a planet's year, in Earth years. */
export const year = (i: number) => 36000 / EL[i][1][3];
export const FIRST_DAY = 2378496.5, LAST_DAY = 2470172.5;
