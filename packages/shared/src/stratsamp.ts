/**
 * Stratified sampling: sharing a sample between groups by size or by size × spread (Neyman), and the
 * standard error of the mean against a plain random sample. Deterministic, no AI.
 */

export interface Stratum {
  name: string;
  size: number;
  mean: number;
  sd: number;
}

export interface StratInput {
  strata: Stratum[];
  n: number;
}

export interface StratResult {
  input: StratInput;
  total: number;
  mean: number;
  proportional: number[];
  neyman: number[];
  /** Standard errors of the estimated mean. */
  seProportional: number;
  seNeyman: number;
  seSimple: number;
  /** Size of a plain random sample as good as the Neyman one. */
  equal: number;
  answer: string;
}

export const STRAT_EXAMPLES: { label: string; rows: string; n: string }[] = [
  { label: 'Hostel spending', rows: 'Day scholar, 600, 40, 10\nHostel, 300, 70, 20\nPG, 100, 90, 40', n: '100' },
  { label: 'Same spread', rows: 'Year 1, 500, 55, 12\nYear 2, 300, 65, 12\nYear 3, 200, 75, 12', n: '50' },
  { label: 'Groups alike', rows: 'East, 400, 50, 15\nWest, 400, 50, 15', n: '40' },
];

export function fmtStrat(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseStrat(text: string, nText: string): { values?: StratInput; error?: string } {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > 6) return { error: 'Write 2 to 6 groups, one on each line.' };
  const num = (s: string) => (/^[-−]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s.replace('−', '-')) : NaN);
  const strata: Stratum[] = [];
  for (const [i, line] of lines.entries()) {
    const p = line.split(',').map((s) => s.trim());
    if (p.length !== 4 || !p[0]) return { error: `Line ${i + 1}: write name, size, mean, spread, such as Hostel, 300, 70, 20.` };
    const [size, mean, sd] = [num(p[1]!), num(p[2]!), num(p[3]!)];
    if (p[0].length > 14) return { error: `Line ${i + 1}: a name has at most 14 characters.` };
    if (strata.some((s) => s.name === p[0])) return { error: `The name ${p[0]} is used twice.` };
    if (!(Number.isInteger(size) && size >= 2 && size <= 1e6)) return { error: `Line ${i + 1}: the size is a whole number from 2 to 1000000.` };
    if (!(Math.abs(mean) <= 1e6)) return { error: `Line ${i + 1}: the mean is a number up to 1000000.` };
    if (!(sd >= 0 && sd <= 1e6)) return { error: `Line ${i + 1}: the spread is a number from 0 to 1000000.` };
    strata.push({ name: p[0], size, mean, sd });
  }
  if (strata.every((s) => s.sd === 0)) return { error: 'At least one group needs a spread above 0.' };
  const total = strata.reduce((a, s) => a + s.size, 0);
  const n = num(nText.trim());
  const top = Math.min(2000, total - 1);
  if (!(Number.isInteger(n) && n >= strata.length && n <= top)) return { error: `The sample is a whole number from ${strata.length} (one for each group) to ${top}.` };
  return { values: { strata, n } };
}

/** Whole shares by size: at least 1 each, never more than the group, largest remainders first. */
export function stratProportional({ strata, n }: StratInput): number[] {
  const total = strata.reduce((a, s) => a + s.size, 0);
  const ideal = strata.map((s) => (n * s.size) / total);
  const out = ideal.map((v) => Math.max(1, Math.floor(v)));
  const sum = () => out.reduce((a, b) => a + b, 0);
  const move = (sign: 1 | -1) => {
    let best = -1;
    strata.forEach((s, i) => {
      if (sign === 1 ? out[i]! >= s.size : out[i]! <= 1) return;
      if (best < 0 || sign * (ideal[i]! - out[i]!) > sign * (ideal[best]! - out[best]!) + 1e-9) best = i;
    });
    out[best]! += sign;
  };
  while (sum() < n) move(1);
  while (sum() > n) move(-1);
  return out;
}

/** The best whole shares: give each next person to the group where it lowers the variance most. */
export function stratNeyman({ strata, n }: StratInput): number[] {
  const out = strata.map(() => 1);
  for (let left = n - strata.length; left > 0; left--) {
    let best = -1;
    let gain = -1;
    strata.forEach((s, i) => {
      if (out[i]! >= s.size) return;
      const g = (s.size * s.sd) ** 2 / (out[i]! * (out[i]! + 1));
      if (g > gain * (1 + 1e-12)) [best, gain] = [i, g];
    });
    out[best]!++;
  }
  return out;
}

export function stratSe(strata: Stratum[], share: number[]): number {
  const total = strata.reduce((a, s) => a + s.size, 0);
  return Math.sqrt(strata.reduce((a, s, i) => a + ((s.size / total) ** 2 * (1 - share[i]! / s.size) * s.sd ** 2) / share[i]!, 0));
}

export function solveStrat(input: StratInput): StratResult {
  const { strata, n } = input;
  const total = strata.reduce((a, s) => a + s.size, 0);
  const mean = strata.reduce((a, s) => a + s.size * s.mean, 0) / total;
  // Variance of everybody (divisor N − 1), from the variances inside and between the groups.
  const s2 = strata.reduce((a, s) => a + (s.size - 1) * s.sd ** 2 + s.size * (s.mean - mean) ** 2, 0) / (total - 1);
  const proportional = stratProportional(input);
  const neyman = stratNeyman(input);
  const [seP, seN] = [stratSe(strata, proportional), stratSe(strata, neyman)];
  const seSimple = Math.sqrt((1 - n / total) * (s2 / n));
  const equal = Math.min(total, Math.ceil(s2 / (seN ** 2 + s2 / total) - 1e-9));
  const f = fmtStrat;
  const names = strata.map((s, i) => `${neyman[i]} from ${s.name}`);
  const same = proportional.every((v, i) => v === neyman[i]);
  return {
    input,
    total,
    mean,
    proportional,
    neyman,
    seProportional: seP,
    seNeyman: seN,
    seSimple,
    equal,
    answer: `Take ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}. ${same ? 'Shares by size are the same here. ' : ''}The standard error is ${f(seN)}, against ${same ? '' : `${f(seP)} with shares by size and `}${f(seSimple)} for a plain random sample.`,
  };
}
