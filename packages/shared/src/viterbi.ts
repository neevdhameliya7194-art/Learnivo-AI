/**
 * Hidden Markov model decoding with the Viterbi algorithm, plus the forward algorithm for the
 * probability of the observations. A model has hidden states, observable symbols, start
 * probabilities π, a transition matrix A (row = from, column = to) and an emission matrix B
 * (row = state, column = symbol).
 *   Viterbi: δ₁(s) = π(s)·B(s, o₁);  δₜ(s) = maxᵣ δₜ₋₁(r)·A(r, s) · B(s, oₜ), ψₜ(s) = the best r.
 *   Forward: α₁(s) = π(s)·B(s, o₁);  αₜ(s) = Σᵣ αₜ₋₁(r)·A(r, s) · B(s, oₜ);  P(O) = Σ α_T(s).
 * The most likely state sequence ends in the state with the largest δ_T and is read back through ψ.
 * Ties go to the state listed first. Deterministic, no AI.
 */

export const HMM_LIMITS = { maxStates: 4, maxSymbols: 6, maxSteps: 8, maxName: 12 } as const;

export interface HmmInput {
  states: string[];
  symbols: string[];
  start: number[];
  /** trans[r][s] = P(next state s | state r). */
  trans: number[][];
  /** emit[s][k] = P(symbol k | state s). */
  emit: number[][];
  /** Observations as symbol indexes. */
  obs: number[];
}

export interface HmmCell {
  delta: number;
  /** Best previous state index (−1 at t = 1). */
  from: number;
  alpha: number;
  /** One line of working for δ. */
  working: string;
}

export interface HmmResult {
  input: HmmInput;
  /** cells[t][s], t from 0. */
  cells: HmmCell[][];
  /** Most likely state indexes, t from 0. */
  path: number[];
  best: number;
  /** P(observations), summed over every path (forward algorithm). */
  total: number;
  lines: string[];
  answer: string;
}

const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

/** A probability with 4 significant figures; below 10⁻⁶ as a power of ten. */
export function showHmm(x: number): string {
  if (x === 0) return '0';
  if (Math.abs(x) < 1e-6) {
    const [m, e] = x.toExponential(3).split('e');
    return `${String(Number(m))} × 10${String(Number(e)).replace(/./g, (ch) => SUP[ch] ?? ch)}`;
  }
  return String(Number(x.toPrecision(4)));
}

function nums(t: string): number[] {
  return t
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((x) => (/^(\d+\.?\d*|\.\d+)$/.test(x) ? Number(x) : NaN));
}

function names(t: string): string[] {
  return t
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
}

function checkRow(row: number[], what: string): string | undefined {
  if (row.some((x) => !Number.isFinite(x) || x > 1)) return `${what}: use probabilities from 0 to 1, such as 0.7.`;
  if (Math.abs(row.reduce((a, x) => a + x, 0) - 1) > 1e-6) return `${what} must add up to 1.`;
  return undefined;
}

function matrix(text: string, rows: string[], cols: number, what: string): { m?: number[][]; error?: string } {
  const lines = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length !== rows.length) return { error: `Give one ${what} row for each of the ${rows.length} states.` };
  const m: number[][] = [];
  for (const [i, line] of lines.entries()) {
    const row = nums(line);
    if (row.length !== cols) return { error: `The ${what} row for ${rows[i]} needs ${cols} numbers.` };
    const bad = checkRow(row, `The ${what} row for ${rows[i]}`);
    if (bad) return { error: bad };
    m.push(row);
  }
  return { m };
}

/** δ and α for every step; used by parse (to reject impossible observations) and solve. */
function run(input: HmmInput) {
  const { states, start, trans, emit, obs } = input;
  const n = states.length;
  const cells: HmmCell[][] = [];
  for (const [t, o] of obs.entries()) {
    const row: HmmCell[] = [];
    for (let s = 0; s < n; s++) {
      const b = emit[s]![o]!;
      if (t === 0) {
        const d = start[s]! * b;
        row.push({ delta: d, from: -1, alpha: d, working: `${showHmm(start[s]!)} × ${showHmm(b)} = ${showHmm(d)}` });
        continue;
      }
      const prev = cells[t - 1]!;
      let from = 0;
      let bestIn = -1;
      let sum = 0;
      for (let q = 0; q < n; q++) {
        const v = prev[q]!.delta * trans[q]![s]!;
        if (v > bestIn + 1e-15 * Math.max(1, bestIn)) {
          bestIn = v;
          from = q;
        }
        sum += prev[q]!.alpha * trans[q]![s]!;
      }
      const d = bestIn * b;
      const terms = prev.map((p, q) => `${showHmm(p.delta)} × ${showHmm(trans[q]![s]!)}`).join(', ');
      row.push({ delta: d, from, alpha: sum * b, working: `max(${terms}) × ${showHmm(b)} = ${showHmm(d)}` });
    }
    cells.push(row);
  }
  return cells;
}

export function parseHmm(statesText: string, symbolsText: string, startText: string, transText: string, emitText: string, obsText: string): { values?: HmmInput; error?: string } {
  const states = names(statesText);
  if (states.length < 2 || states.length > HMM_LIMITS.maxStates) return { error: `Name 2 to ${HMM_LIMITS.maxStates} hidden states, such as Hot Cold.` };
  const symbols = names(symbolsText);
  if (symbols.length < 2 || symbols.length > HMM_LIMITS.maxSymbols) return { error: `Name 2 to ${HMM_LIMITS.maxSymbols} observable symbols, such as 1 2 3.` };
  for (const x of [...states, ...symbols]) if (x.length > HMM_LIMITS.maxName) return { error: `Keep each name to ${HMM_LIMITS.maxName} characters.` };
  if (new Set(states.map((s) => s.toLowerCase())).size !== states.length) return { error: 'Each state needs a different name.' };
  if (new Set(symbols.map((s) => s.toLowerCase())).size !== symbols.length) return { error: 'Each symbol needs a different name.' };
  const start = nums(startText);
  if (start.length !== states.length) return { error: `Give ${states.length} start probabilities, one for each state.` };
  const badStart = checkRow(start, 'The start probabilities');
  if (badStart) return { error: badStart };
  const t = matrix(transText, states, states.length, 'transition');
  if (t.error) return { error: t.error };
  const e = matrix(emitText, states, symbols.length, 'emission');
  if (e.error) return { error: e.error };
  const seen = names(obsText);
  if (!seen.length) return { error: 'Type the observations, such as 3 1 3.' };
  if (seen.length > HMM_LIMITS.maxSteps) return { error: `Use at most ${HMM_LIMITS.maxSteps} observations.` };
  const obs: number[] = [];
  for (const o of seen) {
    const k = symbols.findIndex((s) => s.toLowerCase() === o.toLowerCase());
    if (k < 0) return { error: `"${o}" is not one of the symbols (${symbols.join(', ')}).` };
    obs.push(k);
  }
  const values: HmmInput = { states, symbols, start, trans: t.m!, emit: e.m!, obs };
  const cells = run(values);
  if (cells[cells.length - 1]!.every((c) => c.alpha === 0)) return { error: 'No state path can produce these observations: every path has probability 0.' };
  return { values };
}

export function solveHmm(input: HmmInput): HmmResult {
  const { states, symbols, obs } = input;
  const cells = run(input);
  const last = cells[cells.length - 1]!;
  let end = 0;
  for (let s = 1; s < last.length; s++) if (last[s]!.delta > last[end]!.delta * (1 + 1e-12)) end = s;
  const path = [end];
  for (let t = cells.length - 1; t > 0; t--) path.unshift(cells[t]![path[0]!]!.from);
  const best = last[end]!.delta;
  const total = last.reduce((a, c) => a + c.alpha, 0);
  const lines: string[] = [];
  for (const [t, row] of cells.entries())
    for (const [s, cell] of row.entries()) lines.push(`t = ${t + 1} (${symbols[obs[t]!]}), δ(${states[s]}) = ${cell.working}${t > 0 ? `, from ${states[cell.from]}` : ''}`);
  const seq = path.map((s) => states[s]!);
  lines.push(`Largest δ at t = ${cells.length}: ${states[end]} (${showHmm(best)}). Follow the back pointers: ${seq.slice().reverse().join(' ← ')}`);
  lines.push(`Forward algorithm: P(observations) = ${last.map((c) => showHmm(c.alpha)).join(' + ')} = ${showHmm(total)}`);
  lines.push(`The best path carries ${showHmm((best / total) * 100)}% of that probability`);
  const answer = `Most likely hidden states: ${seq.join(' → ')}, with probability ${showHmm(best)} (P(observations) = ${showHmm(total)}).`;
  return { input, cells, path, best, total, lines, answer };
}
