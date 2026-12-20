/**
 * A discrete Hopfield network as an associative memory.
 *   Patterns are bipolar (bit 1 → +1, bit 0 → −1). Hebb rule: w(i,j) = Σ over patterns x(i)·x(j), w(i,i) = 0.
 *   Asynchronous recall: visit neurons 1, 2, …, n in order; net(i) = Σ w(i,j)·s(j);
 *   s(i) becomes +1 if net > 0, −1 if net < 0, and stays as it is if net = 0. Stop after a sweep with no change.
 *   Energy E = −½ Σ Σ w(i,j)·s(i)·s(j) never rises, so the network always settles.
 * Deterministic, no AI.
 */

export const HOPFIELD_LIMITS = { minN: 3, maxN: 16, maxPatterns: 6, maxSweeps: 50 } as const;

export interface HopfieldInput {
  /** Stored patterns as 0/1 strings of equal length. */
  patterns: string[];
  /** The starting (noisy) state, a 0/1 string. */
  probe: string;
}

export interface HopfieldStep {
  sweep: number;
  /** Neuron index from 1. */
  neuron: number;
  net: number;
  from: number;
  to: number;
  /** State after this update, as a 0/1 string. */
  state: string;
  energy: number;
  note: string;
}

export interface HopfieldResult {
  input: HopfieldInput;
  n: number;
  weights: number[][];
  /** Every neuron visit that changed a state. */
  flips: HopfieldStep[];
  /** One entry per neuron visit, for stepping through. */
  visits: HopfieldStep[];
  sweeps: number;
  final: string;
  startEnergy: number;
  finalEnergy: number;
  /** Hamming distance of the probe and of the final state to every stored pattern. */
  probeDistances: number[];
  finalDistances: number[];
  /** 'pattern' (index from 1), 'complement' (index from 1) or 'spurious'. */
  outcome: { kind: 'pattern' | 'complement' | 'spurious'; index: number };
  /** Is every stored pattern itself a fixed point? */
  stable: boolean[];
  /** About 0.138·n patterns can be stored before recall breaks down. */
  capacity: number;
  answer: string;
}

export function fmtHopfield(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const bip = (s: string) => [...s].map((ch) => (ch === '1' ? 1 : -1));
const bits = (v: readonly number[]) => v.map((x) => (x > 0 ? '1' : '0')).join('');
const hamming = (a: string, b: string) => [...a].reduce((d, ch, i) => d + (ch === b[i] ? 0 : 1), 0);

export function parseHopfield(patternsText: string, probeText: string): { values?: HopfieldInput; error?: string } {
  const lim = HOPFIELD_LIMITS;
  const patterns = patternsText
    .split(/[\n,;]+/)
    .map((s) => s.replace(/\s+/g, ''))
    .filter(Boolean);
  if (!patterns.length) return { error: 'Type at least one pattern to store, as 0s and 1s, such as 10101010.' };
  if (patterns.length > lim.maxPatterns) return { error: `Store at most ${lim.maxPatterns} patterns.` };
  for (const p of patterns) if (!/^[01]+$/.test(p)) return { error: `"${p}" is not a pattern. Use only 0s and 1s.` };
  const n = patterns[0]!.length;
  if (n < lim.minN || n > lim.maxN) return { error: `Each pattern has ${lim.minN} to ${lim.maxN} bits (one per neuron).` };
  for (const p of patterns) if (p.length !== n) return { error: `Every pattern must have the same number of bits: "${p}" has ${p.length}, the first has ${n}.` };
  const probe = probeText.replace(/\s+/g, '');
  if (!/^[01]+$/.test(probe)) return { error: 'The starting state is a string of 0s and 1s.' };
  if (probe.length !== n) return { error: `The starting state needs ${n} bits, one per neuron; it has ${probe.length}.` };
  return { values: { patterns, probe } };
}

/** Hebb-rule weights with a zero diagonal. */
export function hopfieldWeights(patterns: readonly string[]): number[][] {
  const n = patterns[0]!.length;
  const W = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (const p of patterns) {
    const x = bip(p);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) W[i]![j]! += x[i]! * x[j]!;
  }
  return W;
}

/** E = −½ Σ Σ w(i,j) s(i) s(j) for a 0/1 state string. */
export function hopfieldEnergy(W: readonly (readonly number[])[], state: string): number {
  const s = bip(state);
  let e = 0;
  for (let i = 0; i < s.length; i++) for (let j = 0; j < s.length; j++) e += W[i]![j]! * s[i]! * s[j]!;
  return e === 0 ? 0 : -e / 2;
}

function isFixed(W: readonly (readonly number[])[], state: string): boolean {
  const s = bip(state);
  for (let i = 0; i < s.length; i++) {
    let net = 0;
    for (let j = 0; j < s.length; j++) net += W[i]![j]! * s[j]!;
    if ((net > 0 && s[i]! < 0) || (net < 0 && s[i]! > 0)) return false;
  }
  return true;
}

export function solveHopfield(input: HopfieldInput): HopfieldResult {
  const { patterns, probe } = input;
  const n = probe.length;
  const W = hopfieldWeights(patterns);
  const s = bip(probe);
  const flips: HopfieldStep[] = [];
  const visits: HopfieldStep[] = [];
  let sweeps = 0;
  const f = fmtHopfield;
  for (let sweep = 1; sweep <= HOPFIELD_LIMITS.maxSweeps; sweep++) {
    sweeps = sweep;
    let changed = false;
    for (let i = 0; i < n; i++) {
      let net = 0;
      for (let j = 0; j < n; j++) net += W[i]![j]! * s[j]!;
      const from = s[i]!;
      const to = net > 0 ? 1 : net < 0 ? -1 : from;
      s[i] = to;
      const state = bits(s);
      const energy = hopfieldEnergy(W, state);
      const sign = (v: number) => (v > 0 ? '+1' : '−1');
      const note =
        to !== from
          ? `Sweep ${sweep}, neuron ${i + 1}: net = ${f(net)}, so it flips from ${sign(from)} to ${sign(to)}. Energy is now ${f(energy)}.`
          : net === 0
            ? `Sweep ${sweep}, neuron ${i + 1}: net = 0, so it keeps ${sign(from)}.`
            : `Sweep ${sweep}, neuron ${i + 1}: net = ${f(net)} agrees with ${sign(from)}, no change.`;
      const step: HopfieldStep = { sweep, neuron: i + 1, net, from, to, state, energy, note };
      visits.push(step);
      if (to !== from) {
        flips.push(step);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const final = bits(s);
  const startEnergy = hopfieldEnergy(W, probe);
  const finalEnergy = hopfieldEnergy(W, final);
  const probeDistances = patterns.map((p) => hamming(p, probe));
  const finalDistances = patterns.map((p) => hamming(p, final));
  let outcome: HopfieldResult['outcome'] = { kind: 'spurious', index: 0 };
  const exact = finalDistances.indexOf(0);
  const comp = finalDistances.indexOf(n);
  if (exact >= 0) outcome = { kind: 'pattern', index: exact + 1 };
  else if (comp >= 0) outcome = { kind: 'complement', index: comp + 1 };
  const stable = patterns.map((p) => isFixed(W, p));
  const capacity = 0.138 * n;
  const nearest = Math.min(...probeDistances);
  const nearestIdx = probeDistances.indexOf(nearest) + 1;
  const where =
    outcome.kind === 'pattern'
      ? `settled on stored pattern ${outcome.index} (${patterns[outcome.index - 1]})`
      : outcome.kind === 'complement'
        ? `settled on the complement of pattern ${outcome.index} (${final}), which is stored automatically because the Hebb rule cannot tell a pattern from its inverse`
        : `settled on ${final}, a spurious state that is not a stored pattern or its complement`;
  const unstable = stable.map((ok, k) => (ok ? 0 : k + 1)).filter(Boolean);
  const answer =
    `Starting from ${probe} (${nearest} bit${nearest === 1 ? '' : 's'} from pattern ${nearestIdx}), ${flips.length} neuron${flips.length === 1 ? '' : 's'} flipped in ${sweeps} sweep${sweeps === 1 ? '' : 's'} and the network ${where}. ` +
    (finalEnergy < startEnergy ? `Energy fell from ${f(startEnergy)} to ${f(finalEnergy)}. ` : `The starting state was already stable, so the energy stayed at ${f(finalEnergy)}. `) +
    (unstable.length
      ? `${patterns.length} patterns in ${n} neurons is beyond the rough capacity of 0.138n ≈ ${f(capacity)}: pattern${unstable.length === 1 ? '' : 's'} ${unstable.join(', ')} ${unstable.length === 1 ? 'is' : 'are'} not even stable.`
      : patterns.length === 1
        ? 'The stored pattern is stable.'
        : patterns.length > capacity
          ? `All ${patterns.length} stored patterns are stable here, although ${patterns.length} is beyond the rough capacity for random patterns, 0.138n ≈ ${f(capacity)}.`
          : `All ${patterns.length} stored patterns are stable, within the rough capacity 0.138n ≈ ${f(capacity)}.`);
  return { input, n, weights: W, flips, visits, sweeps, final, startEnergy, finalEnergy, probeDistances, finalDistances, outcome, stable, capacity, answer };
}
