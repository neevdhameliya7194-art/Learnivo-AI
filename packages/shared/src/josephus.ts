/**
 * The Josephus problem. n people stand in a circle numbered 1 … n. Counting starts at person 1;
 * every k-th person still standing leaves, and counting goes on from the next one, until one survives.
 *   Simulation: the order in which people leave, step by step.
 *   Recurrence (0-based): J(1) = 0, J(m) = (J(m − 1) + k) mod m; the survivor is J(n) + 1.
 *   For k = 2 the closed form: write n = 2^p + L with 0 ≤ L < 2^p, the survivor is 2L + 1.
 * Deterministic, no AI.
 */

export const JOSEPHUS_LIMITS = { maxN: 60, maxK: 100 } as const;

export interface JosephusInput {
  n: number;
  k: number;
}

export interface JosephusStep {
  /** Who leaves at this step (1-based). */
  out: number;
  /** Who is still in the circle after this step. */
  left: number[];
  /** Where counting starts for the next step (null at the end). */
  next: number | null;
}

export interface JosephusResult {
  input: JosephusInput;
  order: number[];
  steps: JosephusStep[];
  survivor: number;
  /** J(m) + 1 for m = 1 … n: the survivor of a circle of m people. */
  table: number[];
  closed: { p: number; L: number } | null;
  answer: string;
}

export function parseJosephus(nText: string, kText: string): { values?: JosephusInput; error?: string } {
  const L = JOSEPHUS_LIMITS;
  const nt = nText.trim();
  const kt = kText.trim();
  const n = /^\d+$/.test(nt) ? Number(nt) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > L.maxN) return { error: `The number of people n is a whole number from 1 to ${L.maxN}.` };
  const k = /^\d+$/.test(kt) ? Number(kt) : NaN;
  if (!Number.isInteger(k) || k < 1 || k > L.maxK) return { error: `The step k is a whole number from 1 to ${L.maxK}.` };
  return { values: { n, k } };
}

/** Survivor (1-based) by the recurrence alone. */
export function josephusSurvivor(n: number, k: number): number {
  let j = 0;
  for (let m = 2; m <= n; m++) j = (j + k) % m;
  return j + 1;
}

const ordinal = (k: number) => {
  const s = k % 100 >= 11 && k % 100 <= 13 ? 'th' : k % 10 === 1 ? 'st' : k % 10 === 2 ? 'nd' : k % 10 === 3 ? 'rd' : 'th';
  return `${k}${s}`;
};

export function solveJosephus(input: JosephusInput): JosephusResult {
  const { n, k } = input;
  const circle = Array.from({ length: n }, (_, i) => i + 1);
  const steps: JosephusStep[] = [];
  const order: number[] = [];
  let pos = 0;
  while (circle.length > 1) {
    pos = (pos + k - 1) % circle.length;
    const out = circle.splice(pos, 1)[0]!;
    order.push(out);
    if (pos === circle.length) pos = 0;
    steps.push({ out, left: [...circle], next: circle.length > 1 ? circle[pos]! : null });
  }
  const survivor = circle[0]!;
  const table: number[] = [];
  let j = 0;
  for (let m = 1; m <= n; m++) {
    if (m > 1) j = (j + k) % m;
    table.push(j + 1);
  }
  let closed: { p: number; L: number } | null = null;
  if (k === 2) {
    let pow = 1;
    let p = 0;
    while (pow * 2 <= n) {
      pow *= 2;
      p++;
    }
    closed = { p, L: n - pow };
  }
  const who = k === 1 ? 'every person in turn' : `every ${ordinal(k)} person`;
  const answer =
    n === 1
      ? 'With one person there is nobody to remove: person 1 survives.'
      : `With n = ${n} and ${who} out, the order is ${order.join(', ')}, and person ${survivor} survives.` +
        (closed ? ` Closed form: n = 2^${closed.p} + ${closed.L}, so the survivor is 2·${closed.L} + 1 = ${2 * closed.L + 1}.` : ` The recurrence J(m) = (J(m − 1) + ${k}) mod m agrees: J(${n}) + 1 = ${table[n - 1]}.`);
  return { input, order, steps, survivor, table, closed, answer };
}
