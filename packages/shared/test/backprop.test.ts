import { describe, expect, it } from 'vitest';
import { backpropForward, parseBackprop, solveBackprop, type BackpropInput, type BackpropUnit } from '../src/backprop';

const run = (x: string, t: string, h1: string, h2: string, o: string, eta: string) => {
  const r = parseBackprop(x, t, h1, h2, o, eta);
  if (!r.values) throw new Error(r.error);
  return solveBackprop(r.values);
};

describe('backpropagation: one step on a 2-2-1 sigmoid network', () => {
  it('the textbook example: x = (0.35, 0.9), target 0.5, η = 1', () => {
    const r = run('0.35 0.9', '0.5', '0.1 0.8 0', '0.4 0.6 0', '0.3 0.9 0', '1');
    expect(r.before.h[0]).toBeCloseTo(0.68027, 5);
    expect(r.before.h[1]).toBeCloseTo(0.66374, 5);
    expect(r.before.o).toBeCloseTo(0.690283, 5);
    expect(r.deltaO).toBeCloseTo(-0.040681, 5);
    expect(r.newOut[0]).toBeCloseTo(0.272326, 5); // the textbook, rounding as it goes, has 0.272392
    expect(r.newOut[1]).toBeCloseTo(0.872998, 5);
    expect(r.after.error).toBeLessThan(r.before.error);
    expect(r.answer).toBe('o = 0.6903 for target 0.5; δo = −0.04068. After one step the error falls from 0.0181 to 0.01492.');
    expect(r.steps[2]).toBe('Output delta: δo = (t − o)·o(1 − o) = (−0.1903) × 0.6903 × 0.3097 = −0.04068.');
  });

  it('updates match minus η times the numerical gradient of E for every weight (random networks)', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const w = () => Math.round((rnd() * 4 - 2) * 100) / 100;
    for (let t = 0; t < 200; t++) {
      const input: BackpropInput = {
        x: [w(), w()],
        target: Math.round(rnd() * 100) / 100,
        h1: [w(), w(), w()],
        h2: [w(), w(), w()],
        out: [w(), w(), w()],
        rate: Math.round((0.05 + rnd() * 2) * 100) / 100,
      };
      const r = solveBackprop(input);
      const E = (h1: BackpropUnit, h2: BackpropUnit, out: BackpropUnit) => backpropForward(input.x, h1, h2, out, input.target).error;
      const eps = 1e-6;
      const groups = [
        ['h1', input.h1, r.newH1],
        ['h2', input.h2, r.newH2],
        ['out', input.out, r.newOut],
      ] as const;
      for (const [name, old, upd] of groups) {
        for (let i = 0; i < 3; i++) {
          const plus = [...old] as BackpropUnit;
          const minus = [...old] as BackpropUnit;
          plus[i] = plus[i]! + eps;
          minus[i] = minus[i]! - eps;
          const pick = (u: BackpropUnit, which: string) => (which === name ? u : which === 'h1' ? input.h1 : which === 'h2' ? input.h2 : input.out);
          const grad = (E(pick(plus, 'h1'), pick(plus, 'h2'), pick(plus, 'out')) - E(pick(minus, 'h1'), pick(minus, 'h2'), pick(minus, 'out'))) / (2 * eps);
          expect(upd[i]! - old[i]!).toBeCloseTo(-input.rate * grad, 7);
        }
      }
      // A small enough step never raises the error.
      const small = solveBackprop({ ...input, rate: 0.01 });
      expect(small.after.error).toBeLessThanOrEqual(small.before.error + 1e-15);
    }
  });

  it('a perfect output changes nothing, and outputs stay inside (0, 1)', () => {
    const r = run('1 1', '0.5', '0 0 0', '0 0 0', '0 0 0', '1');
    expect(r.before.o).toBe(0.5);
    expect(r.deltaO).toBe(0);
    expect(r.newH1).toEqual([0, 0, 0]);
    expect(r.answer).toBe('o = 0.5 for target 0.5; δo = 0. After one step the error stays at 0.');
    const big = run('100 100', '1', '100 100 100', '-100 -100 -100', '100 100 100', '10');
    expect(big.before.o).toBeGreaterThan(0);
    expect(big.before.o).toBeLessThanOrEqual(1);
  });

  it('rejects bad input with friendly messages', () => {
    const ok = ['0.35 0.9', '0.5', '0.1 0.8 0', '0.4 0.6 0', '0.3 0.9 0', '1'] as const;
    const bad = (i: number, v: string) => {
      const a = [...ok] as string[];
      a[i] = v;
      return parseBackprop(a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!).error;
    };
    expect(bad(0, '0.35')).toBe('Type the two inputs x1 and x2, such as 0.35 0.9 (each between −100 and 100).');
    expect(bad(0, '0.35 abc')).toBe('Type the two inputs x1 and x2, such as 0.35 0.9 (each between −100 and 100).');
    expect(bad(1, '1.5')).toBe('The target must be between 0 and 1, because a sigmoid output never leaves that range.');
    expect(bad(1, '')).toBe('The target must be between 0 and 1, because a sigmoid output never leaves that range.');
    expect(bad(2, '0.1 0.8')).toBe('Type three numbers for h1: its two incoming weights, then its bias (0 if none).');
    expect(bad(3, '0.1 0.8 0 1')).toBe('Type three numbers for h2: its two incoming weights, then its bias (0 if none).');
    expect(bad(4, '0.3 0.9 500')).toBe('Type three numbers for the output unit: its two incoming weights, then its bias (0 if none).');
    expect(bad(5, '0')).toBe('The learning rate η must be more than 0 and at most 10.');
    expect(bad(5, '11')).toBe('The learning rate η must be more than 0 and at most 10.');
    expect(parseBackprop('−1, 2', '0', '1 2 3', '4 5 6', '7 8 9', '0.5').values).toEqual({ x: [-1, 2], target: 0, h1: [1, 2, 3], h2: [4, 5, 6], out: [7, 8, 9], rate: 0.5 });
  });
});
