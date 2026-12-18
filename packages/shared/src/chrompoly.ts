/**
 * Chromatic polynomial of a small simple graph. P(G, k) counts the proper colourings with at most
 * k colours. Every proper colouring splits the vertices into j non-empty independent sets (colour
 * classes), so P(G, k) = Σ a_j · k(k − 1)…(k − j + 1), where a_j is the number of ways to split the
 * vertices into exactly j independent sets. The a_j are found by listing those splits (at most 10
 * vertices), which also gives the chromatic number (the smallest j with a_j > 0) and an optimal
 * colouring. Deterministic, no AI.
 */
import { parseSimpleGraph, type SimpleGraph } from './graphprops';

export const CHROMPOLY_LIMITS = { maxVertices: 10, maxK: 20 } as const;

export interface ChromPolyInput {
  graph: SimpleGraph;
  /** The number of colours to count with. */
  k: number;
}

export interface ChromPolyResult {
  input: ChromPolyInput;
  n: number;
  m: number;
  components: number;
  /** splits[j] = ways to split the vertices into exactly j independent sets (index 0 unused). */
  splits: number[];
  /** coeffs[p] = coefficient of k^p, p = 0…n. */
  coeffs: number[];
  /** The polynomial written out, like "k⁴ − 4k³ + 6k² − 3k". */
  poly: string;
  chi: number;
  /** colour[v] = colour class (0-based) of vertex v in an optimal colouring. */
  colour: number[];
  /** P(G, k) for the chosen k. */
  value: number;
  /** P(G, 0…5), a short table. */
  table: number[];
  answer: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (p: number) => String(p).split('').map((ch) => SUP[Number(ch)]).join('');

/** Whole numbers with thousands separators and "−" for negatives. */
export const cpNum = (v: number) => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US');

/** The polynomial Σ coeffs[p] k^p written from the highest power down, like "k³ − 3k² + 2k". */
export function cpPolyText(coeffs: number[], x = 'k'): string {
  let out = '';
  for (let p = coeffs.length - 1; p >= 0; p--) {
    const c = coeffs[p]!;
    if (c === 0) continue;
    const abs = Math.abs(c);
    const body = p === 0 ? String(abs) : `${abs === 1 ? '' : abs}${x}${p === 1 ? '' : sup(p)}`;
    out += out ? ` ${c < 0 ? '−' : '+'} ${body}` : `${c < 0 ? '−' : ''}${body}`;
  }
  return out || '0';
}

/** Coefficients of the falling factorial k(k − 1)…(k − j + 1), index = power. */
export function cpFalling(j: number): number[] {
  let poly = [1];
  for (let i = 0; i < j; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let p = 0; p < poly.length; p++) {
      next[p + 1]! += poly[p]!;
      next[p]! -= i * poly[p]!;
    }
    poly = next;
  }
  return poly;
}

/** Evaluate Σ coeffs[p] k^p. */
export const cpEval = (coeffs: number[], k: number) => coeffs.reduce((s, c, p) => s + c * k ** p, 0);

export function parseChromPoly(edgesText: string, kText: string): { values?: ChromPolyInput; error?: string } {
  const g = parseSimpleGraph(edgesText);
  // parseSimpleGraph already allows at most 10 vertices (CHROMPOLY_LIMITS.maxVertices).
  if (!g.graph) return { error: g.error };
  const k = Number(kText.trim());
  if (!kText.trim() || !Number.isInteger(k) || k < 0 || k > CHROMPOLY_LIMITS.maxK) return { error: `The number of colours k is a whole number from 0 to ${CHROMPOLY_LIMITS.maxK}.` };
  return { values: { graph: g.graph, k } };
}

export function solveChromPoly(input: ChromPolyInput): ChromPolyResult {
  const { graph, k } = input;
  const n = graph.vertices.length;
  const adj: number[] = new Array<number>(n).fill(0);
  for (const [a, b] of graph.edges) {
    adj[a]! |= 1 << b;
    adj[b]! |= 1 << a;
  }
  // List the splits into independent sets: vertex v joins an existing class with none of its
  // neighbours, or opens a new class (restricted growth, so each split is listed once).
  const splits = new Array<number>(n + 1).fill(0);
  let best: number[] = [];
  const cls: number[] = new Array<number>(n).fill(0);
  const masks: number[] = [];
  const go = (v: number) => {
    if (v === n) {
      const j = masks.length;
      splits[j]!++;
      if (!best.length || j < Math.max(...best) + 1) best = [...cls];
      return;
    }
    for (let c = 0; c < masks.length; c++) {
      if (masks[c]! & adj[v]!) continue;
      masks[c]! |= 1 << v;
      cls[v] = c;
      go(v + 1);
      masks[c]! &= ~(1 << v);
    }
    masks.push(1 << v);
    cls[v] = masks.length - 1;
    go(v + 1);
    masks.pop();
  };
  go(0);
  const coeffs = new Array<number>(n + 1).fill(0);
  for (let j = 1; j <= n; j++) {
    if (!splits[j]) continue;
    const f = cpFalling(j);
    for (let p = 0; p < f.length; p++) coeffs[p]! += splits[j]! * f[p]!;
  }
  const chi = splits.findIndex((a, j) => j > 0 && a > 0);
  // Components: the lowest power with a non-zero coefficient.
  const components = coeffs.findIndex((c) => c !== 0);
  const value = cpEval(coeffs, k);
  const table = [0, 1, 2, 3, 4, 5].map((x) => cpEval(coeffs, x));
  const poly = cpPolyText(coeffs);
  const answer = `P(G, k) = ${poly}. With k = ${k} colours there ${value === 1 ? 'is 1 proper colouring' : `are ${cpNum(value)} proper colourings`}; the chromatic number is ${chi}.`;
  return { input, n, m: graph.edges.length, components, splits, coeffs, poly, chi, colour: best, value, table, answer };
}
