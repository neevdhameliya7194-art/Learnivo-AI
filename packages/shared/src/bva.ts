/**
 * Boundary value analysis and equivalence partitioning for 1 to 3 whole-number inputs, each
 * with a valid range lo..hi. Four textbook variants:
 *  - normal: min, min+1, nominal, max−1, max for one input at a time (single-fault) → 4n + 1
 *  - robust: adds min−1 and max+1 (invalid) → 6n + 1
 *  - worst: every combination of the five values → 5^n
 *  - robustworst: every combination of the seven values → 7^n
 * Nominal is the middle of the range, rounded down. Deterministic, no AI.
 */

export type BvaMode = 'normal' | 'robust' | 'worst' | 'robustworst';

export interface BvaVar {
  name: string;
  lo: number;
  hi: number;
}

export interface BvaInput {
  vars: BvaVar[];
  mode: BvaMode;
}

export interface BvaCase {
  values: number[];
  /** Which input sits at a boundary, e.g. "age = min−1"; "all nominal" for the centre case. */
  label: string;
  valid: boolean;
}

export interface BvaResult {
  input: BvaInput;
  /** The test values used for each input, in increasing order. */
  points: { name: string; nominal: number; values: number[] }[];
  /** Equivalence classes of each input. */
  classes: { name: string; parts: { text: string; valid: boolean; example: number }[] }[];
  cases: BvaCase[];
  count: number;
  formula: string;
  invalidCount: number;
  lines: string[];
  answer: string;
}

export const BVA_MODES: { id: BvaMode; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'robust', label: 'Robust' },
  { id: 'worst', label: 'Worst case' },
  { id: 'robustworst', label: 'Robust worst case' },
];

/** Whole numbers with a real minus sign. */
export const showBva = (x: number) => String(x).replace('-', '−');

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,11}$/;

export function parseBva(text: string, mode: string): { values?: BvaInput; error?: string } {
  if (!BVA_MODES.some((m) => m.id === mode)) return { error: 'Choose normal, robust, worst case or robust worst case.' };
  const items = text
    .split(/[\n;,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length === 0) return { error: 'Type each input as a name and its lowest and highest value, such as age 18 60.' };
  if (items.length > 3) return { error: 'Use 1 to 3 inputs.' };
  const vars: BvaVar[] = [];
  for (const item of items) {
    const parts = item.replace(/\.\./g, ' ').replace(/[−–]/g, '-').split(/\s+/);
    const [name, a, b] = parts;
    if (parts.length !== 3 || !name || !NAME.test(name) || !/^-?\d+$/.test(a ?? '') || !/^-?\d+$/.test(b ?? '')) {
      return { error: `"${item}" should be a name then two whole numbers, such as age 18 60.` };
    }
    const lo = Number(a);
    const hi = Number(b);
    if (Math.abs(lo) > 1e6 || Math.abs(hi) > 1e6) return { error: 'Keep the values between −1000000 and 1000000.' };
    if (vars.some((v) => v.name.toLowerCase() === name.toLowerCase())) return { error: `The name "${name}" is used twice.` };
    if (hi < lo + 4) return { error: `Leave a gap of at least 4 between the lowest and highest ${name}, so the five test values differ.` };
    vars.push({ name, lo, hi });
  }
  return { values: { vars, mode: mode as BvaMode } };
}

const nominalOf = (v: BvaVar) => Math.floor((v.lo + v.hi) / 2);

function valuesOf(v: BvaVar, robust: boolean): number[] {
  const n = nominalOf(v);
  const base = [v.lo, v.lo + 1, n, v.hi - 1, v.hi];
  return robust ? [v.lo - 1, ...base, v.hi + 1] : base;
}

function tagOf(v: BvaVar, x: number): string {
  if (x === v.lo - 1) return 'min−1';
  if (x === v.lo) return 'min';
  if (x === v.lo + 1) return 'min+1';
  if (x === v.hi - 1) return 'max−1';
  if (x === v.hi) return 'max';
  if (x === v.hi + 1) return 'max+1';
  return 'nominal';
}

export function solveBva(input: BvaInput): BvaResult {
  const { vars, mode } = input;
  const n = vars.length;
  const robust = mode === 'robust' || mode === 'robustworst';
  const worst = mode === 'worst' || mode === 'robustworst';
  const lists = vars.map((v) => valuesOf(v, robust));
  const nominal = vars.map(nominalOf);
  const isValid = (vals: number[]) => vals.every((x, i) => x >= vars[i]!.lo && x <= vars[i]!.hi);
  const cases: BvaCase[] = [];
  if (worst) {
    // Every combination, the first input changing slowest.
    const walk = (i: number, acc: number[]) => {
      if (i === n) {
        const label = acc.map((x, k) => `${vars[k]!.name} ${tagOf(vars[k]!, x)}`).join(', ');
        cases.push({ values: [...acc], label, valid: isValid(acc) });
        return;
      }
      for (const x of lists[i]!) walk(i + 1, [...acc, x]);
    };
    walk(0, []);
  } else {
    cases.push({ values: [...nominal], label: 'all nominal', valid: true });
    vars.forEach((v, i) => {
      for (const x of lists[i]!) {
        if (x === nominal[i]) continue;
        const vals = [...nominal];
        vals[i] = x;
        cases.push({ values: vals, label: `${v.name} = ${tagOf(v, x)}`, valid: isValid(vals) });
      }
    });
  }
  const formula = mode === 'normal' ? `4n + 1 = 4 × ${n} + 1` : mode === 'robust' ? `6n + 1 = 6 × ${n} + 1` : mode === 'worst' ? `5^n = 5^${n}` : `7^n = 7^${n}`;
  const count = cases.length;
  const invalidCount = cases.filter((c) => !c.valid).length;
  const points = vars.map((v, i) => ({ name: v.name, nominal: nominal[i]!, values: lists[i]! }));
  const classes = vars.map((v) => ({
    name: v.name,
    parts: [
      { text: `${v.name} < ${showBva(v.lo)}`, valid: false, example: v.lo - 1 },
      { text: `${showBva(v.lo)} ≤ ${v.name} ≤ ${showBva(v.hi)}`, valid: true, example: nominalOf(v) },
      { text: `${v.name} > ${showBva(v.hi)}`, valid: false, example: v.hi + 1 },
    ],
  }));
  const modeName = BVA_MODES.find((m) => m.id === mode)!.label.toLowerCase();
  const lines = [
    ...vars.map((v, i) => `${v.name}: valid ${showBva(v.lo)} to ${showBva(v.hi)}, nominal ⌊(${showBva(v.lo)} + ${showBva(v.hi)}) ÷ 2⌋ = ${showBva(nominal[i]!)}; test values ${lists[i]!.map(showBva).join(', ')}`),
    worst
      ? `Worst case takes every combination of the ${robust ? 'seven' : 'five'} values of each input: ${formula} = ${count} test cases`
      : `Single-fault assumption: one input at a time takes each boundary value while the others stay nominal, plus one all-nominal case: ${formula} = ${count}`,
    robust ? `${invalidCount} of the ${count} cases use a value just outside a range, so the program should reject them` : 'Every case uses valid values; robust testing would add values just outside each range',
    `Equivalence partitioning gives 3 classes per input (below, inside, above the range): ${vars.length} valid and ${vars.length * 2} invalid classes`,
  ];
  const answer = `${modeName.charAt(0).toUpperCase()}${modeName.slice(1)} boundary value analysis of ${n} input${n === 1 ? '' : 's'} gives ${count} test cases (${formula})${robust ? `, ${invalidCount} of them invalid` : ''}.`;
  return { input, points, classes, cases, count, formula, invalidCount, lines, answer };
}
