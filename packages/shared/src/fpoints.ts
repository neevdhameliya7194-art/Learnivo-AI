/**
 * Function point analysis (Albrecht): the five function types weighted by complexity give the
 * unadjusted count, and fourteen general system characteristics rated 0 to 5 give the value
 * adjustment factor. Deterministic, no AI.
 */

export type FpTypeId = 'ei' | 'eo' | 'eq' | 'ilf' | 'eif';

export const FP_TYPES: { id: FpTypeId; name: string; short: string; weights: readonly [number, number, number]; about: string }[] = [
  { id: 'ei', name: 'External inputs', short: 'EI', weights: [3, 4, 6], about: 'data or control entering the system, such as a form or a transaction' },
  { id: 'eo', name: 'External outputs', short: 'EO', weights: [4, 5, 7], about: 'derived data leaving the system, such as a report or an error message' },
  { id: 'eq', name: 'External inquiries', short: 'EQ', weights: [3, 4, 6], about: 'a request that fetches stored data without changing or deriving anything' },
  { id: 'ilf', name: 'Internal logical files', short: 'ILF', weights: [7, 10, 15], about: 'a group of data the system itself maintains' },
  { id: 'eif', name: 'External interface files', short: 'EIF', weights: [5, 7, 10], about: 'a group of data used by the system but maintained by another one' },
];

export type FpCounts = Record<FpTypeId, [number, number, number]>;

export interface FpRow {
  id: FpTypeId;
  name: string;
  short: string;
  counts: [number, number, number];
  subtotal: number;
  working: string;
}

export interface FpResult {
  counts: FpCounts;
  factorSum: number;
  rows: FpRow[];
  ufp: number;
  vaf: number;
  fp: number;
  answer: string;
  lines: { id: 'ufp' | 'vaf' | 'fp' | 'range'; text: string }[];
}

/** Two decimal places at most, without trailing zeros. */
export const showFp = (x: number): string => String(Math.round(x * 100) / 100);

/**
 * One whole number (all of average complexity) or three (simple, average, complex),
 * separated by spaces or commas.
 */
export function parseFpCount(text: string, name: string): { values?: [number, number, number]; error?: string } {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0) return { error: `${name}: type a count, or three counts for simple, average and complex.` };
  if (parts.length !== 1 && parts.length !== 3) return { error: `${name}: type one count (all average) or three (simple, average, complex), not ${parts.length}.` };
  const nums: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { error: `${name}: "${p}" is not a whole number.` };
    const v = Number(p);
    if (v > 10000) return { error: `${name}: use 10,000 or fewer of each.` };
    nums.push(v);
  }
  return { values: nums.length === 1 ? [0, nums[0]!, 0] : [nums[0]!, nums[1]!, nums[2]!] };
}

/** Either the total of the fourteen ratings (0 to 70) or the fourteen ratings themselves (each 0 to 5). */
export function parseFactors(text: string): { sum?: number; ratings?: number[]; error?: string } {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0) return { error: 'Type the total of the 14 ratings (0 to 70), or the 14 ratings themselves.' };
  for (const p of parts) if (!/^\d+$/.test(p)) return { error: `Ratings: "${p}" is not a whole number.` };
  const nums = parts.map(Number);
  if (nums.length === 1) {
    if (nums[0]! > 70) return { error: 'Fourteen ratings of at most 5 cannot add up to more than 70.' };
    return { sum: nums[0]! };
  }
  if (nums.length !== 14) return { error: `There are 14 characteristics to rate, but ${nums.length} ratings were typed. Type all 14, or just their total.` };
  const bad = nums.find((v) => v > 5);
  if (bad !== undefined) return { error: `Each rating is from 0 (no influence) to 5 (essential), so ${bad} is too high.` };
  return { sum: nums.reduce((a, b) => a + b, 0), ratings: nums };
}

export function solveFp(counts: FpCounts, factorSum: number): FpResult {
  const rows: FpRow[] = FP_TYPES.map((t) => {
    const c = counts[t.id];
    const parts = c.map((n, i) => ({ n, w: t.weights[i]! })).filter((p) => p.n > 0);
    const subtotal = c.reduce((a, n, i) => a + n * t.weights[i]!, 0);
    return {
      id: t.id,
      name: t.name,
      short: t.short,
      counts: c,
      subtotal,
      working: parts.length === 0 ? '0' : `${parts.map((p) => `${p.n} × ${p.w}`).join(' + ')} = ${subtotal}`,
    };
  });
  const ufp = rows.reduce((a, r) => a + r.subtotal, 0);
  const vaf = Math.round((0.65 + 0.01 * factorSum) * 100) / 100;
  const fp = Math.round(ufp * vaf * 100) / 100;
  const lines: FpResult['lines'] = [
    { id: 'ufp', text: `Unadjusted function points: UFP = ${rows.map((r) => r.subtotal).join(' + ')} = ${ufp}` },
    { id: 'vaf', text: `Value adjustment factor: VAF = 0.65 + 0.01 × ΣFi = 0.65 + 0.01 × ${factorSum} = ${showFp(vaf)}` },
    { id: 'fp', text: `Function points: FP = UFP × VAF = ${ufp} × ${showFp(vaf)} = ${showFp(fp)}` },
    {
      id: 'range',
      text: `The ratings can only move the count between 0.65 × UFP = ${showFp(ufp * 0.65)} (all 0) and 1.35 × UFP = ${showFp(ufp * 1.35)} (all 5).`,
    },
  ];
  return { counts, factorSum, rows, ufp, vaf, fp, answer: `FP = ${showFp(fp)} (UFP ${ufp}, VAF ${showFp(vaf)})`, lines };
}

export const FP_FACTORS = [
  'Data communications',
  'Distributed data processing',
  'Performance',
  'Heavily used configuration',
  'Transaction rate',
  'Online data entry',
  'End-user efficiency',
  'Online update',
  'Complex processing',
  'Reusability',
  'Installation ease',
  'Operational ease',
  'Multiple sites',
  'Facilitate change',
] as const;
