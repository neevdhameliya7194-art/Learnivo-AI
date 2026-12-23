/**
 * Gaussian mixture fitted by expectation–maximisation (EM) on one-dimensional data: two or three
 * bell curves, soft shares of every point, and the log-likelihood round by round. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface MixtureInput {
  data: number[];
  /** Starting centres, one for each group. */
  means: number[];
  /** Starting spread (standard deviation) of every group. */
  spread: number;
  rounds: number;
}

export interface MixtureGroup {
  weight: number;
  mean: number;
  sd: number;
}

export interface MixtureFrame {
  round: number;
  groups: MixtureGroup[];
  /** shares[i][k]: how much of point i belongs to group k. */
  shares: number[][];
  logLik: number;
  note: string;
}

export interface MixtureResult {
  input: MixtureInput;
  frames: MixtureFrame[];
  /** The rounds ended early because nothing changed any more. */
  settled: boolean;
  /** The narrowest spread allowed. */
  floor: number;
  floored: boolean;
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const pc = (v: number) => (v > 0 && v < 1e-4 ? 'under 0.01%' : v < 1 && v > 0.9999 ? 'over 99.99%' : `${Number((v * 100).toPrecision(3))}%`);
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** The logarithm of a weighted bell curve; logarithms keep far-away points from becoming 0. */
const logPart = (x: number, g: MixtureGroup) => Math.log(g.weight) - Math.log(g.sd) - 0.5 * Math.log(2 * Math.PI) - 0.5 * ((x - g.mean) / g.sd) ** 2;

export const mixtureDensity = (x: number, g: MixtureGroup) => Math.exp(logPart(x, g));

/** E-step: the share of every point in every group, and the log-likelihood of the data. */
export function mixtureShares(data: number[], groups: MixtureGroup[]): { shares: number[][]; logLik: number } {
  let logLik = 0;
  const shares = data.map((x) => {
    const parts = groups.map((g) => logPart(x, g));
    const top = Math.max(...parts);
    const sum = parts.reduce((a, p) => a + Math.exp(p - top), 0);
    logLik += top + Math.log(sum);
    return parts.map((p) => Math.exp(p - top) / sum);
  });
  return { shares, logLik };
}

/** M-step: every group takes the weighted average of the points, with the shares as weights. */
export function mixtureUpdate(data: number[], shares: number[][], floor: number): MixtureGroup[] {
  return shares[0]!.map((_, k) => {
    const total = Math.max(1e-300, shares.reduce((a, s) => a + s[k]!, 0));
    const mean = data.reduce((a, x, i) => a + shares[i]![k]! * x, 0) / total;
    const variance = data.reduce((a, x, i) => a + shares[i]![k]! * (x - mean) ** 2, 0) / total;
    return { weight: total / data.length, mean, sd: Math.max(floor, Math.sqrt(variance)) };
  });
}

export function parseMixture(f: { data: string; means: string; spread: string; rounds: string }): { values?: MixtureInput; error?: string } {
  const nums = (t: string) => t.replace(/−/g, '-').split(/[\s,]+/).filter(Boolean).map(Number);
  const data = nums(f.data);
  if (data.length < 4 || data.length > 30 || !data.every((x) => Math.abs(x) <= 1000)) return { error: 'Give 4 to 30 numbers from −1000 to 1000, such as 1, 1.5, 6.' };
  const range = Math.max(...data) - Math.min(...data);
  if (!(range > 0)) return { error: 'All the numbers are the same, so there are no groups to find.' };
  const means = nums(f.means);
  if (means.length < 2 || means.length > 3 || !means.every((x) => Math.abs(x) <= 1000)) return { error: 'Give 2 or 3 starting centres from −1000 to 1000.' };
  if (new Set(means).size < means.length) return { error: 'The starting centres must differ. Equal groups would stay equal for ever.' };
  const spread = Number(f.spread.trim() || NaN);
  if (!(spread >= range / 100 && spread <= 1000)) return { error: `The starting spread must be from ${s4(range / 100)} to 1000.` };
  const rounds = Number(f.rounds.trim() || NaN);
  if (!(Number.isInteger(rounds) && rounds >= 1 && rounds <= 50)) return { error: 'Run 1 to 50 rounds (a whole number).' };
  return { values: { data, means, spread, rounds } };
}

export function solveMixture(input: MixtureInput): MixtureResult {
  const { data, means, spread, rounds } = input;
  const floor = (Math.max(...data) - Math.min(...data)) / 100;
  let groups: MixtureGroup[] = means.map((mean) => ({ weight: 1 / means.length, mean, sd: spread }));
  let now = mixtureShares(data, groups);
  const frames: MixtureFrame[] = [{ round: 0, groups, ...now, note: `The start: ${means.length} equal groups. Every point is shared out by how tall each curve is above it.` }];
  let settled = false;
  for (let t = 1; t <= rounds && !settled; t++) {
    const before = frames.at(-1)!;
    groups = mixtureUpdate(data, before.shares, floor);
    now = mixtureShares(data, groups);
    settled = groups.every((g, k) => Math.abs(g.mean - before.groups[k]!.mean) < floor / 1000 && Math.abs(g.sd - before.groups[k]!.sd) < floor / 1000);
    frames.push({
      round: t,
      groups,
      ...now,
      note: `Round ${t}: the centres move to ${list(groups.map((g) => s4(g.mean)))}, and the shares are worked out again. Log-likelihood ${s4(now.logLik)}.${settled ? ' Nothing moves any more.' : ''}`,
    });
  }
  const end = frames.at(-1)!;
  const [f0, f1] = [frames[0]!, frames[1]!];
  const sum = (k: number) => f0.shares.reduce((a, s) => a + s[k]!, 0);
  const floored = end.groups.some((g) => g.sd === floor);
  // The point that is hardest to place: its largest share is the smallest.
  const unsure = data.map((x, i) => ({ x, i, top: Math.max(...end.shares[i]!) })).sort((a, b) => a.top - b.top)[0]!;
  const lines = [
    `E-step at the start, for the first point ${s4(data[0]!)}: shares ${list(f0.shares[0]!.map(pc))}.`,
    `M-step, group 1: the shares add up to ${s4(sum(0))}, so its weight is ${s4(sum(0))} ÷ ${data.length} = ${s4(f1.groups[0]!.weight)}.`,
    `Its centre is the average with the shares as weights: ${s4(data.reduce((a, x, i) => a + x * f0.shares[i]![0]!, 0))} ÷ ${s4(sum(0))} = ${s4(f1.groups[0]!.mean)}. Its spread becomes ${s4(f1.groups[0]!.sd)}.`,
    `Log-likelihood: ${s4(f0.logLik)} at the start, ${s4(end.logLik)} at the end.`,
    unsure.top > 0.995 ? 'At the end every point belongs almost wholly to one group.' : `Hardest to place: ${s4(unsure.x)}, with shares ${list(end.shares[unsure.i]!.map(pc))}.`,
    settled ? `The centres and spreads stopped moving in round ${end.round}.` : `After ${end.round} round${end.round === 1 ? '' : 's'} the curves were still moving. More rounds may change the answer.`,
  ];
  if (floored) lines.push(`One group shrank onto too few points. Its spread is held at ${s4(floor)}, a hundredth of the range.`);
  return {
    input,
    frames,
    settled,
    floor,
    floored,
    lines,
    answer: `After ${end.round} round${end.round === 1 ? '' : 's'}: ${list(end.groups.map((g) => `${pc(g.weight)} around ${s4(g.mean)} (spread ${s4(g.sd)})`))}.`,
  };
}
