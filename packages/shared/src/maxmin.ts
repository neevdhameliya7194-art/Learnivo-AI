/**
 * Max-min fair sharing of one link (progressive filling, "water filling").
 * Every flow that has not got its demand receives the same share per unit of weight. Each round:
 *   unit = remaining capacity / (sum of the weights of the flows still waiting);
 *   every waiting flow whose demand is at most weight × unit gets its demand and leaves;
 *   if none can be satisfied, each waiting flow gets weight × unit and the capacity is used up.
 * The result cannot raise any flow without lowering a flow that already has less (per unit of weight).
 * Jain's fairness index J = (Σx)² / (n Σx²). Deterministic, no AI.
 */

export interface MaxMinInput {
  capacity: number;
  demands: number[];
  /** One weight per flow (all 1 for plain max-min). */
  weights: number[];
  weighted: boolean;
}

export interface MaxMinRound {
  round: number;
  remaining: number;
  weightSum: number;
  unit: number;
  /** Indexes satisfied in this round (their demand fits); empty in the last round when the rest are capped. */
  satisfied: number[];
  /** Indexes capped at weight × unit in this round (only in the last round). */
  capped: number[];
  text: string;
}

export interface MaxMinResult {
  input: MaxMinInput;
  names: string[];
  alloc: number[];
  /** Final share per unit of weight given to the capped flows (null if every demand was met). */
  level: number | null;
  rounds: MaxMinRound[];
  used: number;
  unused: number;
  totalDemand: number;
  jain: number;
  /** Split in proportion to demand, for comparison (each flow gets C·d/Σd, or its demand if all fit). */
  proportional: number[];
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showMaxMin = s4;
export const maxMinName = (i: number) => String.fromCharCode(65 + i);

function list(text: string, what: string, lo: number, hi: number): { value?: number[]; error?: string } {
  const parts = text
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { error: `Enter the ${what}, separated by commas.` };
  const out: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isFinite(v)) return { error: `“${p}” is not a number: enter the ${what} as numbers separated by commas.` };
    if (v < lo || v > hi) return { error: `Keep every one of the ${what} between ${lo} and ${hi}.` };
    out.push(v);
  }
  return { value: out };
}

export function parseMaxMin(capacity: string, demands: string, weights: string, weighted: boolean): { values?: MaxMinInput; error?: string } {
  const t = capacity.trim();
  const c = Number(t);
  if (!t || !Number.isFinite(c)) return { error: 'Enter the link capacity as a number.' };
  if (c <= 0 || c > 1e6) return { error: 'Keep the link capacity above 0 and at most 1000000.' };
  const d = list(demands, 'demands', 0.001, 1e6);
  if (d.error) return { error: d.error };
  if (d.value!.length < 2) return { error: 'Enter at least 2 demands, one per flow.' };
  if (d.value!.length > 10) return { error: 'Use at most 10 flows.' };
  let w = d.value!.map(() => 1);
  if (weighted) {
    const ww = list(weights, 'weights', 0.01, 100);
    if (ww.error) return { error: ww.error };
    if (ww.value!.length !== d.value!.length) return { error: `Give one weight per flow: ${d.value!.length} demands but ${ww.value!.length} weights.` };
    w = ww.value!;
  }
  return { values: { capacity: c, demands: d.value!, weights: w, weighted } };
}

/** Jain's fairness index of a list of allocations. */
export function jainIndex(x: number[]): number {
  const s = x.reduce((a, b) => a + b, 0);
  const q = x.reduce((a, b) => a + b * b, 0);
  return q === 0 ? 1 : (s * s) / (x.length * q);
}

export function solveMaxMin(input: MaxMinInput): MaxMinResult {
  const { capacity, demands, weights, weighted } = input;
  const n = demands.length;
  const names = demands.map((_, i) => maxMinName(i));
  const alloc = demands.map(() => 0);
  const waiting = new Set(demands.map((_, i) => i));
  const rounds: MaxMinRound[] = [];
  let remaining = capacity;
  let level: number | null = null;
  const eps = 1e-12;
  while (waiting.size > 0) {
    const ids = [...waiting];
    const weightSum = ids.reduce((a, i) => a + weights[i]!, 0);
    const unit = remaining / weightSum;
    const fits = ids.filter((i) => demands[i]! <= weights[i]! * unit * (1 + eps));
    const round = rounds.length + 1;
    const share = (i: number) => (weighted ? `${s4(weights[i]!)} × ${s4(unit)} = ${s4(weights[i]! * unit)}` : s4(unit));
    if (fits.length > 0) {
      const before = remaining;
      for (const i of fits) {
        alloc[i] = demands[i]!;
        waiting.delete(i);
        remaining -= demands[i]!;
      }
      remaining = Math.max(0, remaining);
      const head = weighted
        ? `Round ${round}: ${s4(before)} left over weight ${s4(weightSum)} gives ${s4(unit)} per unit of weight.`
        : `Round ${round}: ${s4(before)} left over ${ids.length} flow${ids.length === 1 ? '' : 's'} gives a fair share of ${s4(unit)} each.`;
      const got = fits.map((i) => `${names[i]} (demand ${s4(demands[i]!)} ≤ ${share(i)})`).join(', ');
      rounds.push({ round, remaining: before, weightSum, unit, satisfied: fits, capped: [], text: `${head} Fully served: ${got}; ${s4(remaining)} is left.` });
    } else {
      for (const i of ids) alloc[i] = weights[i]! * unit;
      const head = weighted
        ? `Round ${round}: ${s4(remaining)} left over weight ${s4(weightSum)} gives ${s4(unit)} per unit of weight.`
        : `Round ${round}: ${s4(remaining)} left over ${ids.length} flow${ids.length === 1 ? '' : 's'} gives a fair share of ${s4(unit)} each.`;
      rounds.push({
        round,
        remaining,
        weightSum,
        unit,
        satisfied: [],
        capped: ids,
        text: `${head} No demand fits, so ${ids.map((i) => `${names[i]} gets ${share(i)}`).join(', ')} and the link is full.`,
      });
      level = unit;
      remaining = 0;
      waiting.clear();
    }
  }
  const totalDemand = demands.reduce((a, b) => a + b, 0);
  const used = alloc.reduce((a, b) => a + b, 0);
  const unused = Math.max(0, capacity - used);
  const jain = jainIndex(alloc);
  const proportional = totalDemand <= capacity ? [...demands] : demands.map((d) => (capacity * d) / totalDemand);
  const lines = [
    `Total demand ${s4(totalDemand)} against a capacity of ${s4(capacity)}${totalDemand <= capacity ? ': everything fits, so every flow simply gets its demand' : `: ${s4(totalDemand - capacity)} too much, so someone must get less than they ask`}`,
    ...rounds.map((r) => r.text),
    `Shares: ${names.map((nm, i) => `${nm} ${s4(alloc[i]!)}`).join(', ')}; used ${s4(used)} of ${s4(capacity)}${unused > 1e-9 ? `, ${s4(unused)} left idle` : ''}`,
    `Jain's fairness index (Σx)²/(n Σx²) = ${s4(used)}² / (${n} × ${s4(alloc.reduce((a, b) => a + b * b, 0))}) = ${s4(jain)}`,
    totalDemand <= capacity
      ? 'Nobody is short, so a split in proportion to demand gives the same shares'
      : `Split in proportion to demand instead: ${names.map((nm, i) => `${nm} ${s4(proportional[i]!)}`).join(', ')} (Jain ${s4(jainIndex(proportional))}): big asks would take more from the small ones`,
  ];
  const answer =
    level === null
      ? `All ${n} demands fit in ${s4(capacity)}: ${names.map((nm, i) => `${nm} ${s4(alloc[i]!)}`).join(', ')}.`
      : `Max-min fair shares of ${s4(capacity)}: ${names.map((nm, i) => `${nm} ${s4(alloc[i]!)}`).join(', ')}, after ${rounds.length} round${rounds.length === 1 ? '' : 's'} of filling.`;
  return { input, names, alloc, level, rounds, used, unused, totalDemand, jain, proportional, lines, answer };
}
