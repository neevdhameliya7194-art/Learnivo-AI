/**
 * Mamdani fuzzy inference with one input and one output.
 *   Fuzzify: the crisp input x gets a membership μ in every input set (triangles a/b/c or trapezoids a/b/c/d).
 *   Rules "A>B" (if x is A then y is B) fire with strength μA(x); several rules to the same output set
 *   combine by max. Each output set is clipped at its strength (min implication).
 *   Aggregate: the clipped sets are joined by max.
 *   Defuzzify: the centroid (centre of gravity) of the aggregated shape, found exactly by integrating the
 *   piecewise-linear shape between its corners and crossings, and the mean of maximum for comparison.
 * Deterministic, no AI.
 */

export const FUZZY_LIMITS = { maxSets: 7, maxRules: 12, maxAbs: 1e6 } as const;

export interface FuzzySet {
  name: string;
  /** Corners a ≤ b ≤ c ≤ d; a triangle has b = c. */
  pts: [number, number, number, number];
}

export interface FuzzyRule {
  from: string;
  to: string;
}

export interface FuzzyInput {
  x: number;
  inputs: FuzzySet[];
  outputs: FuzzySet[];
  rules: FuzzyRule[];
}

export interface FuzzyResult {
  input: FuzzyInput;
  /** μ of x in every input set, in input order. */
  mu: { name: string; mu: number }[];
  /** Each rule with the strength it fires at. */
  fired: { from: string; to: string; strength: number }[];
  /** Clip level of every output set (max of its rules), in output order. */
  clip: { name: string; h: number }[];
  /** Corners of the aggregated shape, left to right, over the output range. */
  shape: [number, number][];
  lo: number;
  hi: number;
  area: number;
  height: number;
  centroid: number | null;
  mom: number | null;
  answer: string;
}

export function fmtFuzzy(v: number): string {
  const s = String(Number(v.toPrecision(4)));
  return s === '-0' ? '0' : s.replace('-', '−');
}

/** Membership of v in a trapezoid. */
export function fuzzyMu(s: FuzzySet, v: number): number {
  const [a, b, c, d] = s.pts;
  if (v < a || v > d) return 0;
  if (v >= b && v <= c) return 1;
  if (v < b) return (v - a) / (b - a);
  return (d - v) / (d - c);
}

function parseSets(text: string, what: string): { sets?: FuzzySet[]; error?: string } {
  const items = text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: `Type the ${what} sets as name a/b/c (triangle) or name a/b/c/d (trapezoid), separated by commas.` };
  if (items.length > FUZZY_LIMITS.maxSets) return { error: `Use at most ${FUZZY_LIMITS.maxSets} ${what} sets.` };
  const sets: FuzzySet[] = [];
  for (const item of items) {
    const m = /^([A-Za-z][\w-]*)\s+(\S+)$/.exec(item);
    if (!m) return { error: `"${item}" is not name a/b/c, such as warm 10/25/40.` };
    const name = m[1]!;
    const nums = m[2]!.split('/').map((t) => (/^[-−]?\d+(\.\d+)?$/.test(t) ? Number(t.replace('−', '-')) : NaN));
    if ((nums.length !== 3 && nums.length !== 4) || nums.some((v) => !Number.isFinite(v))) return { error: `"${item}" needs three or four numbers split by /, such as ${name} 10/25/40.` };
    if (nums.some((v) => Math.abs(v) > FUZZY_LIMITS.maxAbs)) return { error: 'Keep the numbers between −1000000 and 1000000.' };
    const pts = (nums.length === 3 ? [nums[0], nums[1], nums[1], nums[2]] : nums) as [number, number, number, number];
    if (!(pts[0] <= pts[1] && pts[1] <= pts[2] && pts[2] <= pts[3])) return { error: `The corners of ${name} must not go backwards (a ≤ b ≤ c${nums.length === 4 ? ' ≤ d' : ''}).` };
    if (pts[0] === pts[3]) return { error: `${name} has zero width; make its first and last corners different.` };
    if (sets.some((s) => s.name.toLowerCase() === name.toLowerCase())) return { error: `The ${what} set name ${name} is used twice.` };
    sets.push({ name, pts });
  }
  const lo = Math.min(...sets.map((s) => s.pts[0]));
  const hi = Math.max(...sets.map((s) => s.pts[3]));
  for (const s of sets) {
    if (s.pts[0] === s.pts[1] && s.pts[0] !== lo) return { error: `${s.name} starts with a vertical side (a = b) inside the ${what} range; only a set at the left end (${fmtFuzzy(lo)}) may do that.` };
    if (s.pts[2] === s.pts[3] && s.pts[3] !== hi) return { error: `${s.name} ends with a vertical side inside the ${what} range; only a set at the right end (${fmtFuzzy(hi)}) may do that.` };
  }
  return { sets };
}

export function parseFuzzy(xText: string, inputsText: string, outputsText: string, rulesText: string): { values?: FuzzyInput; error?: string } {
  const xs = xText.trim().replace('−', '-');
  if (!/^-?\d+(\.\d+)?$/.test(xs)) return { error: 'The crisp input x is a number, such as 27.' };
  const x = Number(xs);
  const ins = parseSets(inputsText, 'input');
  if (ins.error) return { error: ins.error };
  const outs = parseSets(outputsText, 'output');
  if (outs.error) return { error: outs.error };
  const inputs = ins.sets!;
  const outputs = outs.sets!;
  const lo = Math.min(...inputs.map((s) => s.pts[0]));
  const hi = Math.max(...inputs.map((s) => s.pts[3]));
  if (x < lo || x > hi) return { error: `x must lie in the input range ${fmtFuzzy(lo)} to ${fmtFuzzy(hi)}.` };
  const items = rulesText.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return { error: 'Type each rule as input>output, such as cold>slow, warm>medium.' };
  if (items.length > FUZZY_LIMITS.maxRules) return { error: `Use at most ${FUZZY_LIMITS.maxRules} rules.` };
  const rules: FuzzyRule[] = [];
  for (const item of items) {
    const m = /^([A-Za-z][\w-]*)\s*(?:>|->|→)\s*([A-Za-z][\w-]*)$/.exec(item);
    if (!m) return { error: `"${item}" is not a rule; write input>output, such as cold>slow.` };
    const from = inputs.find((s) => s.name.toLowerCase() === m[1]!.toLowerCase());
    if (!from) return { error: `The rule ${item} uses ${m[1]}, which is not an input set.` };
    const to = outputs.find((s) => s.name.toLowerCase() === m[2]!.toLowerCase());
    if (!to) return { error: `The rule ${item} uses ${m[2]}, which is not an output set.` };
    if (rules.some((r) => r.from === from.name && r.to === to.name)) return { error: `The rule ${from.name}>${to.name} is written twice.` };
    rules.push({ from: from.name, to: to.name });
  }
  return { values: { x, inputs, outputs, rules } };
}

export function solveFuzzy(input: FuzzyInput): FuzzyResult {
  const f = fmtFuzzy;
  const { x, inputs, outputs, rules } = input;
  const mu = inputs.map((s) => ({ name: s.name, mu: fuzzyMu(s, x) }));
  const muOf = new Map(mu.map((m) => [m.name, m.mu]));
  const fired = rules.map((r) => ({ ...r, strength: muOf.get(r.from)! }));
  const clip = outputs.map((s) => ({ name: s.name, h: Math.max(0, ...fired.filter((r) => r.to === s.name).map((r) => r.strength)) }));
  const lo = Math.min(...outputs.map((s) => s.pts[0]));
  const hi = Math.max(...outputs.map((s) => s.pts[3]));
  const active = outputs.map((s, i) => ({ s, h: clip[i]!.h })).filter((o) => o.h > 0);
  const agg = (v: number) => Math.max(0, ...active.map((o) => Math.min(o.h, fuzzyMu(o.s, v))));

  // Every kink of every clipped set; between two kinks each set is a straight line.
  const kinks = new Set<number>([lo, hi]);
  for (const { s, h } of active) {
    const [a, b, c, d] = s.pts;
    for (const v of [a, b, c, d, a + h * (b - a), d - h * (d - c)]) kinks.add(v);
  }
  const ks = [...kinks].filter((v) => v >= lo && v <= hi).sort((p, q) => p - q);
  const pts = new Set<number>(ks);
  const clipped = (o: (typeof active)[number], v: number) => Math.min(o.h, fuzzyMu(o.s, v));
  for (let k = 0; k + 1 < ks.length; k++) {
    const p = ks[k]!;
    const q = ks[k + 1]!;
    // Lines can cross inside the gap; the max switches there.
    for (let i = 0; i < active.length; i++)
      for (let j = i + 1; j < active.length; j++) {
        const dp = clipped(active[i]!, p) - clipped(active[j]!, p);
        const dq = clipped(active[i]!, q) - clipped(active[j]!, q);
        if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) pts.add(p + ((q - p) * dp) / (dp - dq));
      }
  }
  const xsSorted = [...pts].sort((p, q) => p - q);
  const shape: [number, number][] = xsSorted.map((v) => [v, agg(v)]);
  // Vertical edges (a shoulder at the range edge) show as the same x twice.
  let area = 0;
  let moment = 0;
  for (let k = 0; k + 1 < shape.length; k++) {
    const [x1, y1] = shape[k]!;
    const [x2, y2] = shape[k + 1]!;
    const w = x2 - x1;
    area += (w * (y1 + y2)) / 2;
    moment += (w * (x1 * (2 * y1 + y2) + x2 * (y1 + 2 * y2))) / 6;
  }
  const height = Math.max(0, ...active.map((o) => o.h));
  let centroid: number | null = null;
  let mom: number | null = null;
  if (height > 0 && area > 0) {
    centroid = moment / area;
    const tops = active.filter((o) => o.h === height).map((o) => [o.s.pts[0] + height * (o.s.pts[1] - o.s.pts[0]), o.s.pts[3] - height * (o.s.pts[3] - o.s.pts[2])] as [number, number]);
    // Merge overlapping plateaus, then average over their total length (or the points, if all have zero length).
    tops.sort((p, q) => p[0] - q[0]);
    const merged: [number, number][] = [];
    for (const t of tops) {
      const last = merged[merged.length - 1];
      if (last && t[0] <= last[1]) last[1] = Math.max(last[1], t[1]);
      else merged.push([...t]);
    }
    const len = merged.reduce((s, [p, q]) => s + (q - p), 0);
    mom = len > 0 ? merged.reduce((s, [p, q]) => s + ((q - p) * (p + q)) / 2, 0) / len : merged.reduce((s, [p]) => s + p, 0) / merged.length;
  }
  const on = mu.filter((m) => m.mu > 0);
  const onOut = clip.filter((c) => c.h > 0);
  const answer =
    centroid === null
      ? `At x = ${f(x)} no rule fires (${on.length ? `${on.map((m) => `${m.name} ${f(m.mu)}`).join(', ')} has no rule` : 'x is in no input set'}), so there is no output: the rule base has a gap here.`
      : `At x = ${f(x)} the input is ${on.map((m) => `${m.name} ${f(m.mu)}`).join(' and ')}. The rules clip ${onOut.map((c) => `${c.name} at ${f(c.h)}`).join(' and ')}. Centroid output = ${f(centroid)}; mean of maximum = ${f(mom!)}.`;
  return { input, mu, fired, clip, shape, lo, hi, area, height, centroid, mom, answer };
}
