/**
 * Logical effort: how to size a path of CMOS gates for the least delay. Path effort from logical
 * effort, fan-out and branching, the best effort of each stage, input capacitances, delays, and
 * whether more inverters would help. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface EffortGate {
  name: string;
  /** Logical effort and parasitic delay. */
  g: number;
  p: number;
  /** Total load on the gate's output wire divided by the load on this path. */
  branch: number;
}

export interface EffortInput {
  gates: EffortGate[];
  /** Input capacitance of the first gate, and the load at the end, in the same units. */
  first: number;
  load: number;
}

export interface EffortResult {
  input: EffortInput;
  G: number;
  B: number;
  H: number;
  F: number;
  P: number;
  /** Best effort of every stage. */
  stage: number;
  /** Input capacitance of each gate in the best design. */
  caps: number[];
  /** Delay of each stage in units of τ, in the best design and when every gate has the first one's input capacitance. */
  best: number[];
  plain: number[];
  delay: number;
  plainDelay: number;
  /** Number of extra inverters at the end that gives the least delay, and that delay. */
  extra: number;
  extraDelay: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;

/** Logical effort and parasitic delay of the gates, with pMOS twice as wide as nMOS for equal drive. */
export function effortGate(name: string): { g: number; p: number } | null {
  if (name === 'inv') return { g: 1, p: 1 };
  const m = /^(nand|nor)([2-4])$/.exec(name);
  if (!m) return null;
  const n = Number(m[2]);
  return { g: m[1] === 'nand' ? (n + 2) / 3 : (2 * n + 1) / 3, p: n };
}

/** Delay of each stage for given input capacitances: g × (branch × next capacitance ÷ own) + p. */
export function effortDelays({ gates, load }: EffortInput, caps: number[]): number[] {
  return gates.map((x, i) => (x.g * x.branch * (caps[i + 1] ?? load)) / caps[i]! + x.p);
}

export function parseEffort(f: { path: string; first: string; load: string }): { values?: EffortInput; error?: string } {
  const words = f.path.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return { error: 'Write the gates from input to output, such as inv nand2 nor2.' };
  if (words.length > 8) return { error: 'Use at most 8 gates.' };
  const gates: EffortGate[] = [];
  for (const w of words) {
    const m = /^([a-z]+\d?)(?:\*(\d+(?:\.\d+)?))?$/.exec(w);
    const kind = m ? effortGate(m[1]!) : null;
    if (!m || !kind) return { error: `"${w}" is not a gate here. Use inv, nand2 to nand4 or nor2 to nor4, with *3 for a branching of 3.` };
    const branch = m[2] ? Number(m[2]) : 1;
    if (!(branch >= 1 && branch <= 20)) return { error: 'A branching must be 1 to 20.' };
    gates.push({ name: m[1]!, ...kind, branch });
  }
  const [first, load] = [f.first, f.load].map((t) => Number(t.trim() || NaN)) as [number, number];
  if (!(first > 0 && first <= 1000)) return { error: 'The input capacitance must be above 0 and at most 1000.' };
  if (!(load > 0 && load <= 100000)) return { error: 'The load must be above 0 and at most 100000.' };
  return { values: { gates, first, load } };
}

export function solveEffort(input: EffortInput): EffortResult {
  const { gates, first, load } = input;
  const N = gates.length;
  const G = gates.reduce((x, y) => x * y.g, 1);
  const B = gates.reduce((x, y) => x * y.branch, 1);
  const P = gates.reduce((x, y) => x + y.p, 0);
  const H = load / first;
  const F = G * B * H;
  const stage = F ** (1 / N);
  // Backwards from the load: capacitance = g × branch × next ÷ stage effort.
  const caps = new Array<number>(N);
  let next = load;
  for (let i = N - 1; i >= 0; i--) next = caps[i] = (gates[i]!.g * gates[i]!.branch * next) / stage;
  const best = effortDelays(input, caps);
  const plain = effortDelays(input, gates.map(() => first));
  const total = (xs: number[]) => xs.reduce((x, y) => x + y, 0);
  const delay = N * stage + P;
  // Inverters added at the end change neither G nor B; each brings its own parasitic delay of 1.
  let [extra, extraDelay] = [0, delay];
  for (let k = 1; k <= 20; k++) {
    const d = (N + k) * F ** (1 / (N + k)) + P + k;
    if (d < extraDelay - 1e-12) [extra, extraDelay] = [k, d];
  }
  const list = (xs: string[], sign: string) => xs.join(` ${sign} `);
  const plainDelay = total(plain);
  return {
    input, G, B, H, F, P, stage, caps, best, plain, delay, plainDelay, extra, extraDelay,
    lines: [
      `Logical effort of the path: G = ${N > 1 ? `${list(gates.map((x) => s4(x.g)), '×')} = ` : ''}${s4(G)}.`,
      `Branching: B = ${s4(B)}. Fan-out of the whole path: H = load ÷ input = ${s4(load)} ÷ ${s4(first)} = ${s4(H)}.`,
      `Path effort: F = G × B × H = ${s4(F)}.`,
      `Least delay when every stage has the same effort: f = F^(1/${N}) = ${s4(stage)}.`,
      `Delay: N × f + P = ${N} × ${s4(stage)} + ${s4(P)} = ${s4(delay)} τ.`,
      `Input capacitances, worked back from the load with C = g × b × C(next) ÷ f: ${caps.map((x) => s4(x)).join(', ')}.`,
      `If every gate had the input capacitance of the first, the delay would be ${s4(plainDelay)} τ.`,
      extra ? `${extra} more inverter${extra === 1 ? '' : 's'} at the end would cut the delay to ${s4(extraDelay)} τ${extra % 2 ? ', but would invert the output' : ''}.` : 'More inverters at the end would not make it faster.',
    ],
    answer: `Least delay ${s4(delay)} τ, with an effort of ${s4(stage)} in every stage.`,
  };
}
