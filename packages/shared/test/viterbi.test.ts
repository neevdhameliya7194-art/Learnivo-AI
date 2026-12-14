import { describe, expect, it } from 'vitest';
import { parseHmm, showHmm, solveHmm, type HmmInput } from '../src/viterbi';

const run = (...a: Parameters<typeof parseHmm>) => {
  const p = parseHmm(...a);
  if (!p.values) throw new Error(p.error);
  return solveHmm(p.values);
};

/** Every state sequence: the largest joint probability (first in order on ties) and the sum. */
function brute(m: HmmInput) {
  const n = m.states.length;
  const T = m.obs.length;
  let best = -1;
  let bestPath: number[] = [];
  let sum = 0;
  for (let code = 0; code < n ** T; code++) {
    const path = Array.from({ length: T }, (_, t) => Math.floor(code / n ** (T - 1 - t)) % n);
    let p = m.start[path[0]!]! * m.emit[path[0]!]![m.obs[0]!]!;
    for (let t = 1; t < T; t++) p *= m.trans[path[t - 1]!]![path[t]!]! * m.emit[path[t]!]![m.obs[t]!]!;
    sum += p;
    if (p > best) {
      best = p;
      bestPath = path;
    }
  }
  return { best, bestPath, sum };
}

describe('Viterbi decoding', () => {
  it('ice cream: hot and cold days from 3 1 3 ice creams', () => {
    const r = run('Hot Cold', '1 2 3', '0.8 0.2', '0.6 0.4\n0.5 0.5', '0.2 0.4 0.4\n0.5 0.4 0.1', '3 1 3');
    expect(r.cells.map((row) => row.map((c) => c.delta))).toEqual([
      [0.32000000000000006, 0.020000000000000004],
      [expect.closeTo(0.0384, 12), expect.closeTo(0.064, 12)],
      [expect.closeTo(0.0128, 12), expect.closeTo(0.0032, 12)],
    ]);
    expect(r.path).toEqual([0, 1, 0]);
    expect(r.best).toBeCloseTo(0.0128, 12);
    expect(r.total).toBeCloseTo(0.028562, 12);
    expect(r.answer).toBe('Most likely hidden states: Hot → Cold → Hot, with probability 0.0128 (P(observations) = 0.02856).');
    expect(r.lines[0]).toBe('t = 1 (3), δ(Hot) = 0.8 × 0.4 = 0.32');
    expect(r.lines[2]).toBe('t = 2 (1), δ(Hot) = max(0.32 × 0.6, 0.02 × 0.5) × 0.2 = 0.0384, from Hot');
    expect(r.lines[4]).toBe('t = 3 (3), δ(Hot) = max(0.0384 × 0.6, 0.064 × 0.5) × 0.4 = 0.0128, from Cold');
    expect(r.lines[6]).toBe('Largest δ at t = 3: Hot (0.0128). Follow the back pointers: Hot ← Cold ← Hot');
    expect(r.lines[7]).toBe('Forward algorithm: P(observations) = 0.0235 + 0.005066 = 0.02856');
    expect(r.lines[8]).toBe('The best path carries 44.81% of that probability');
  });

  it('healthy or fever from normal, cold, dizzy', () => {
    const r = run('Healthy Fever', 'normal cold dizzy', '0.6 0.4', '0.7 0.3\n0.4 0.6', '0.5 0.4 0.1\n0.1 0.3 0.6', 'normal cold dizzy');
    expect(r.path.map((s) => r.input.states[s])).toEqual(['Healthy', 'Healthy', 'Fever']);
    expect(r.best).toBeCloseTo(0.01512, 12);
    expect(r.answer).toBe('Most likely hidden states: Healthy → Healthy → Fever, with probability 0.01512 (P(observations) = 0.03628).');
  });

  it('one observation, case-insensitive symbols and ties going to the first state', () => {
    const one = run('A B', 'x y', '0.5 0.5', '0.5 0.5\n0.5 0.5', '0.5 0.5\n0.5 0.5', 'X');
    expect(one.path).toEqual([0]);
    expect(one.best).toBe(0.25);
    expect(one.total).toBe(0.5);
    expect(one.lines.at(-1)).toBe('The best path carries 50% of that probability');
  });

  it('random models: Viterbi and forward match every path checked one by one', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const dist = (k: number) => {
      const w = Array.from({ length: k }, () => 0.05 + rnd());
      const s = w.reduce((a, x) => a + x, 0);
      const p = w.map((x) => x / s);
      return p;
    };
    for (let trial = 0; trial < 150; trial++) {
      const n = 2 + Math.floor(rnd() * 3);
      const k = 2 + Math.floor(rnd() * 3);
      const T = 1 + Math.floor(rnd() * 6);
      const m: HmmInput = {
        states: Array.from({ length: n }, (_, i) => `S${i}`),
        symbols: Array.from({ length: k }, (_, i) => `o${i}`),
        start: dist(n),
        trans: Array.from({ length: n }, () => dist(n)),
        emit: Array.from({ length: n }, () => dist(k)),
        obs: Array.from({ length: T }, () => Math.floor(rnd() * k)),
      };
      const r = solveHmm(m);
      const b = brute(m);
      expect(r.best).toBeCloseTo(b.best, 14);
      expect(r.total).toBeCloseTo(b.sum, 14);
      // The decoded path really has the largest probability (on exact ties any best path will do).
      const joint = (path: number[]) => path.reduce((a, s, t) => a * (t ? m.trans[path[t - 1]!]![s]! : m.start[s]!) * m.emit[s]![m.obs[t]!]!, 1);
      expect(joint(r.path)).toBeCloseTo(b.best, 14);
    }
  });

  it('shows tiny probabilities as powers of ten', () => {
    expect(showHmm(0)).toBe('0');
    expect(showHmm(0.000001234)).toBe('0.000001234');
    expect(showHmm(1.2345e-8)).toBe('1.235 × 10⁻⁸');
    expect(showHmm(0.333333)).toBe('0.3333');
  });

  it('clear mistakes', () => {
    const ok = ['Hot Cold', '1 2 3', '0.8 0.2', '0.6 0.4\n0.5 0.5', '0.2 0.4 0.4\n0.5 0.4 0.1', '3 1 3'] as const;
    const w = (i: number, v: string) => parseHmm(...(ok.map((x, j) => (j === i ? v : x)) as unknown as Parameters<typeof parseHmm>)).error;
    expect(w(0, 'Hot')).toBe('Name 2 to 4 hidden states, such as Hot Cold.');
    expect(w(0, 'A B C D E')).toBe('Name 2 to 4 hidden states, such as Hot Cold.');
    expect(w(1, '1')).toBe('Name 2 to 6 observable symbols, such as 1 2 3.');
    expect(w(0, 'Hot Freezingly-cold')).toBe('Keep each name to 12 characters.');
    expect(w(0, 'Hot hot')).toBe('Each state needs a different name.');
    expect(w(1, '1 2 2')).toBe('Each symbol needs a different name.');
    expect(w(2, '1')).toBe('Give 2 start probabilities, one for each state.');
    expect(w(2, '0.8 0.3')).toBe('The start probabilities must add up to 1.');
    expect(w(2, '1.5 -0.5')).toBe('The start probabilities: use probabilities from 0 to 1, such as 0.7.');
    expect(w(3, '0.6 0.4')).toBe('Give one transition row for each of the 2 states.');
    expect(w(3, '0.6 0.4\n0.5')).toBe('The transition row for Cold needs 2 numbers.');
    expect(w(3, '0.6 0.5\n0.5 0.5')).toBe('The transition row for Hot must add up to 1.');
    expect(w(4, '0.2 0.4 0.4\n0.5 0.4 x')).toBe('The emission row for Cold: use probabilities from 0 to 1, such as 0.7.');
    expect(w(5, '')).toBe('Type the observations, such as 3 1 3.');
    expect(w(5, '1 2 3 1 2 3 1 2 3')).toBe('Use at most 8 observations.');
    expect(w(5, '3 4')).toBe('"4" is not one of the symbols (1, 2, 3).');
    expect(parseHmm('A B', 'x y', '1 0', '1 0\n0 1', '1 0\n0 1', 'y').error).toBe('No state path can produce these observations: every path has probability 0.');
  });
});
