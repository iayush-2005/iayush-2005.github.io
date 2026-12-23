/**
 * A pocket version of autodep's import matching and typo check (names.py and packages.py there, MIT).
 * It knows the 1,500 most downloaded packages and never asks PyPI, so it says when it can't tell.
 */
export type Kind = 'builtin' | 'ok' | 'stopped' | 'unknown';
export interface Verdict { module: string; kind: Kind; name: string; why: string }

/** True when one typo (add, drop, change or swap a letter) separates two names. */
export function oneTypo(left: string, right: string): boolean {
  if (left === right) return true;
  if (left.length > right.length) [left, right] = [right, left];
  if (right.length - left.length > 1) return false;
  let i = 0;
  while (i < left.length && left[i] === right[i]) i++;
  if (left.length < right.length) return left.slice(i) === right.slice(i + 1);
  if (left.slice(i + 1) === right.slice(i + 1)) return true;
  return left[i] === right[i + 1] && left[i + 1] === right[i] && left.slice(i + 2) === right.slice(i + 2);
}
const canonical = (n: string) => n.replace(/[-_.]+/g, '-').toLowerCase();

export function makeGuard(data: string) {
  const [std, maps, ...rest] = data.trim().split('\n');
  const builtin = new Set(std.split(' '));
  const popular: string[] = [], byImport = new Map<string, string>();
  for (const line of rest) {
    const [name, mods] = line.split('=');
    popular.push(name);
    for (const m of mods?.split(',') ?? [name.replaceAll('-', '_')]) if (!byImport.has(m)) byImport.set(m, name);
  }
  for (const pair of maps.split(' ')) { const [name, m] = pair.split('='); byImport.set(m, name); }
  const known = new Set(popular);

  const lookalike = (name: string) => {
    const wanted = canonical(name);
    if (wanted.length < 4 || known.has(wanted)) return null;
    const bare = wanted.replace(/^python-/, '').replace(/-python$/, '');
    if (bare !== wanted && known.has(bare)) return bare;
    const squashed = wanted.replaceAll('-', '');
    return popular.find((p) => p.length >= 4 && (oneTypo(wanted, p) || squashed === p.replaceAll('-', ''))) ?? null;
  };
  return (module: string): Verdict => {
    if (builtin.has(module)) return { module, kind: 'builtin', name: module, why: 'Comes with Python, nothing to install' };
    const name = byImport.get(module);
    if (name) return { module, kind: 'ok', name, why: canonical(name) === canonical(module) ? 'A well-known package' : 'A well-known package with a different name' };
    const like = lookalike(module);
    if (like) return { module, kind: 'stopped', name: module, why: `One typo away from ${like}` };
    return { module, kind: 'unknown', name: module, why: 'Not on this page’s list. autodep would look inside it on PyPI' };
  };
}

/** Top-level modules a piece of Python imports, in order. */
export function imports(code: string): string[] {
  const found = new Set<string>();
  for (const line of code.split('\n')) {
    const from = line.match(/^\s*from\s+([A-Za-z_]\w*)[\w.]*\s+import\b/);
    if (from) found.add(from[1]);
    const plain = line.match(/^\s*import\s+([^#;]+)/);
    if (plain) for (const part of plain[1].split(',')) { const m = part.trim().match(/^([A-Za-z_]\w*)/); if (m) found.add(m[1]); }
  }
  return [...found];
}
