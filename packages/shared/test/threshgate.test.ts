import { describe, expect, it } from 'vitest';
import { findThreshold, parseThreshGate, solveThreshGate, THRESH_EXAMPLES, thresholdProof, threshRule, type ThreshMode } from '../src/threshgate';

const run = (mode: ThreshMode, n: string, w: string, t: string, on: string) => {
  const v = parseThreshGate(mode, n, w, t, on);
  if (!v.values) throw new Error(v.error);
  return solveThreshGate(v.values);
};
const rowsOf = (mask: number, n: number) => Array.from({ length: 2 ** n }, (_, r) => r).filter((r) => (mask >> r) & 1);

describe('Threshold gate', () => {
  it('majority of three fires for rows 3, 5, 6 and 7', () => {
    const r = run('gate', '3', '1 1 1', '2', '');
    expect(r.on).toEqual([3, 5, 6, 7]);
    expect(r).toMatchObject({ offMax: 1, onMin: 2, rule: 'A + B + C ≥ 2', answer: 'The output is 1 for rows 3, 5, 6, 7. The gate fires when A + B + C ≥ 2.' });
    expect(run('gate', '2', '-1 -1', '0', '').on).toEqual([0]); // NOR
    expect(run('gate', '2', '-1 -1', '-1', '').on).toEqual([0, 1, 2]); // NAND
  });

  it('exactly the known number of functions fit one gate: 14, 104 and 1882', () => {
    // Known counts of linearly separable functions of 2, 3 and 4 variables.
    for (const [n, count] of [[2, 14], [3, 104]] as const) {
      let fits = 0;
      for (let mask = 0; mask < 2 ** 2 ** n; mask++) {
        const on = rowsOf(mask, n);
        const g = findThreshold(n, on);
        const proof = thresholdProof(n, on);
        // Either a gate or a proof, never both and never neither.
        expect(g === null).toBe(proof !== null);
        if (g) {
          fits++;
          expect(solveThreshGate({ mode: 'gate', n, weights: g.weights, t: g.t, on: [] }).on).toEqual(on);
        } else {
          expect(proof!.on.every((r) => on.includes(r)) && proof!.off.every((r) => !on.includes(r))).toBe(true);
          const total = (p: [number, number]) => Array.from({ length: n }, (_, i) => ((p[0] >> i) & 1) + ((p[1] >> i) & 1));
          expect(total(proof!.on)).toEqual(total(proof!.off));
        }
      }
      expect(fits).toBe(count);
    }
    // For 4 variables the proof test alone is quick enough to run on all 65536 functions.
    let four = 0;
    for (let mask = 0; mask < 65536; mask++) if (!thresholdProof(4, rowsOf(mask, 4))) four++;
    expect(four).toBe(1882);
  }, 60000);

  it('weights up to 3 are enough for four inputs', () => {
    // Every gate with small weights is found again, with weights that are no larger in total.
    let seed = 3;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 60; i++) {
      const weights = Array.from({ length: 4 }, () => rnd(19) - 9);
      const on = solveThreshGate({ mode: 'gate', n: 4, weights, t: rnd(15) - 5, on: [] }).on;
      const g = findThreshold(4, on)!;
      expect(g).not.toBeNull();
      expect(solveThreshGate({ mode: 'gate', n: 4, weights: g.weights, t: g.t, on: [] }).on).toEqual(on);
      const size = (w: number[]) => w.reduce((s, v) => s + Math.abs(v), 0);
      expect(size(g.weights)).toBeLessThanOrEqual(size(weights));
    }
  });

  it('finds AB + AC + AD + BCD and refuses XOR with a proof', () => {
    const e = THRESH_EXAMPLES[3]!;
    expect(run('find', e.n, '', '', e.on).answer).toBe('One gate is enough: 2A + B + C + D ≥ 3, with weights 2, 1, 1, 1 and threshold 3.');
    const x = run('find', '2', '', '', '1 2');
    expect(x).toMatchObject({ gate: null, proof: { on: [1, 2], off: [0, 3] }, answer: 'No single threshold gate can make this function, whatever the weights.' });
  });

  it('constants and the rule in words', () => {
    expect(run('find', '3', '', '', '').answer).toBe('One gate is enough: 0 ≥ 1, with weights 0, 0, 0 and threshold 1.');
    expect(run('find', '2', '', '', '0 1 2 3').gate).toEqual({ weights: [0, 0], t: 0 });
    expect(run('gate', '2', '1 1', '5', '').answer).toBe('The output is never 1. The gate fires when A + B ≥ 5.');
    expect(run('gate', '2', '1 1', '0', '').answer).toBe('The output is always 1. The gate fires when A + B ≥ 0.');
    expect(run('gate', '2', '1 1', '2', '').answer).toContain('1 for row 3.');
    expect(threshRule([-1, 0, 3, -2], -1)).toBe('−A + 3C − 2D ≥ −1');
  });

  it('clear mistakes', () => {
    expect(parseThreshGate('gate', '', '1', '1', '').error).toBe('Give 2 to 4 weights, one for each input.');
    expect(parseThreshGate('gate', '', '1 1.5', '1', '').error).toBe('Weights are whole numbers from −9 to 9.');
    expect(parseThreshGate('gate', '', '1 1', 'x', '').error).toBe('The threshold is a whole number from −36 to 36.');
    expect(parseThreshGate('find', '5', '', '', '1').error).toBe('Use 2 to 4 inputs.');
    expect(parseThreshGate('find', '2', '', '', '4').error).toBe('Row numbers go from 0 to 3 with 2 inputs.');
  });
});
