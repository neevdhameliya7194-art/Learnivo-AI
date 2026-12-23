import { describe, expect, it } from 'vitest';
import { parseSom, solveSom, somWinner, type SomPoint } from '../src/kohonen';

const base = { neurons: '0 0\n10 0', points: '2 1\n8 2', rate: '0.5', decay: '0.5', radius: '0', rounds: '2' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseSom({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveSom(p.values);
};

describe('self-organising map', () => {
  it('two rounds worked by hand', () => {
    const r = run();
    // Round 1, η 0.5: N1 (0,0) → (1,0.5); N2 (10,0) → (9,1). Round 2, η 0.25: N1 → (1.25,0.625); N2 → (8.75,1.25).
    expect(r.steps.map((s) => s.winner)).toEqual([0, 1, 0, 1]);
    expect(r.steps[1]!.after).toEqual([[1, 0.5], [9, 1]]);
    expect(r.final).toEqual([[1.25, 0.625], [8.75, 1.25]]);
    expect(r.steps[0]!.dist2).toEqual([5, 65]);
    expect(r.steps[0]!.note).toBe('Round 1, point P1 (2, 1): N1 is nearest (d² = 5). With η = 0.5 it moves from (0, 0) to (1, 0.5).');
    // Distances at the end: √(0.75² + 0.375²) = 0.8385 and √(0.75² + 0.75²) = 1.0607.
    expect(r.answer).toBe('After 2 rounds the mean distance from a point to its neuron is 0.9496. At the start it was 2.532. 2 of 2 neurons have points.');
  });

  it('neighbours in the chain move too, and the radius shrinks', () => {
    const r = run({ neurons: '0 0\n1 0\n2 0\n3 0', points: '2 4', radius: '1', rounds: '3', decay: '1' });
    expect(r.steps.map((s) => s.moved)).toEqual([[1, 2, 3], [2], [2]]);
    expect(r.steps[0]!.note).toBe('Round 1, point P1 (2, 4): N3 is nearest (d² = 16). With η = 0.5 it moves from (2, 0) to (2, 2). Its neighbours N2 and N4 move too.');
    expect(r.final).toEqual([[0, 0], [1.5, 2], [2, 3.5], [2.5, 2]]);
    expect(r.answer).toContain('1 of 4 neurons has points.');
    expect(somWinner([4, 1, 1])).toBe(1);
    // Very close to the point the smaller distance still wins.
    expect(somWinner([4e-12, 1e-12])).toBe(1);
  });

  it('agrees with a separate calculation on random maps, and η = 1 puts the winner on the point', () => {
    let seed = 21;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const pair = (): SomPoint => [rnd(21) - 10, rnd(21) - 10];
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(7);
      const input = { neurons: Array.from({ length: n }, pair), points: Array.from({ length: 1 + rnd(10) }, pair), rate: (1 + rnd(10)) / 10, decay: (5 + rnd(6)) / 10, radius: rnd(n), rounds: 1 + rnd(10) };
      const r = solveSom(input);
      const x = input.neurons.map((p) => p[0]);
      const y = input.neurons.map((p) => p[1]);
      let k = 0;
      for (let e = 0; e < input.rounds; e++)
        for (const [a, b] of input.points) {
          // The winner is as near as the nearest neuron. (Neurons that meet in one place differ only by rounding.)
          const d = x.map((v, i) => Math.hypot(a - v, b - y[i]!));
          const best = r.steps[k]!.winner;
          expect(d[best]!).toBeLessThanOrEqual(Math.min(...d) + 1e-9);
          for (let i = 0; i < best; i++) expect(d[i]!).toBeGreaterThan(d[best]! - 1e-9);
          const eta = input.rate * input.decay ** e;
          const reach = Math.max(0, input.radius - e);
          for (let i = Math.max(0, best - reach); i <= Math.min(n - 1, best + reach); i++) {
            x[i] = (1 - eta) * x[i]! + eta * a;
            y[i] = (1 - eta) * y[i]! + eta * b;
          }
          const s = r.steps[k++]!;
          s.after.forEach((w, i) => {
            expect(w[0]).toBeCloseTo(x[i]!, 8);
            expect(w[1]).toBeCloseTo(y[i]!, 8);
          });
          if (eta === 1) expect(Math.hypot(s.after[best]![0] - a, s.after[best]![1] - b)).toBeLessThan(1e-12);
        }
      expect(r.steps).toHaveLength(k);
      const mean = input.points.reduce((s, [a, b]) => s + Math.min(...x.map((v, i) => Math.hypot(a - v, b - y[i]!))), 0) / input.points.length;
      expect(r.error).toBeCloseTo(mean, 7);
    }
  });

  it('clear mistakes', () => {
    const e = (o: Partial<typeof base>) => parseSom({ ...base, ...o }).error;
    expect(e({ neurons: '' })).toBe('Type one neuron per line, such as 2 5.');
    expect(e({ neurons: '1 1' })).toBe('A map needs at least 2 neurons.');
    expect(e({ neurons: '1 1\n'.repeat(9) })).toBe('Use at most 8 neurons.');
    expect(e({ points: '1' })).toBe('"1" is not a point. Write two numbers, such as 2 5.');
    expect(e({ points: '1 101' })).toBe('Use values from −100 to 100.');
    expect(e({ rate: '0' })).toBe('The learning rate must be more than 0 and at most 1.');
    expect(e({ decay: '2' })).toBe('The decay must be more than 0 and at most 1. Use 1 to keep the learning rate.');
    expect(e({ radius: '2' })).toBe('The radius must be a whole number from 0 to 1.');
    expect(e({ rounds: '11' })).toBe('Use 1 to 10 rounds.');
    expect(parseSom({ ...base, neurons: '(−1, 2.5); 3 4' }).values!.neurons).toEqual([[-1, 2.5], [3, 4]]);
  });
});
