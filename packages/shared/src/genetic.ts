/**
 * One generation of a simple genetic algorithm on binary strings (Goldberg's classic hand worked example):
 *   decode each string to x, fitness f(x), selection probability pᵢ = fᵢ/Σf, expected count fᵢ/f̄;
 *   roulette-wheel selection with the student's own random numbers r ∈ [0, 1) (string i is picked when
 *   r falls in its slice of the cumulative probabilities); pairs 1–2, 3–4, … swap tails after a chosen
 *   single crossover site; then the new population is decoded and scored. No mutation.
 * Deterministic: the "random" numbers are typed in, so a worked example can be followed exactly. No AI.
 */

export const GENETIC_LIMITS = { minPop: 2, maxPop: 8, minBits: 2, maxBits: 8 } as const;

export type GaFitness = 'square' | 'peak' | 'ones';

export const GA_FITNESS: { id: GaFitness; label: string; formula: string }[] = [
  { id: 'square', label: 'f(x) = x²', formula: 'x²' },
  { id: 'peak', label: 'f(x) = x(M − x)', formula: 'x(M − x), M = 2ⁿ − 1' },
  { id: 'ones', label: 'Count of 1 bits', formula: 'number of 1 bits' },
];

export interface GeneticFields {
  population: string;
  fitness: GaFitness;
  randoms: string;
  sites: string;
}

export interface GeneticInput {
  population: string[];
  fitness: GaFitness;
  randoms: number[];
  sites: number[];
}

export interface GaRow {
  bits: string;
  x: number;
  f: number;
  p: number;
  expected: number;
  cumulative: number;
  /** How many times roulette selection picked this string. */
  picked: number;
}

export interface GaPick {
  r: number;
  index: number;
  bits: string;
}

export interface GaPair {
  parents: [string, string];
  site: number;
  children: [string, string];
}

export interface GaNewRow {
  bits: string;
  x: number;
  f: number;
}

export interface GaStats {
  sum: number;
  avg: number;
  max: number;
}

export interface GeneticResult {
  input: GeneticInput;
  bits: number;
  rows: GaRow[];
  picks: GaPick[];
  pairs: GaPair[];
  next: GaNewRow[];
  before: GaStats;
  after: GaStats;
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export function showGenetic(x: number): string {
  if (Math.abs(x) < 5e-12) return '0';
  const v = Number(x.toPrecision(4));
  return v < 0 ? `−${Math.abs(v)}` : String(v);
}

export function gaFitness(kind: GaFitness, bits: string): number {
  const x = parseInt(bits, 2);
  if (kind === 'square') return x * x;
  if (kind === 'peak') return x * (2 ** bits.length - 1 - x);
  return bits.split('').filter((b) => b === '1').length;
}

export function parseGenetic(f: GeneticFields): { values?: GeneticInput; error?: string } {
  const population = f.population.split(/[\s,]+/).filter(Boolean);
  if (!population.length) return { error: 'Type the population as binary strings, such as 01101 11000 01000 10011.' };
  for (const s of population) if (!/^[01]+$/.test(s)) return { error: `"${s}" is not a binary string of 0s and 1s.` };
  const n = population[0]!.length;
  if (n < GENETIC_LIMITS.minBits || n > GENETIC_LIMITS.maxBits) return { error: `Each string needs ${GENETIC_LIMITS.minBits} to ${GENETIC_LIMITS.maxBits} bits.` };
  if (population.some((s) => s.length !== n)) return { error: 'Every string must have the same number of bits.' };
  if (population.length < GENETIC_LIMITS.minPop || population.length > GENETIC_LIMITS.maxPop || population.length % 2) return { error: `Use an even number of strings, ${GENETIC_LIMITS.minPop} to ${GENETIC_LIMITS.maxPop}, so they pair up for crossover.` };
  if (!GA_FITNESS.some((x) => x.id === f.fitness)) return { error: 'Choose a fitness function.' };
  const randoms = f.randoms.split(/[\s,]+/).filter(Boolean).map(Number);
  if (randoms.length !== population.length) return { error: `Give ${population.length} random numbers, one for each spin of the roulette wheel.` };
  if (randoms.some((r) => !Number.isFinite(r) || r < 0 || r >= 1)) return { error: 'Each random number must be at least 0 and less than 1, such as 0.37.' };
  const pairs = population.length / 2;
  const sites = f.sites.split(/[\s,]+/).filter(Boolean).map(Number);
  if (sites.length !== pairs) return { error: `Give ${pairs} crossover site${pairs === 1 ? '' : 's'}, one for each pair.` };
  if (sites.some((s) => !Number.isInteger(s) || s < 1 || s > n - 1)) return { error: `A crossover site is a whole number from 1 to ${n - 1}: the number of bits kept from the first parent.` };
  if (population.every((s) => gaFitness(f.fitness, s) === 0)) return { error: 'Every string has fitness 0, so the roulette wheel has no slices. Change the strings or the fitness.' };
  return { values: { population, fitness: f.fitness, randoms, sites } };
}

const stats = (fs: number[]): GaStats => {
  const sum = fs.reduce((a, b) => a + b, 0);
  return { sum, avg: sum / fs.length, max: Math.max(...fs) };
};

export function solveGenetic(input: GeneticInput): GeneticResult {
  const { population, fitness, randoms, sites } = input;
  const fs = population.map((s) => gaFitness(fitness, s));
  const before = stats(fs);
  // Fitness values are whole numbers, so the running total is exact; dividing once keeps slice
  // boundaries such as 0.6 exact too (adding probabilities one by one drifts to 0.6000000000000001).
  let cumF = 0;
  const rows: GaRow[] = population.map((bits, i) => {
    cumF += fs[i]!;
    return { bits, x: parseInt(bits, 2), f: fs[i]!, p: fs[i]! / before.sum, expected: fs[i]! / before.avg, cumulative: cumF / before.sum, picked: 0 };
  });
  const picks: GaPick[] = randoms.map((r) => {
    // The first slice whose cumulative probability is above r; zero-fitness slices are empty and never picked.
    let index = rows.findIndex((row) => row.p > 0 && r < row.cumulative);
    if (index < 0) index = rows.length - 1;
    rows[index]!.picked++;
    return { r, index, bits: rows[index]!.bits };
  });
  const pairs: GaPair[] = sites.map((site, k) => {
    const a = picks[2 * k]!.bits;
    const b = picks[2 * k + 1]!.bits;
    return { parents: [a, b], site, children: [a.slice(0, site) + b.slice(site), b.slice(0, site) + a.slice(site)] };
  });
  const next = pairs.flatMap((p) => p.children).map((bits) => ({ bits, x: parseInt(bits, 2), f: gaFitness(fitness, bits) }));
  const after = stats(next.map((r) => r.f));
  const change = (what: string, a: number, b: number) =>
    Math.abs(b - a) < 1e-12 ? `${what} stays at ${showGenetic(a)}` : `${what} ${b > a ? 'rises' : 'falls'} from ${showGenetic(a)} to ${showGenetic(b)}`;
  const answer = `${change('Average fitness', before.avg, after.avg)} and ${change('the best', before.max, after.max)} in one generation.`;
  return { input, bits: population[0]!.length, rows, picks, pairs, next, before, after, answer };
}
