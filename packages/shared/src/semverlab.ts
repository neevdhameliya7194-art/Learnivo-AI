/**
 * Semantic versioning: MAJOR.MINOR.PATCH with an optional pre-release. Which of the published
 * versions fits every requirement (^, ~, x, comparisons), and which one is installed: the highest.
 * The ranges follow the rules of npm. Deterministic, no AI.
 */

export interface SvVersion {
  major: number;
  minor: number;
  patch: number;
  pre: string[];
}

interface Comparator {
  op: '>=' | '>' | '<' | '<=' | '=';
  v: SvVersion;
}

export interface SvRange {
  text: string;
  /** Any of these sets, all comparators inside a set. */
  sets: Comparator[][];
}

export interface SvInput {
  versions: SvVersion[];
  ranges: SvRange[];
}

export interface SvRow {
  version: SvVersion;
  text: string;
  fits: boolean[];
}

export interface SvResult {
  input: SvInput;
  /** Highest version first. */
  rows: SvRow[];
  chosen: string | null;
  fitting: string[];
  /** What each requirement means, written with comparisons. */
  meaning: string[];
  notes: string[];
  answer: string;
}

export function showSv(v: SvVersion): string {
  return `${v.major}.${v.minor}.${v.patch}${v.pre.length ? `-${v.pre.join('.')}` : ''}`;
}

export function compareSv(a: SvVersion, b: SvVersion): number {
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (core) return core;
  // A pre-release comes before the finished version.
  if (!a.pre.length || !b.pre.length) return b.pre.length - a.pre.length && (a.pre.length ? -1 : 1);
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const [p, q] = [a.pre[i], b.pre[i]];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    const [pn, qn] = [/^\d+$/.test(p), /^\d+$/.test(q)];
    if (pn && qn) return Number(p) - Number(q);
    if (pn !== qn) return pn ? -1 : 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

export function readSv(text: string): SvVersion | null {
  const m = text.trim().match(/^v?(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/);
  if (!m) return null;
  const pre = m[4]?.split('.') ?? [];
  if (pre.some((p) => /^0\d+$/.test(p))) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), pre };
}

export function nextSv(v: SvVersion, change: 'major' | 'minor' | 'patch'): SvVersion {
  // A pre-release of the wanted step is simply finished: 2.0.0-beta → 2.0.0.
  const { major, minor, patch, pre } = v;
  if (change === 'major') return pre.length && !minor && !patch ? { major, minor, patch, pre: [] } : { major: major + 1, minor: 0, patch: 0, pre: [] };
  if (change === 'minor') return pre.length && !patch ? { major, minor, patch, pre: [] } : { major, minor: minor + 1, patch: 0, pre: [] };
  return { major, minor, patch: pre.length ? patch : patch + 1, pre: [] };
}

function readRange(text: string): SvRange | null {
  const sets: Comparator[][] = [];
  for (const part of text.split('||')) {
    const words = part.trim().replace(/(>=|<=|>|<|=|\^|~)\s+/g, '$1').split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    const set: Comparator[] = [];
    for (const w of words) {
      const m = w.match(/^(>=|<=|>|<|=|\^|~)?v?(.+)$/);
      if (!m) return null;
      const op = (m[1] ?? '=') as Comparator['op'] | '^' | '~';
      const full = readSv(m[2]!);
      let [major, minor, patch]: (number | null)[] = [null, null, null];
      let pre: string[] = [];
      if (full) ({ major, minor, patch, pre } = full);
      else {
        // Parts can be left out or written as x: 1, 1.2, 1.x, 1.2.x, *
        const parts = m[2]!.split('.');
        if (parts.length > 3 || !parts.every((x) => /^(0|[1-9]\d{0,4}|[xX*])$/.test(x))) return null;
        const n = parts.map((x) => (/\d/.test(x) ? Number(x) : null));
        const gap = n.indexOf(null);
        [major, minor, patch] = [n[0] ?? null, gap === 0 ? null : (n[1] ?? null), gap === 0 || gap === 1 ? null : (n[2] ?? null)];
      }
      const low = (): SvVersion => ({ major: major ?? 0, minor: minor ?? 0, patch: patch ?? 0, pre });
      // "<2.0.0-0" also keeps out pre-releases of 2.0.0.
      const below = (a: number, b: number, c: number): Comparator => ({ op: '<', v: { major: a, minor: b, patch: c, pre: ['0'] } });
      const from: Comparator = { op: '>=', v: low() };
      if (major === null) {
        if (op === '<' || op === '>') return null;
        set.push(from);
      } else if (op === '^') {
        const top = major > 0 || minor === null ? below(major + 1, 0, 0) : minor > 0 || patch === null ? below(0, minor + 1, 0) : below(0, 0, patch + 1);
        set.push(from, top);
      } else if (op === '~' || op === '=') {
        if (op === '=' && patch !== null) set.push({ op: '=', v: low() });
        else set.push(from, minor === null ? below(major + 1, 0, 0) : below(major, minor + 1, 0));
      } else if (patch !== null || op === '>=' || op === '<') set.push(op === '<' && patch === null ? below(major, minor ?? 0, 0) : { op, v: low() });
      else {
        const [a, b] = minor === null ? [major + 1, 0] : [major, minor + 1];
        set.push(op === '>' ? { op: '>=', v: { major: a, minor: b, patch: 0, pre: [] } } : below(a, b, 0));
      }
    }
    sets.push(set);
  }
  return { text: text.trim().replace(/\s+/g, ' '), sets };
}

export function fitsSv(v: SvVersion, range: SvRange): boolean {
  return range.sets.some((set) => {
    const inside = set.every(({ op, v: b }) => {
      const d = compareSv(v, b);
      return op === '>=' ? d >= 0 : op === '>' ? d > 0 : op === '<' ? d < 0 : op === '<=' ? d <= 0 : d === 0;
    });
    if (!inside || !v.pre.length) return inside;
    // A pre-release only counts when the range itself names a pre-release of the same version.
    return set.some(({ v: b }) => b.pre.length && b.major === v.major && b.minor === v.minor && b.patch === v.patch);
  });
}

export function parseSv(f: { versions: string; ranges: string[] }): { values?: SvInput; error?: string } {
  const words = f.versions.split(/[\s,;]+/).filter(Boolean);
  if (!words.length) return { error: 'Type at least one published version, such as 1.2.0.' };
  if (words.length > 16) return { error: 'Use at most 16 versions.' };
  const versions: SvVersion[] = [];
  for (const w of words) {
    const v = readSv(w);
    if (!v) return { error: `"${w.slice(0, 16)}" is not a version. Write three numbers without leading zeros, such as 1.2.0 or 2.0.0-beta.1.` };
    if (versions.some((u) => compareSv(u, v) === 0)) return { error: `${showSv(v)} is listed twice.` };
    versions.push(v);
  }
  const texts = f.ranges.map((t) => t.trim()).filter(Boolean);
  if (!texts.length) return { error: 'Type at least one requirement, such as ^1.2.0.' };
  const ranges: SvRange[] = [];
  for (const t of texts) {
    const r = readRange(t);
    if (!r) return { error: `"${t.slice(0, 18)}" is not a requirement that the lab knows. Use ^1.2.0, ~1.2.0, 1.x, >=1.2.0 <2.0.0 or an exact version.` };
    ranges.push(r);
  }
  return { values: { versions, ranges } };
}

export function solveSv(input: SvInput): SvResult {
  const { ranges } = input;
  const rows = [...input.versions].sort((a, b) => compareSv(b, a)).map((version): SvRow => ({ version, text: showSv(version), fits: ranges.map((r) => fitsSv(version, r)) }));
  const good = rows.filter((r) => r.fits.every(Boolean));
  const chosen = good[0]?.text ?? null;
  const meaning = ranges.map((r) => {
    const sets = r.sets.map((s) => s.map(({ op, v }) => `${op === '=' ? 'exactly ' : `${op.replace('>=', '≥').replace('<=', '≤')} `}${showSv(op === '<' && v.pre.join() === '0' ? { ...v, pre: [] } : v)}`).join(' and '));
    return `${r.text} means ${sets.join(', or ')}.`;
  });
  const notes: string[] = [];
  const n = ranges.length;
  const newest = rows.find((r) => !r.version.pre.length) ?? rows[0]!;
  if (chosen === null) {
    const none = ranges.filter((_, i) => rows.every((r) => !r.fits[i])).map((r) => r.text);
    if (none.length) notes.push(`No published version fits ${none.join(' or ')} at all.`);
    else {
      const free = ranges.filter((_, i) => rows.some((r) => r.fits.every((x, j) => x || j === i))).map((r) => r.text);
      notes.push(free.length ? `Each requirement can be met alone, but not all together. Dropping ${free.join(' or ')} would solve it.` : 'Each requirement can be met alone, but not all together.');
      notes.push('npm then installs two copies side by side. Many other tools stop with a version conflict.');
    }
  } else if (newest.text !== chosen && compareSv(newest.version, good[0]!.version) > 0) {
    const blocking = ranges.filter((_, i) => !newest.fits[i]).map((r) => r.text);
    notes.push(`The newest version ${newest.text} is not used, because ${blocking.join(' and ')} ${blocking.length === 1 ? 'does' : 'do'} not allow it.`);
  }
  if (rows.some((r) => r.version.pre.length && r.fits.some((x) => !x))) notes.push('A pre-release such as 2.0.0-beta is only taken when a requirement names a pre-release of the same version.');
  return {
    input, rows, chosen, fitting: good.map((r) => r.text), meaning, notes,
    answer: chosen === null ? `No version fits ${n === 1 ? 'the requirement' : `all ${n} requirements`}.` : `Version ${chosen} is installed: ${good.length === 1 ? 'the only one' : `the highest of ${good.length}`} that fit${good.length === 1 ? 's' : ''} ${n === 1 ? 'the requirement' : `all ${n} requirements`}.`,
  };
}
