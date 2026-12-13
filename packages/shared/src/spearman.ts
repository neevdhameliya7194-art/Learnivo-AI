/**
 * Spearman's rank correlation coefficient. Both lists are ranked (largest value = rank 1, tied
 * values share the average of the ranks they cover), d = rank difference, and
 * ρ = 1 − 6(Σd² + CF) / (n(n² − 1)), where the textbook tie correction CF adds (m³ − m)/12 for
 * every group of m tied values in either list. Pearson's r on the ranks is shown alongside: it
 * equals ρ exactly when there are no ties. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export interface SpearmanInput {
  x: number[];
  y: number[];
}

export interface SpearmanTie {
  list: 'x' | 'y';
  value: number;
  count: number;
  rank: number;
  correction: number;
}

export interface SpearmanResult {
  input: SpearmanInput;
  n: number;
  rx: number[];
  ry: number[];
  d: number[];
  d2: number[];
  sumD2: number;
  ties: SpearmanTie[];
  correction: number;
  rho: number;
  pearsonRanks: number;
  strength: string;
  answer: string;
}

function readList(text: string, name: string): { values?: number[]; error?: string } {
  const parts = text
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return { error: `Enter the ${name} values, separated by commas or spaces.` };
  const out: number[] = [];
  for (const p of parts) {
    const v = Number(p.replace('−', '-'));
    if (!Number.isFinite(v)) return { error: `"${p}" in the ${name} list is not a number.` };
    out.push(v);
  }
  return { values: out };
}

export function parseSpearman(x: string, y: string): { values?: SpearmanInput; error?: string } {
  const a = readList(x, 'first');
  if (a.error) return { error: a.error };
  const b = readList(y, 'second');
  if (b.error) return { error: b.error };
  const xs = a.values!;
  const ys = b.values!;
  if (xs.length !== ys.length) return { error: `The lists must pair up: the first has ${xs.length} values and the second has ${ys.length}.` };
  if (xs.length < 3) return { error: 'Enter at least 3 pairs to rank.' };
  if (xs.length > 30) return { error: 'Keep it to 30 pairs at most, so the table stays readable.' };
  if (xs.every((v) => v === xs[0])) return { error: 'All the first values are equal, so they cannot be ranked against each other.' };
  if (ys.every((v) => v === ys[0])) return { error: 'All the second values are equal, so they cannot be ranked against each other.' };
  return { values: { x: xs, y: ys } };
}

/** Ranks with the largest value as rank 1; ties share the average rank. */
export function spearmanRanks(values: number[]): { ranks: number[]; groups: { value: number; count: number; rank: number }[] } {
  const order = values.map((v, i) => ({ v, i })).sort((p, q) => q.v - p.v || p.i - q.i);
  const ranks = new Array<number>(values.length).fill(0);
  const groups: { value: number; count: number; rank: number }[] = [];
  let k = 0;
  while (k < order.length) {
    let j = k;
    while (j + 1 < order.length && order[j + 1]!.v === order[k]!.v) j++;
    const rank = (k + 1 + j + 1) / 2;
    for (let t = k; t <= j; t++) ranks[order[t]!.i] = rank;
    if (j > k) groups.push({ value: order[k]!.v, count: j - k + 1, rank });
    k = j + 1;
  }
  return { ranks, groups };
}

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i]! - ma) * (b[i]! - mb);
    saa += (a[i]! - ma) ** 2;
    sbb += (b[i]! - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}

export function spearmanStrength(rho: number): string {
  const a = Math.abs(rho);
  if (a > 1 - 1e-12) return rho > 0 ? 'perfect positive' : 'perfect negative';
  if (a < 1e-12) return 'no';
  const word = a >= 0.8 ? 'strong' : a >= 0.5 ? 'moderate' : a >= 0.3 ? 'weak' : 'very weak';
  return `${word} ${rho > 0 ? 'positive' : 'negative'}`;
}

export function solveSpearman(input: SpearmanInput): SpearmanResult {
  const n = input.x.length;
  const X = spearmanRanks(input.x);
  const Y = spearmanRanks(input.y);
  const d = X.ranks.map((r, i) => r - Y.ranks[i]!);
  const d2 = d.map((v) => v * v);
  const sumD2 = d2.reduce((s, v) => s + v, 0);
  const ties: SpearmanTie[] = [
    ...X.groups.map((g) => ({ list: 'x' as const, ...g, correction: (g.count ** 3 - g.count) / 12 })),
    ...Y.groups.map((g) => ({ list: 'y' as const, ...g, correction: (g.count ** 3 - g.count) / 12 })),
  ];
  const correction = ties.reduce((s, t) => s + t.correction, 0);
  const rho = 1 - (6 * (sumD2 + correction)) / (n * (n * n - 1));
  const pearsonRanks = pearson(X.ranks, Y.ranks);
  const strength = spearmanStrength(rho);
  const answer =
    `ρ = 1 − 6 × (${sig4(sumD2)}${correction ? ` + ${sig4(correction)}` : ''}) / (${n} × (${n}² − 1)) = ${sig4(rho)}: ${strength === 'no' ? 'no' : `a ${strength}`} rank correlation` +
    (ties.length ? ` (with the tie correction; Pearson’s r on the ranks is ${sig4(pearsonRanks)}).` : '.');
  return { input, n, rx: X.ranks, ry: Y.ranks, d, d2, sumD2, ties, correction, rho, pearsonRanks, strength, answer };
}
