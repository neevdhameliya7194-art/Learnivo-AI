/**
 * Shewhart X̄ and R control charts from subgroups of measurements (statistical quality control):
 * centre lines X̿ and R̄, limits X̿ ± A2·R̄ and D3·R̄ … D4·R̄ from the standard table for n = 2 to 10,
 * points beyond the limits, a run of 7 or more means on one side of the centre line, σ ≈ R̄/d2,
 * and optional process capability Cp and Cpk. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const SPC_LIMITS = { minN: 2, maxN: 10, minGroups: 2, maxGroups: 30, run: 7 } as const;

/** A2, D3, D4 and d2 for subgroup sizes 2 to 10 (standard SQC table). */
export const SPC_CONSTANTS: Record<number, { a2: number; d3: number; d4: number; d2: number }> = {
  2: { a2: 1.88, d3: 0, d4: 3.267, d2: 1.128 },
  3: { a2: 1.023, d3: 0, d4: 2.574, d2: 1.693 },
  4: { a2: 0.729, d3: 0, d4: 2.282, d2: 2.059 },
  5: { a2: 0.577, d3: 0, d4: 2.114, d2: 2.326 },
  6: { a2: 0.483, d3: 0, d4: 2.004, d2: 2.534 },
  7: { a2: 0.419, d3: 0.076, d4: 1.924, d2: 2.704 },
  8: { a2: 0.373, d3: 0.136, d4: 1.864, d2: 2.847 },
  9: { a2: 0.337, d3: 0.184, d4: 1.816, d2: 2.97 },
  10: { a2: 0.308, d3: 0.223, d4: 1.777, d2: 3.078 },
};

export interface SpcInput {
  groups: number[][];
  spec?: { lsl: number; usl: number };
}

export interface SpcGroup {
  index: number;
  mean: number;
  range: number;
  /** Mean outside the X̄ limits. */
  meanOut: 'above' | 'below' | null;
  rangeOut: 'above' | 'below' | null;
  /** Part of a run of 7 or more means on one side of the centre line. */
  inRun: boolean;
}

export interface SpcResult {
  input: SpcInput;
  n: number;
  groups: SpcGroup[];
  xbarbar: number;
  rbar: number;
  xUcl: number;
  xLcl: number;
  rUcl: number;
  rLcl: number;
  sigma: number;
  cp: number | null;
  cpk: number | null;
  inControl: boolean;
  steps: string[];
  answer: string;
}

const NUM = /^[−-]?(\d+\.?\d*|\.\d+)$/;
const num = (s: string) => Number(s.replace('−', '-'));

/** "subgroups 2, 5 and 7" */
export function spcList(xs: number[]): string {
  const s = xs.map(String);
  const body = s.length === 1 ? s[0]! : `${s.slice(0, -1).join(', ')} and ${s.at(-1)}`;
  return `subgroup${xs.length === 1 ? '' : 's'} ${body}`;
}

export function parseControlChart(dataText: string, lslText: string, uslText: string): { values?: SpcInput; error?: string } {
  const lines = dataText
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one subgroup per line (or separate subgroups with ;), such as 10.2 9.9 10.1.' };
  if (lines.length < SPC_LIMITS.minGroups || lines.length > SPC_LIMITS.maxGroups) return { error: `Use ${SPC_LIMITS.minGroups} to ${SPC_LIMITS.maxGroups} subgroups (you have ${lines.length}).` };
  const groups: number[][] = [];
  for (const [i, line] of lines.entries()) {
    const parts = line.split(/[\s,]+/).filter(Boolean);
    const bad = parts.find((p) => !NUM.test(p));
    if (bad !== undefined) return { error: `Subgroup ${i + 1}: "${bad}" is not a number.` };
    groups.push(parts.map(num));
  }
  const n = groups[0]!.length;
  if (n < SPC_LIMITS.minN || n > SPC_LIMITS.maxN) return { error: `Each subgroup needs ${SPC_LIMITS.minN} to ${SPC_LIMITS.maxN} measurements (subgroup 1 has ${n}).` };
  const odd = groups.findIndex((g) => g.length !== n);
  if (odd >= 0) return { error: `Every subgroup must have the same size: subgroup 1 has ${n}, subgroup ${odd + 1} has ${groups[odd]!.length}.` };
  if (groups.every((g) => Math.max(...g) === Math.min(...g))) return { error: 'Every subgroup has a range of 0, so there is no variation to set limits from.' };
  const l = lslText.trim();
  const u = uslText.trim();
  if (!l && !u) return { values: { groups } };
  if (!l || !u) return { error: 'Give both specification limits for Cp and Cpk, or leave both empty.' };
  if (!NUM.test(l) || !NUM.test(u)) return { error: 'The specification limits must be numbers.' };
  const lsl = num(l);
  const usl = num(u);
  if (usl <= lsl) return { error: 'The upper specification limit must be above the lower one.' };
  return { values: { groups, spec: { lsl, usl } } };
}

export function solveControlChart(input: SpcInput): SpcResult {
  const { groups: data, spec } = input;
  const n = data[0]!.length;
  const k = SPC_CONSTANTS[n]!;
  const means = data.map((g) => g.reduce((a, b) => a + b, 0) / n);
  const ranges = data.map((g) => Math.max(...g) - Math.min(...g));
  const xbarbar = means.reduce((a, b) => a + b, 0) / means.length;
  const rbar = ranges.reduce((a, b) => a + b, 0) / ranges.length;
  const xUcl = xbarbar + k.a2 * rbar;
  const xLcl = xbarbar - k.a2 * rbar;
  const rUcl = k.d4 * rbar;
  const rLcl = k.d3 * rbar;
  const eps = 1e-9;
  const side = means.map((m) => (m > xbarbar + eps ? 1 : m < xbarbar - eps ? -1 : 0));
  const inRun = means.map(() => false);
  for (let i = 0; i < side.length; ) {
    let j = i;
    while (j + 1 < side.length && side[i] !== 0 && side[j + 1] === side[i]) j++;
    if (side[i] !== 0 && j - i + 1 >= SPC_LIMITS.run) for (let t = i; t <= j; t++) inRun[t] = true;
    i = j + 1;
  }
  const groups: SpcGroup[] = means.map((mean, i) => ({
    index: i + 1,
    mean,
    range: ranges[i]!,
    meanOut: mean > xUcl + eps ? 'above' : mean < xLcl - eps ? 'below' : null,
    rangeOut: ranges[i]! > rUcl + eps ? 'above' : ranges[i]! < rLcl - eps ? 'below' : null,
    inRun: inRun[i]!,
  }));
  const sigma = rbar / k.d2;
  let cp: number | null = null;
  let cpk: number | null = null;
  if (spec && sigma > 0) {
    cp = (spec.usl - spec.lsl) / (6 * sigma);
    cpk = Math.min(spec.usl - xbarbar, xbarbar - spec.lsl) / (3 * sigma);
  }
  const meanBad = groups.filter((g) => g.meanOut).map((g) => g.index);
  const rangeBad = groups.filter((g) => g.rangeOut).map((g) => g.index);
  const runBad = groups.filter((g) => g.inRun).map((g) => g.index);
  const parts: string[] = [];
  if (meanBad.length) parts.push(`${spcList(meanBad)} outside the X̄ limits`);
  if (rangeBad.length) parts.push(`${spcList(rangeBad)} outside the R limits`);
  if (runBad.length) parts.push(`a run of ${runBad.length} means on one side of the centre line`);
  const inControl = parts.length === 0;
  const answer = inControl
    ? `In control: every mean is within ${sig4(xLcl)} to ${sig4(xUcl)} and every range within ${sig4(rLcl)} to ${sig4(rUcl)}.`
    : `Out of control: ${parts.join('; ')}.`;
  const steps = [
    `Subgroup size n = ${n}, so A2 = ${k.a2}, D3 = ${k.d3}, D4 = ${k.d4} and d2 = ${k.d2}.`,
    `X̿ = mean of the ${data.length} subgroup means = ${sig4(xbarbar)}; R̄ = mean of the ranges = ${sig4(rbar)}.`,
    `X̄ chart: UCL = X̿ + A2·R̄ = ${sig4(xbarbar)} + ${k.a2} × ${sig4(rbar)} = ${sig4(xUcl)}; LCL = ${sig4(xLcl)}.`,
    `R chart: UCL = D4·R̄ = ${sig4(rUcl)}; LCL = D3·R̄ = ${sig4(rLcl)}.`,
    `Process σ ≈ R̄ / d2 = ${sig4(rbar)} / ${k.d2} = ${sig4(sigma)}.`,
  ];
  if (spec) {
    steps.push(
      cp === null
        ? 'Every range is 0, so σ is 0 and Cp cannot be computed.'
        : `Cp = (USL − LSL) / 6σ = ${sig4(spec.usl - spec.lsl)} / ${sig4(6 * sigma)} = ${sig4(cp)}; Cpk = min(USL − X̿, X̿ − LSL) / 3σ = ${sig4(cpk!)}.`,
    );
  }
  return { input, n, groups, xbarbar, rbar, xUcl, xLcl, rUcl, rLcl, sigma, cp, cpk, inControl, steps, answer };
}
