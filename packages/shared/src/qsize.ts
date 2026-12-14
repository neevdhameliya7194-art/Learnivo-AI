/**
 * Query size estimation, as a query optimiser does it from catalogue statistics (n_r tuples,
 * V(A, r) distinct values, min and max of A), assuming values are spread evenly and conditions are
 * independent:
 *   σ A=c (r)      ≈ n_r ÷ V(A, r)              (0 when c is outside min to max)
 *   σ A≤c (r)      ≈ n_r · (c − min) ÷ (max − min), 0 below min and n_r from max up
 *   σ A=c ∧ B=b    ≈ n_r · s1 · s2               (s = selectivity = estimate ÷ n_r)
 *   σ A=c ∨ B=b    ≈ n_r · (1 − (1 − s1)(1 − s2))
 *   σ ¬(A=c)       ≈ n_r − estimate of σ A=c
 *   r ⋈ s on A     ≈ n_r · n_s ÷ max(V(A, r), V(A, s))  (the lower of the two estimates)
 *   r × s          = n_r · n_s
 * Deterministic, no AI.
 */

export const QSIZE_LIMITS = { maxTuples: 1e9, maxValue: 1e12 } as const;

export interface QsizeInput {
  /** Tuples in r. */
  nr: number;
  /** Distinct values of A in r. */
  va: number;
  /** Smallest and largest value of A in r. */
  min: number;
  max: number;
  /** The constant c in A = c and A ≤ c. */
  c: number;
  /** Distinct values of B in r (for B = b). */
  vb: number;
  /** Tuples in s. */
  ns: number;
  /** Distinct values of A in s. */
  vas: number;
}

export interface QsizeEstimate {
  key: 'eq' | 'le' | 'and' | 'or' | 'not' | 'join' | 'cross';
  label: string;
  /** Estimated tuples. */
  size: number;
  /** Estimated tuples ÷ the most possible (n_r, or n_r · n_s for the join). */
  selectivity: number;
  working: string;
}

export interface QsizeResult {
  input: QsizeInput;
  estimates: QsizeEstimate[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
/** Estimates: whole numbers from 1000 up, otherwise 4 significant figures. */
export const showQsize = (x: number) => (Math.abs(x) >= 1000 ? String(Math.round(x)).replace('-', '−') : s4(x));
const par = (x: number) => (x < 0 ? `(${s4(x)})` : s4(x));
export const showQsizePct = (x: number) => `${s4(x * 100)}%`;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

export function parseQsize(nr: string, va: string, min: string, max: string, c: string, vb: string, ns: string, vas: string): { values?: QsizeInput; error?: string } {
  const NR = num(nr);
  if (!Number.isInteger(NR) || NR < 1 || NR > QSIZE_LIMITS.maxTuples) return { error: 'n_r, the tuples in r, must be a whole number from 1 to 1000000000.' };
  const VA = num(va);
  if (!Number.isInteger(VA) || VA < 1) return { error: 'V(A, r) must be a whole number of distinct values, at least 1.' };
  if (VA > NR) return { error: `V(A, r) = ${VA} is more than the ${NR} tuples of r: r cannot hold more distinct values than tuples.` };
  const MIN = num(min);
  const MAX = num(max);
  if (!Number.isFinite(MIN) || !Number.isFinite(MAX) || Math.abs(MIN) > QSIZE_LIMITS.maxValue || Math.abs(MAX) > QSIZE_LIMITS.maxValue) return { error: 'Type numbers for min(A) and max(A).' };
  if (MIN >= MAX) return { error: 'min(A) must be below max(A).' };
  const C = num(c);
  if (!Number.isFinite(C) || Math.abs(C) > QSIZE_LIMITS.maxValue) return { error: 'Type a number for the constant c.' };
  const VB = num(vb);
  if (!Number.isInteger(VB) || VB < 1) return { error: 'V(B, r) must be a whole number of distinct values, at least 1.' };
  if (VB > NR) return { error: `V(B, r) = ${VB} is more than the ${NR} tuples of r.` };
  const NS = num(ns);
  if (!Number.isInteger(NS) || NS < 1 || NS > QSIZE_LIMITS.maxTuples) return { error: 'n_s, the tuples in s, must be a whole number from 1 to 1000000000.' };
  const VAS = num(vas);
  if (!Number.isInteger(VAS) || VAS < 1) return { error: 'V(A, s) must be a whole number of distinct values, at least 1.' };
  if (VAS > NS) return { error: `V(A, s) = ${VAS} is more than the ${NS} tuples of s.` };
  return { values: { nr: NR, va: VA, min: MIN, max: MAX, c: C, vb: VB, ns: NS, vas: VAS } };
}

export function solveQsize(input: QsizeInput): QsizeResult {
  const { nr, va, min, max, c, vb, ns, vas } = input;
  const outside = c < min || c > max;
  const eq = outside ? 0 : nr / va;
  const le = c < min ? 0 : c >= max ? nr : (nr * (c - min)) / (max - min);
  const s1 = eq / nr;
  const s2 = 1 / vb;
  const and = nr * s1 * s2;
  const or = nr * (1 - (1 - s1) * (1 - s2));
  const not = nr - eq;
  const big = Math.max(va, vas);
  const join = (nr * ns) / big;
  const cross = nr * ns;
  const estimates: QsizeEstimate[] = [
    {
      key: 'eq',
      label: 'σ A = c (r)',
      size: eq,
      selectivity: eq / nr,
      working: outside ? `σ A = ${s4(c)}: ${s4(c)} is outside min to max (${s4(min)} to ${s4(max)}), so no tuple can match: 0` : `σ A = ${s4(c)} ≈ n_r ÷ V(A, r) = ${nr} ÷ ${va} = ${showQsize(eq)}`,
    },
    {
      key: 'le',
      label: 'σ A ≤ c (r)',
      size: le,
      selectivity: le / nr,
      working: c < min ? `σ A ≤ ${s4(c)}: c is below min(A) = ${s4(min)}, so 0` : c >= max ? `σ A ≤ ${s4(c)}: c is at or above max(A) = ${s4(max)}, so every tuple: ${nr}` : `σ A ≤ ${s4(c)} ≈ n_r · (c − min) ÷ (max − min) = ${nr} × (${s4(c)} − ${par(min)}) ÷ (${s4(max)} − ${par(min)}) = ${showQsize(le)}`,
    },
    {
      key: 'and',
      label: 'σ A = c ∧ B = b (r)',
      size: and,
      selectivity: and / nr,
      working: `σ A = c ∧ B = b ≈ n_r · s1 · s2 = ${nr} × ${s4(s1)} × ${s4(s2)} = ${showQsize(and)} (s1 = ${showQsize(eq)} ÷ ${nr}, s2 = 1 ÷ V(B, r) = 1 ÷ ${vb})`,
    },
    {
      key: 'or',
      label: 'σ A = c ∨ B = b (r)',
      size: or,
      selectivity: or / nr,
      working: `σ A = c ∨ B = b ≈ n_r · (1 − (1 − s1)(1 − s2)) = ${nr} × (1 − ${s4(1 - s1)} × ${s4(1 - s2)}) = ${showQsize(or)}`,
    },
    { key: 'not', label: 'σ ¬(A = c) (r)', size: not, selectivity: not / nr, working: `σ ¬(A = c) ≈ n_r − ${showQsize(eq)} = ${showQsize(not)}` },
    {
      key: 'join',
      label: 'r ⋈ s on A',
      size: join,
      selectivity: join / cross,
      working: `r ⋈ s ≈ n_r · n_s ÷ max(V(A, r), V(A, s)) = ${nr} × ${ns} ÷ ${big} = ${showQsize(join)} (the other estimate, n_r · n_s ÷ ${big === va ? vas : va} = ${showQsize(cross / (big === va ? vas : va))}, is not lower)`,
    },
    { key: 'cross', label: 'r × s', size: cross, selectivity: 1, working: `r × s = n_r · n_s = ${nr} × ${ns} = ${showQsize(cross)}` },
  ];
  const keyNote = vas === ns ? ' (A is a key of s, so each r tuple joins at most one s tuple: at most n_r)' : va === nr ? ' (A is a key of r, so at most n_s)' : '';
  estimates[5]!.working += keyNote;
  const answer = `r ⋈ s on A ≈ ${showQsize(join)} tuples; σ A = ${s4(c)} ≈ ${showQsize(eq)} and σ A ≤ ${s4(c)} ≈ ${showQsize(le)} of the ${nr} tuples of r.`;
  return { input, estimates, answer };
}
