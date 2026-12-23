/**
 * Self-organising map (Kohonen) with neurons in a chain and points in the plane.
 * For every point: the nearest neuron wins (a tie goes to the smaller number). The winner and the neurons
 * up to `radius` places away in the chain move: w ← w + η·(x − w).
 * After every round over all points η is multiplied by the decay, and the radius goes down by 1 until 0.
 * Deterministic, no AI.
 */

export const SOM_LIMITS = { neurons: 8, points: 10, rounds: 10, value: 100 } as const;

export type SomPoint = [number, number];

export interface SomInput {
  neurons: SomPoint[];
  points: SomPoint[];
  rate: number;
  decay: number;
  radius: number;
  rounds: number;
}

export interface SomStep {
  round: number;
  point: number;
  rate: number;
  radius: number;
  /** Squared distances from the point to every neuron, before the move. */
  dist2: number[];
  winner: number;
  moved: number[];
  before: SomPoint[];
  after: SomPoint[];
  note: string;
}

export interface SomResult {
  input: SomInput;
  steps: SomStep[];
  final: SomPoint[];
  /** Winner of each point with the first and with the final weights. */
  firstMap: number[];
  map: number[];
  /** Mean distance from a point to its winner. */
  firstError: number;
  error: number;
  used: number;
  answer: string;
}

const four = (v: number) => String(Number(v.toPrecision(4)) + 0).replace('-', '−');
export const somPair = ([x, y]: SomPoint) => `(${four(x)}, ${four(y)})`;
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function somDistances(neurons: SomPoint[], [x, y]: SomPoint): number[] {
  return neurons.map(([a, b]) => (x - a) ** 2 + (y - b) ** 2);
}

/** Index of the smallest value; of equal ones the first (a tiny difference from rounding counts as equal). */
export function somWinner(dist2: number[]): number {
  const min = Math.min(...dist2);
  return dist2.findIndex((d) => d <= min * (1 + 1e-12) + 1e-24);
}

export function solveSom(input: SomInput): SomResult {
  const { points, decay, rounds } = input;
  let now = input.neurons.map(([x, y]): SomPoint => [x, y]);
  let { rate, radius } = input;
  const steps: SomStep[] = [];
  const judge = (neurons: SomPoint[]) => {
    const all = points.map((p) => somDistances(neurons, p));
    const map = all.map(somWinner);
    return { map, error: all.reduce((a, d, i) => a + Math.sqrt(d[map[i]!]!), 0) / points.length };
  };
  const first = judge(now);
  for (let round = 1; round <= rounds; round++) {
    points.forEach((p, k) => {
      const dist2 = somDistances(now, p);
      const winner = somWinner(dist2);
      const before = now;
      const moved = now.flatMap((_, i) => (Math.abs(i - winner) <= radius ? [i] : []));
      now = now.map((w, i): SomPoint => (moved.includes(i) ? [w[0] + rate * (p[0] - w[0]), w[1] + rate * (p[1] - w[1])] : w));
      const others = moved.filter((i) => i !== winner).map((i) => `N${i + 1}`);
      steps.push({
        round,
        point: k,
        rate,
        radius,
        dist2,
        winner,
        moved,
        before,
        after: now,
        note: `Round ${round}, point P${k + 1} ${somPair(p)}: N${winner + 1} is nearest (d² = ${four(dist2[winner]!)}). With η = ${four(rate)} it moves from ${somPair(before[winner]!)} to ${somPair(now[winner]!)}.${others.length ? ` ${others.length === 1 ? 'Its neighbour' : 'Its neighbours'} ${list(others)} ${others.length === 1 ? 'moves' : 'move'} too.` : ''}`,
      });
    });
    rate *= decay;
    radius = Math.max(0, radius - 1);
  }
  const last = judge(now);
  const used = new Set(last.map).size;
  const n = now.length;
  return {
    input,
    steps,
    final: now,
    firstMap: first.map,
    map: last.map,
    firstError: first.error,
    error: last.error,
    used,
    answer: `After ${rounds} round${rounds === 1 ? '' : 's'} the mean distance from a point to its neuron is ${four(last.error)}. At the start it was ${four(first.error)}. ${used} of ${n} neuron${n === 1 ? '' : 's'} ${used === 1 ? 'has' : 'have'} points.`,
  };
}

function parsePairs(text: string, what: string, max: number): { pairs?: SomPoint[]; error?: string } {
  const lines = text.replace(/−/g, '-').split(/[\n;]/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: `Type one ${what} per line, such as 2 5.` };
  if (lines.length > max) return { error: `Use at most ${max} ${what}s.` };
  const pairs: SomPoint[] = [];
  for (const l of lines) {
    const p = l.replace(/[()]/g, '').split(/[\s,]+/).filter(Boolean);
    if (p.length !== 2 || p.some((v) => !/^-?\d+(\.\d+)?$/.test(v))) return { error: `"${l}" is not a ${what}. Write two numbers, such as 2 5.` };
    const xy = p.map(Number) as SomPoint;
    if (xy.some((v) => Math.abs(v) > SOM_LIMITS.value)) return { error: `Use values from −${SOM_LIMITS.value} to ${SOM_LIMITS.value}.` };
    pairs.push(xy);
  }
  return { pairs };
}

export function parseSom(t: { neurons: string; points: string; rate: string; decay: string; radius: string; rounds: string }): { values?: SomInput; error?: string } {
  const num = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);
  const n = parsePairs(t.neurons, 'neuron', SOM_LIMITS.neurons);
  if (!n.pairs) return { error: n.error };
  if (n.pairs.length < 2) return { error: 'A map needs at least 2 neurons.' };
  const p = parsePairs(t.points, 'point', SOM_LIMITS.points);
  if (!p.pairs) return { error: p.error };
  const rate = num(t.rate);
  if (!(rate > 0 && rate <= 1)) return { error: 'The learning rate must be more than 0 and at most 1.' };
  const decay = num(t.decay);
  if (!(decay > 0 && decay <= 1)) return { error: 'The decay must be more than 0 and at most 1. Use 1 to keep the learning rate.' };
  const radius = num(t.radius);
  if (!Number.isInteger(radius) || radius >= n.pairs.length) return { error: `The radius must be a whole number from 0 to ${n.pairs.length - 1}.` };
  const rounds = num(t.rounds);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > SOM_LIMITS.rounds) return { error: `Use 1 to ${SOM_LIMITS.rounds} rounds.` };
  return { values: { neurons: n.pairs, points: p.pairs, rate, decay, radius, rounds } };
}
