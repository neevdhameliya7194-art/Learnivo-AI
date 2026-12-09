/**
 * Markov chains with a few states: the distribution after each step from a transition
 * matrix and a starting distribution, and the stationary distribution from πP = π.
 * Deterministic, no AI.
 */

export const MARKOV_LIMITS = { minStates: 2, maxStates: 5, maxSteps: 50 } as const;
export const MARKOV_NAMES = ['A', 'B', 'C', 'D', 'E'] as const;

export interface MarkovInput {
  /** Row i holds the probabilities of moving from state i to each state. */
  matrix: number[][];
  start: number[];
  steps: number;
}

export interface MarkovResult {
  input: MarkovInput;
  /** Distribution after 0, 1, …, steps steps. */
  history: number[][];
  /** How each entry of the first step is found. */
  firstStep: string[];
  /** Undefined when the chain has more than one stationary distribution. */
  stationary?: number[];
  /** True when some power of the matrix has no zero entry, so every start converges. */
  regular: boolean;
  answer: string;
  stationaryLine: string;
  note: string;
}

/** Four significant figures, with tiny rounding noise shown as 0. */
export const showProb = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 5e-10) return '0';
  return String(Number(x.toPrecision(4)));
};

export const showChain = (d: readonly number[]) => `[${d.map(showProb).join(', ')}]`;

function parseValue(t: string): number {
  const frac = /^(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (frac) return Number(frac[2]) === 0 ? NaN : Number(frac[1]) / Number(frac[2]);
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}

function parseRow(text: string, what: string): { values?: number[]; error?: string } {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  const values: number[] = [];
  for (const p of parts) {
    const v = parseValue(p);
    if (Number.isNaN(v)) return { error: `${what}: "${p}" is not a probability. Use a number from 0 to 1, such as 0.25 or 1/4.` };
    if (v > 1) return { error: `${what}: ${p} is more than 1, so it cannot be a probability.` };
    values.push(v);
  }
  return { values };
}

export function parseMarkov(matrixText: string, startText: string, stepsText: string): { values?: MarkovInput; error?: string } {
  const rowTexts = matrixText
    .split(/[\n;]+/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (!rowTexts.length) return { error: 'Type the transition matrix, one row on each line, such as 0.9 0.1 and then 0.5 0.5.' };
  if (rowTexts.length < MARKOV_LIMITS.minStates) return { error: 'A chain needs at least 2 states: type one row for each state.' };
  if (rowTexts.length > MARKOV_LIMITS.maxStates) return { error: `Use ${MARKOV_LIMITS.maxStates} states or fewer.` };
  const n = rowTexts.length;
  const matrix: number[][] = [];
  for (let i = 0; i < n; i++) {
    const name = `Row ${MARKOV_NAMES[i]}`;
    const row = parseRow(rowTexts[i]!, name);
    if (row.error) return { error: row.error };
    if (row.values!.length !== n) return { error: `${name} has ${row.values!.length} number${row.values!.length === 1 ? '' : 's'}, but there are ${n} states: the matrix must be square.` };
    const sum = row.values!.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 1) > 1e-6) return { error: `${name} adds up to ${showProb(sum)}, but the probabilities of leaving a state must add up to 1.` };
    matrix.push(row.values!);
  }
  if (startText.trim() === '') return { error: 'Type the starting distribution, such as 1 0 to start in state A.' };
  const start = parseRow(startText.trim(), 'Start');
  if (start.error) return { error: start.error };
  if (start.values!.length !== n) return { error: `The starting distribution has ${start.values!.length} number${start.values!.length === 1 ? '' : 's'}, but there are ${n} states.` };
  const total = start.values!.reduce((a, b) => a + b, 0);
  if (Math.abs(total - 1) > 1e-6) return { error: `The starting distribution adds up to ${showProb(total)}, but it must add up to 1.` };
  const s = stepsText.trim();
  if (s === '') return { error: 'Type the number of steps.' };
  if (!/^\d+$/.test(s)) return { error: `Steps: "${s}" is not a whole number.` };
  const steps = Number(s);
  if (steps < 1 || steps > MARKOV_LIMITS.maxSteps) return { error: `Steps must be from 1 to ${MARKOV_LIMITS.maxSteps}.` };
  return { values: { matrix, start: start.values!, steps } };
}

const stepOnce = (d: readonly number[], p: readonly number[][]) => d.map((_, j) => d.reduce((sum, di, i) => sum + di * p[i]![j]!, 0));

/** Solves πP = π with the entries of π adding up to 1; undefined when the answer is not unique. */
function stationaryOf(p: readonly number[][]): number[] | undefined {
  const n = p.length;
  // Rows: (Pᵀ − I)π = 0 for all states but the last, then Σπ = 1.
  const a: number[][] = [];
  for (let j = 0; j < n - 1; j++) a.push([...p.map((row, i) => row[j]! - (i === j ? 1 : 0)), 0]);
  a.push([...new Array<number>(n).fill(1), 1]);
  for (let col = 0; col < n; col++) {
    let best = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r]![col]!) > Math.abs(a[best]![col]!)) best = r;
    if (Math.abs(a[best]![col]!) < 1e-10) return undefined;
    [a[col], a[best]] = [a[best]!, a[col]!];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r]![col]! / a[col]![col]!;
      if (f !== 0) for (let c = col; c <= n; c++) a[r]![c]! -= f * a[col]![c]!;
    }
  }
  return a.map((row, i) => row[n]! / row[i]!);
}

function isRegular(p: readonly number[][]): boolean {
  const n = p.length;
  let power = p.map((row) => row.map((v) => (v > 0 ? 1 : 0)));
  const base = power;
  for (let k = 1; k <= (n - 1) * (n - 1) + 1; k++) {
    if (power.every((row) => row.every((v) => v > 0))) return true;
    power = power.map((row) => row.map((_, j) => (row.some((v, m) => v > 0 && base[m]![j]! > 0) ? 1 : 0)));
  }
  return false;
}

export function solveMarkov(input: MarkovInput): MarkovResult {
  const { matrix, start, steps } = input;
  const n = matrix.length;
  const history: number[][] = [start];
  for (let k = 0; k < steps; k++) history.push(stepOnce(history[k]!, matrix));
  const firstStep = history[1]!.map((v, j) => {
    const terms = start.map((s, i) => `${showProb(s)} × ${showProb(matrix[i]![j]!)}`);
    return `P(${MARKOV_NAMES[j]} after 1 step) = ${terms.join(' + ')} = ${showProb(v)}`;
  });
  const stationary = stationaryOf(matrix);
  const regular = isRegular(matrix);
  const names = MARKOV_NAMES.slice(0, n).join(', ');
  const stationaryLine = stationary
    ? `Stationary distribution (πP = π, entries adding up to 1): π = ${showChain(stationary)} for states ${names}`
    : 'This chain has more than one stationary distribution: it has separate parts that never reach each other, so the long-run behaviour depends on where it starts.';
  const note = !stationary
    ? 'Split the chain into its closed groups of states and study each one on its own.'
    : regular
      ? 'Some power of P has no zero entry (the chain is regular), so the distribution tends to π from every starting point.'
      : 'No power of P is free of zeros (the chain is not regular). π is still the long-run share of time in each state, and the distribution tends to π unless the chain keeps cycling with a fixed period.';
  return {
    input,
    history,
    firstStep,
    stationary,
    regular,
    answer: `After ${steps} step${steps === 1 ? '' : 's'}: ${showChain(history[steps]!)}`,
    stationaryLine,
    note,
  };
}
