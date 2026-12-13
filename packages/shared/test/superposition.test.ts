import { describe, expect, it } from 'vitest';
import { parseSuperposition, solveSuperposition } from '../src/superposition';

const run = (v1: string, r1: string, v2: string, r2: string, r3: string, is: string) => {
  const r = parseSuperposition(v1, r1, v2, r2, r3, is);
  if (!r.values) throw new Error(r.error);
  return solveSuperposition(r.values);
};

describe('Superposition theorem', () => {
  it('12 V and 6 V sources with 2, 3 and 6 Ω', () => {
    const r = run('12', '2', '6', '3', '6', '0');
    expect(r.cases.map((c) => c.key)).toEqual(['v1', 'v2']);
    expect(r.cases[0]!.va).toBeCloseTo(6, 12);
    expect(r.cases[0]!.i1).toBeCloseTo(3, 12);
    expect(r.cases[0]!.i2).toBeCloseTo(-2, 12);
    expect(r.cases[0]!.i3).toBeCloseTo(1, 12);
    expect(r.cases[1]!.va).toBeCloseTo(2, 12);
    expect(r.cases[1]!.i3).toBeCloseTo(1 / 3, 12);
    expect(r.total.va).toBeCloseTo(8, 12);
    expect(r.total.i3).toBeCloseTo(4 / 3, 12);
    expect(r.total.p3).toBeCloseTo(32 / 3, 12);
    expect(r.powerSum).toBeCloseTo(6 + 2 / 3, 12);
    expect(r.answer).toBe('I3 = 1.333 A down through R3 (V_A = 8 V): 1 A from V1 + 0.3333 A from V2. Power in R3 10.67 W.');
    expect(r.steps[0]).toBe('Nodal equation at A: V_A (1/R1 + 1/R2 + 1/R3) = V1/R1 + V2/R2 + Is, with 1/2 + 1/3 + 1/6 = 1 S.');
    expect(r.steps[1]).toBe('V1 alone (V2 shorted): V_A = 6 V, I1 = 3 A, I2 = −2 A, I3 = 1 A.');
    expect(r.steps[3]).toBe('Add the parts: I3 = 1 A + 0.3333 A = 1.333 A, and V_A = 8 V.');
    expect(r.steps[4]).toBe('Power in R3 = I3² R3 = 1.333² × 6 = 10.67 W. Adding the powers of each source alone would give 6.667 W, which is wrong: power is not linear.');
  });

  it('a current source is opened, not shorted, when it is switched off', () => {
    const r = run('10', '5', '0', '5', '10', '2');
    expect(r.cases.map((c) => c.key)).toEqual(['v1', 'is']);
    expect(r.steps[1]).toBe('V1 alone (Is opened): V_A = 4 V, I1 = 1.2 A, I2 = −0.8 A, I3 = 0.4 A.');
    expect(r.steps[2]).toBe('Is alone (V1 shorted): V_A = 4 V, I1 = −0.8 A, I2 = −0.8 A, I3 = 0.4 A.');
    expect(r.total.i3).toBeCloseTo(0.8, 12);
    // One source only: no power warning.
    const one = run('9', '3', '0', '6', '6', '0');
    expect(one.cases).toHaveLength(1);
    expect(one.steps[3]).toBe('Power in R3 = I3² R3 = 0.75² × 6 = 3.375 W.');
    expect(one.answer).toBe('I3 = 0.75 A down through R3 (V_A = 4.5 V): 0.75 A from V1. Power in R3 3.375 W.');
  });

  it('negative sources and the − sign in display text', () => {
    const r = run('−12', '2', '6', '3', '6', '0');
    expect(r.total.va).toBeCloseTo(-4, 12);
    expect(r.answer).toBe('I3 = −0.6667 A down through R3 (V_A = −4 V): −1 A from V1 + 0.3333 A from V2. Power in R3 2.667 W.');
  });

  it('negative parts are subtracted in the working', () => {
    const r = run('20', '4', '−12', '4', '2', '1');
    expect(r.steps[4]).toBe('Add the parts: I3 = 2.5 A − 1.5 A + 0.5 A = 1.5 A, and V_A = 3 V.');
    expect(r.answer).toBe('I3 = 1.5 A down through R3 (V_A = 3 V): 2.5 A from V1 − 1.5 A from V2 + 0.5 A from Is. Power in R3 4.5 W.');
  });

  it('random networks: the sum of the parts equals the whole, KCL holds, and mesh analysis agrees', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const v1 = Math.round((rnd() - 0.5) * 100);
      const v2 = Math.round((rnd() - 0.5) * 100);
      const is = t % 2 ? Math.round((rnd() - 0.5) * 20) : 0;
      const [r1, r2, r3] = [1 + rnd() * 99, 1 + rnd() * 99, 1 + rnd() * 99];
      if (v1 === 0 && v2 === 0 && is === 0) continue;
      const r = solveSuperposition({ v1, r1, v2, r2, r3, is });
      for (const k of ['va', 'i1', 'i2', 'i3'] as const) {
        expect(r.cases.reduce((a, c) => a + c[k], 0)).toBeCloseTo(r.total[k], 9);
      }
      for (const st of [...r.cases, r.total]) {
        const src = st.key === 'all' ? is : st.key === 'is' ? is : 0;
        expect(st.i1 + st.i2 + src).toBeCloseTo(st.i3, 9);
      }
      if (is === 0) {
        // Mesh currents Ia (left loop) and Ib (right loop) both flow down through R3.
        const a11 = r1 + r3;
        const a12 = r3;
        const a22 = r2 + r3;
        const det = a11 * a22 - a12 * a12;
        const ia = (v1 * a22 - a12 * v2) / det;
        const ib = (a11 * v2 - a12 * v1) / det;
        expect(r.total.i3).toBeCloseTo(ia + ib, 9);
        expect(r.total.i1).toBeCloseTo(ia, 9);
        expect(r.total.i2).toBeCloseTo(ib, 9);
      }
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseSuperposition('x', '2', '6', '3', '6', '0').error).toBe('V1 must be a number of volts between −10,000 and 10,000.');
    expect(parseSuperposition('12', '2', '20000', '3', '6', '0').error).toBe('V2 must be a number of volts between −10,000 and 10,000.');
    expect(parseSuperposition('12', '2', '6', '3', '6', '').error).toBe('Is must be a number of amperes between −1,000 and 1,000 (0 for no current source).');
    expect(parseSuperposition('12', '0', '6', '3', '6', '0').error).toBe('R1 must be more than 0 and at most 1,000,000 Ω.');
    expect(parseSuperposition('12', '2', '6', '-3', '6', '0').error).toBe('R2 must be more than 0 and at most 1,000,000 Ω.');
    expect(parseSuperposition('12', '2', '6', '3', '2e6', '0').error).toBe('R3 must be more than 0 and at most 1,000,000 Ω.');
    expect(parseSuperposition('0', '2', '0', '3', '6', '0').error).toBe('Switch on at least one source: every source is 0, so nothing flows.');
  });
});
