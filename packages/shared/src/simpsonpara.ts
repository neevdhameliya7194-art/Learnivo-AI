/**
 * Simpson's paradox: two options compared inside each group and again after the groups are added
 * together. Each group is a vector (tried, worked) whose slope is the success rate; the totals are
 * the vector sums. The adjusted rate gives both options the same mix of groups (direct
 * standardisation). Deterministic, no AI.
 */

export const SIMPSON_LIMITS = { minGroups: 2, maxGroups: 4, maxN: 100000 } as const;

export interface SimpsonCell {
  won: number;
  n: number;
}

export interface SimpsonGroup {
  name: string;
  a: SimpsonCell;
  b: SimpsonCell;
}

export interface SimpsonInput {
  groups: SimpsonGroup[];
}

export type SimpsonBetter = 'A' | 'B' | 'same';

export interface SimpsonResult {
  input: SimpsonInput;
  rows: { name: string; rateA: number; rateB: number; better: SimpsonBetter; weight: number }[];
  total: { a: SimpsonCell; b: SimpsonCell; rateA: number; rateB: number; better: SimpsonBetter };
  /** Rates when both options get the same mix of groups. */
  adjusted: { a: number; b: number; better: SimpsonBetter };
  /** Every group agrees on one option, and the totals point to the other. */
  paradox: boolean;
  /** The option every group agrees on, or null. */
  inGroups: 'A' | 'B' | null;
  answer: string;
}

export const SIMPSON_EXAMPLES = [
  { label: 'Kidney stones', text: 'Small stones: 81/87, 234/270\nLarge stones: 192/263, 55/80' },
  { label: 'Two branches', text: 'Civil: 72/90, 9/10\nComputer: 2/10, 27/90' },
  { label: 'No paradox', text: 'Morning: 40/50, 30/50\nEvening: 35/50, 20/50' },
] as const;

/** A share as a percentage with 4 significant figures. */
export function fmtShare(v: number): string {
  return `${Number((v * 100).toPrecision(4))}%`;
}

export function parseSimpson(text: string): { values?: SimpsonInput; error?: string } {
  const L = SIMPSON_LIMITS;
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < L.minGroups || lines.length > L.maxGroups) return { error: `Give ${L.minGroups} to ${L.maxGroups} groups, one on each line.` };
  const groups: SimpsonGroup[] = [];
  for (const l of lines) {
    const m = /^([^:]+):\s*(\d+)\s*\/\s*(\d+)\s*[,\s]\s*(\d+)\s*\/\s*(\d+)$/.exec(l);
    if (!m) return { error: `“${l}” should look like Small stones: 81/87, 234/270.` };
    const name = m[1]!.trim();
    if (!name || name.length > 16) return { error: 'Group names have 1 to 16 letters.' };
    if (groups.some((g) => g.name.toLowerCase() === name.toLowerCase())) return { error: `${name} is listed twice.` };
    const [aw, an, bw, bn] = [Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])];
    if (an < 1 || bn < 1) return { error: `${name}: each option must be tried at least once.` };
    if (aw > an || bw > bn) return { error: `${name}: successes cannot be more than tries.` };
    if (Math.max(an, bn) > L.maxN) return { error: `Keep every count at ${L.maxN} or less.` };
    groups.push({ name, a: { won: aw, n: an }, b: { won: bw, n: bn } });
  }
  return { values: { groups } };
}

/** Compares won/n exactly, by cross-multiplying whole numbers. */
const better = (a: SimpsonCell, b: SimpsonCell): SimpsonBetter => {
  const d = a.won * b.n - b.won * a.n;
  return d > 0 ? 'A' : d < 0 ? 'B' : 'same';
};

export function solveSimpson(input: SimpsonInput): SimpsonResult {
  const { groups } = input;
  const add = (k: 'a' | 'b'): SimpsonCell => ({ won: groups.reduce((s, g) => s + g[k].won, 0), n: groups.reduce((s, g) => s + g[k].n, 0) });
  const [a, b] = [add('a'), add('b')];
  const all = a.n + b.n;
  const rows = groups.map((g) => ({ name: g.name, rateA: g.a.won / g.a.n, rateB: g.b.won / g.b.n, better: better(g.a, g.b), weight: (g.a.n + g.b.n) / all }));
  const adjA = rows.reduce((s, r) => s + r.weight * r.rateA, 0);
  const adjB = rows.reduce((s, r) => s + r.weight * r.rateB, 0);
  const total = { a, b, rateA: a.won / a.n, rateB: b.won / b.n, better: better(a, b) };
  const inGroups = rows.every((r) => r.better === 'A') ? 'A' : rows.every((r) => r.better === 'B') ? 'B' : null;
  const paradox = inGroups !== null && total.better !== 'same' && total.better !== inGroups;
  const overall = total.better === 'same' ? `Overall both succeed ${fmtShare(total.rateA)} of the time` : `Overall ${total.better} looks better (${fmtShare(Math.max(total.rateA, total.rateB))} against ${fmtShare(Math.min(total.rateA, total.rateB))})`;
  const answer = paradox
    ? `${overall}, but ${inGroups} is better in every group. This is Simpson’s paradox.`
    : inGroups === null
      ? `${overall}. The groups do not all agree, so this is not Simpson’s paradox.`
      : total.better === 'same'
        ? `${overall}, although ${inGroups} is better in every group.`
        : `${overall}, and ${inGroups} is also better in every group. No paradox.`;
  return { input, rows, total, adjusted: { a: adjA, b: adjB, better: Math.abs(adjA - adjB) < 1e-12 ? 'same' : adjA > adjB ? 'A' : 'B' }, paradox, inGroups, answer };
}
