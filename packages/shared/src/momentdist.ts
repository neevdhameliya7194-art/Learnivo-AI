/**
 * Moment distribution (Hardy Cross) for a continuous beam of 1 to 4 spans on supports A, B, C…
 * The two outer ends are fixed or pinned; the interior supports are pinned (no settlement). Each
 * span has a length L (m), a relative second moment I, a full-length UDL w (kN/m) and a point load
 * P (kN) at midspan. Member-end moments are clockwise positive:
 *   fixed-end moments FEM = ∓(wL²/12 + PL/8) at the left and right ends;
 *   stiffness k = 4EI/L (relative I/L), distribution factor k/Σk at an interior joint, 1 at a
 *   pinned end and 0 at a fixed end; carry-over factor ½.
 * Each cycle balances every joint at once (the tabular method) and carries half of each balancing
 * moment to the far end, until the carry-overs are negligible. The bending moment along the beam
 * (sagging positive) is M(x) = M_left(1 − x/L) − M_right·x/L + the simply supported moment.
 * Deterministic, no AI.
 */

export const MOMENT_DIST_LIMITS = { maxSpans: 4, maxL: 50, maxLoad: 1000, maxI: 100, maxCycles: 500 } as const;

export type BeamEnd = 'fixed' | 'pinned';

export interface MdSpan {
  l: number;
  i: number;
  w: number;
  p: number;
}

export interface MdInput {
  left: BeamEnd;
  right: BeamEnd;
  spans: MdSpan[];
}

export interface MdCycle {
  /** Balancing moments, two per span (left end, right end). */
  bal: number[];
  /** Carry-over moments that follow them. */
  co: number[];
}

export interface MdResult {
  input: MdInput;
  /** Two entries per span, in order AB, BA, BC, CB, … */
  fem: number[];
  df: number[];
  cycles: MdCycle[];
  /** Final member-end moments (clockwise positive). */
  final: number[];
  /** Bending moment at each support, sagging positive (hogging is negative). */
  support: number[];
  /** Left and right reactions of each span (kN, upward). */
  shears: [number, number][];
  /** Total reaction at each support (kN). */
  reactions: number[];
  /** Largest sagging moment and where (span index, distance from its left support). */
  maxSag: { m: number; span: number; x: number };
  converged: boolean;
  answer: string;
}

export const MD_SUPPORTS = 'ABCDE';

/** 4 significant figures, "−" for negatives. */
export const mdSig = (v: number) => {
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

const num = (t: string) => Number(t.trim().replace(/[−–]/g, '-'));

export function parseMomentDist(left: BeamEnd, right: BeamEnd, spansText: string): { values?: MdInput; error?: string } {
  const lines = spansText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const L = MOMENT_DIST_LIMITS;
  if (!lines.length) return { error: 'Type one span per line or separated by ;, as L I w P, such as 6 1 10 0.' };
  if (lines.length > L.maxSpans) return { error: `Use at most ${L.maxSpans} spans.` };
  const spans: MdSpan[] = [];
  for (const [k, line] of lines.entries()) {
    const parts = line.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 4) return { error: `Span ${k + 1} needs four numbers: length L, relative I, UDL w and midspan load P.` };
    const [l, i, w, p] = parts.map(num) as [number, number, number, number];
    if (!Number.isFinite(l) || l <= 0 || l > L.maxL) return { error: `Span ${k + 1}: the length is above 0 and up to ${L.maxL} m.` };
    if (!Number.isFinite(i) || i <= 0 || i > L.maxI) return { error: `Span ${k + 1}: the relative I is above 0 and up to ${L.maxI}.` };
    if (!Number.isFinite(w) || w < 0 || w > L.maxLoad || !Number.isFinite(p) || p < 0 || p > L.maxLoad) return { error: `Span ${k + 1}: loads are from 0 to ${L.maxLoad} (kN/m and kN), acting downwards.` };
    spans.push({ l, i, w, p });
  }
  if (spans.every((s) => s.w === 0 && s.p === 0)) return { error: 'Put a load on at least one span.' };
  return { values: { left, right, spans } };
}

/** Bending moment (sagging positive) at x along a span with end moments ml, mr (clockwise +). */
export function mdMomentAt(s: MdSpan, ml: number, mr: number, x: number): number {
  const m0 = (s.w * x * (s.l - x)) / 2 + (s.p * Math.min(x, s.l - x)) / 2;
  return ml * (1 - x / s.l) - mr * (x / s.l) + m0;
}

export function solveMomentDist(input: MdInput): MdResult {
  const { spans, left, right } = input;
  const n = spans.length;
  const ends = 2 * n;
  const fem = spans.flatMap((s) => {
    const f = (s.w * s.l * s.l) / 12 + (s.p * s.l) / 8;
    return [-f, f];
  });
  const k = spans.map((s) => s.i / s.l);
  // Joint j (0 … n) has member ends: right end of span j − 1 (index 2j − 1) and left end of span j (2j).
  const jointEnds = (j: number) => [2 * j - 1, 2 * j].filter((e) => e >= 0 && e < ends);
  const df = Array<number>(ends).fill(0);
  for (let j = 0; j <= n; j++) {
    const es = jointEnds(j);
    if (es.length === 1) {
      const fixed = j === 0 ? left === 'fixed' : right === 'fixed';
      df[es[0]!] = fixed ? 0 : 1;
    } else {
      const total = k[j - 1]! + k[j]!;
      df[2 * j - 1] = k[j - 1]! / total;
      df[2 * j] = k[j]! / total;
    }
  }
  const scale = Math.max(...fem.map(Math.abs), 1e-9);
  const cycles: MdCycle[] = [];
  let pending = fem.slice();
  const final = fem.slice();
  let converged = false;
  for (let c = 0; c < MOMENT_DIST_LIMITS.maxCycles; c++) {
    const bal = Array<number>(ends).fill(0);
    for (let j = 0; j <= n; j++) {
      const es = jointEnds(j);
      const unbalanced = es.reduce((s, e) => s + pending[e]!, 0);
      for (const e of es) bal[e] = -df[e]! * unbalanced;
    }
    const co = Array<number>(ends).fill(0);
    for (let e = 0; e < ends; e++) co[e % 2 === 0 ? e + 1 : e - 1]! += bal[e]! / 2;
    for (let e = 0; e < ends; e++) final[e]! += bal[e]! + co[e]!;
    cycles.push({ bal, co });
    pending = co;
    if (Math.max(...co.map(Math.abs)) < scale * 1e-10) {
      converged = true;
      break;
    }
  }
  // A pinned end has no moment; clean the last carry-over left there.
  if (left === 'pinned') final[0] = 0;
  if (right === 'pinned') final[ends - 1] = 0;
  const support = Array.from({ length: n + 1 }, (_, j) => (j < n ? final[2 * j]! : -final[ends - 1]!) || 0);
  const shears = spans.map((s, t) => {
    const a = (s.w * s.l) / 2 + s.p / 2 - (final[2 * t]! + final[2 * t + 1]!) / s.l;
    return [a, s.w * s.l + s.p - a] as [number, number];
  });
  const reactions = Array.from({ length: n + 1 }, (_, j) => (j > 0 ? shears[j - 1]![1] : 0) + (j < n ? shears[j]![0] : 0));
  let maxSag = { m: -Infinity, span: 0, x: 0 };
  spans.forEach((s, t) => {
    const va = shears[t]![0];
    const xs = [0, s.l / 2, s.l];
    if (s.w > 0) xs.push(va / s.w, (va - s.p) / s.w);
    for (const x of xs) {
      if (x < 0 || x > s.l) continue;
      const m = mdMomentAt(s, final[2 * t]!, final[2 * t + 1]!, x);
      if (m > maxSag.m + 1e-12) maxSag = { m, span: t, x };
    }
  });
  const names = MD_SUPPORTS;
  const answer = `Bending moment at the supports: ${support.map((m, j) => `${names[j]} ${mdSig(m)}`).join(', ')} kN·m (hogging is −). The largest sagging moment is ${mdSig(Math.max(0, maxSag.m))} kN·m, ${mdSig(maxSag.x)} m from ${names[maxSag.span]}.`;
  return { input, fem, df, cycles, final, support, shears, reactions, maxSag, converged, answer };
}

/**
 * Independent check by slope–deflection: M_ab = FEM_ab + 2(EI/L)(2θa + θb), with joint
 * equilibrium at every joint that can rotate. Returns the member-end moments (clockwise +).
 */
export function slopeDeflection(input: MdInput): number[] {
  const { spans, left, right } = input;
  const n = spans.length;
  const free = Array.from({ length: n + 1 }, (_, j) => (j === 0 ? left === 'pinned' : j === n ? right === 'pinned' : true));
  const idx: number[] = [];
  let m = 0;
  free.forEach((f, j) => (idx[j] = f ? m++ : -1));
  const A = Array.from({ length: m }, () => Array<number>(m).fill(0));
  const b = Array<number>(m).fill(0);
  const fem = spans.flatMap((s) => {
    const f = (s.w * s.l * s.l) / 12 + (s.p * s.l) / 8;
    return [-f, f];
  });
  // Moment at end of span t: near joint a, far joint c: FEM + 2k(2θa + θc).
  spans.forEach((s, t) => {
    const kk = s.i / s.l;
    for (const [near, far, e] of [
      [t, t + 1, 2 * t],
      [t + 1, t, 2 * t + 1],
    ] as const) {
      const row = idx[near]!;
      if (row < 0) continue;
      A[row]![row]! += 4 * kk;
      if (idx[far]! >= 0) A[row]![idx[far]!]! += 2 * kk;
      b[row]! -= fem[e]!;
    }
  });
  // Gaussian elimination with partial pivoting.
  for (let c = 0; c < m; c++) {
    let p = c;
    for (let r = c + 1; r < m; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    [A[c], A[p]] = [A[p]!, A[c]!];
    [b[c], b[p]] = [b[p]!, b[c]!];
    for (let r = c + 1; r < m; r++) {
      const f = A[r]![c]! / A[c]![c]!;
      for (let q = c; q < m; q++) A[r]![q]! -= f * A[c]![q]!;
      b[r]! -= f * b[c]!;
    }
  }
  const x = Array<number>(m).fill(0);
  for (let r = m - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let q = r + 1; q < m; q++) s -= A[r]![q]! * x[q]!;
    x[r] = s / A[r]![r]!;
  }
  const theta = (j: number) => (idx[j]! >= 0 ? x[idx[j]!]! : 0);
  return spans.flatMap((s, t) => {
    const kk = s.i / s.l;
    return [fem[2 * t]! + 2 * kk * (2 * theta(t) + theta(t + 1)), fem[2 * t + 1]! + 2 * kk * (2 * theta(t + 1) + theta(t))];
  });
}
