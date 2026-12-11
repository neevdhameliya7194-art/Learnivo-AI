import { describe, expect, it } from 'vitest';
import { deltaToStar, parseStarDelta, showSd, solveStarDelta, starToDelta, type SdMode } from '../src/stardelta';

const run = (mode: SdMode, r: string[], v = '') => solveStarDelta(parseStarDelta(mode, r, v).values!);

/** Nodal analysis of the bridge with B at 0 V: two equations in V_C and V_D, solved by Cramer's rule. */
function nodal(r1: number, r2: number, r3: number, r4: number, r5: number, v: number) {
  const g = (x: number) => 1 / x;
  // C: (V − Vc)g1 = Vc g3 + (Vc − Vd)g5 ;  D: (V − Vd)g2 = Vd g4 + (Vd − Vc)g5
  const a11 = g(r1) + g(r3) + g(r5);
  const a12 = -g(r5);
  const a22 = g(r2) + g(r4) + g(r5);
  const b1 = v * g(r1);
  const b2 = v * g(r2);
  const det = a11 * a22 - a12 * a12;
  const vc = (b1 * a22 - a12 * b2) / det;
  const vd = (a11 * b2 - a12 * b1) / det;
  const total = (v - vc) / r1 + (v - vd) / r2;
  return { vc, vd, total, req: v / total, i5: (vc - vd) / r5 };
}

describe('star–delta transformation', () => {
  it('delta to star (textbook values)', () => {
    const r = run('d2y', ['10', '20', '30']);
    expect(r.out[0]).toBeCloseTo(5, 12);
    expect(r.out[1]).toBeCloseTo(10 / 3, 12);
    expect(r.out[2]).toBeCloseTo(10, 12);
    expect(r.answer).toBe('Star: Ra = 5 Ω, Rb = 3.333 Ω, Rc = 10 Ω');
    expect(r.steps[2]).toBe('Ra = Rab·Rca/ΣR = 10 × 30/60 = 5 Ω.');
  });
  it('star to delta, and the round trip returns the start', () => {
    const r = run('y2d', ['5', '3.333333333', '10']);
    expect(r.out[0]).toBeCloseTo(10, 6);
    expect(r.out[1]).toBeCloseTo(20, 6);
    expect(r.out[2]).toBeCloseTo(30, 6);
    const e = run('y2d', ['10', '10', '10']);
    expect(e.answer).toBe('Delta: Rab = 30 Ω, Rbc = 30 Ω, Rca = 30 Ω');
    expect(deltaToStar(30, 30, 30)).toEqual([10, 10, 10]);
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 1000 + 0.5;
    for (let k = 0; k < 200; k++) {
      const [a, b, c] = [rnd(), rnd(), rnd()];
      const [x, y, z] = deltaToStar(...starToDelta(a, b, c));
      expect(x).toBeCloseTo(a, 8);
      expect(y).toBeCloseTo(b, 8);
      expect(z).toBeCloseTo(c, 8);
      // The resistance between any two terminals (third open) is the same either way.
      const [ab, bc, ca] = starToDelta(a, b, c);
      expect((ab * (bc + ca)) / (ab + bc + ca)).toBeCloseTo(a + b, 8);
    }
  });
  it('an unbalanced bridge matches nodal analysis (independent check)', () => {
    const r = run('bridge', ['10', '20', '30', '40', '50'], '12');
    const o = nodal(10, 20, 30, 40, 50, 12);
    expect(r.bridge!.req).toBeCloseTo(o.req, 10);
    expect(r.bridge!.vc).toBeCloseTo(o.vc, 10);
    expect(r.bridge!.vd).toBeCloseTo(o.vd, 10);
    expect(r.bridge!.currents[4]).toBeCloseTo(o.i5, 12);
    expect(r.bridge!.balanced).toBe(false);
    let seed = 9;
    const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 200 + 1;
    for (let k = 0; k < 300; k++) {
      const rs = [rnd(), rnd(), rnd(), rnd(), rnd()].map((x) => Math.round(x * 10) / 10) as [number, number, number, number, number];
      const v = Math.round(rnd());
      const s = solveStarDelta({ mode: 'bridge', r: rs, volts: v });
      const o2 = nodal(...rs, v);
      expect(s.bridge!.req).toBeCloseTo(o2.req, 8);
      expect(s.bridge!.currents[4]).toBeCloseTo(o2.i5, 9);
      // Kirchhoff's current law at C and D.
      const [i1, i2, i3, i4, i5] = s.bridge!.currents as [number, number, number, number, number];
      expect(i1 - i3 - i5).toBeCloseTo(0, 9);
      expect(i2 - i4 + i5).toBeCloseTo(0, 9);
    }
  });
  it('a balanced bridge carries nothing in R5', () => {
    const r = run('bridge', ['10', '20', '30', '60', '25'], '9');
    expect(r.bridge!.balanced).toBe(true);
    expect(r.bridge!.currents[4]).toBeCloseTo(0, 12);
    // Same as removing R5: (10 + 30) ∥ (20 + 60) = 26.67 Ω.
    expect(r.bridge!.req).toBeCloseTo((40 * 80) / 120, 10);
    expect(r.steps[0]).toBe('Balance check: R1·R4 = 600 and R2·R3 = 600, equal, so the bridge is balanced and no current flows in R5.');
  });
  it('formats numbers', () => {
    expect(showSd(1e-15)).toBe('0');
    expect(showSd(-0.12345)).toBe('−0.1235');
  });
  it('every error message', () => {
    expect(parseStarDelta('d2y', ['10', 'x', '30'], '').error).toBe('Type Rbc in ohms as a positive number, like 10.');
    expect(parseStarDelta('y2d', ['0', '1', '1'], '').error).toBe('Type Ra in ohms as a positive number, like 10.');
    expect(parseStarDelta('bridge', ['1', '1', '1', '1', '2e10'], '').error).toBe('Type R5 in ohms as a positive number, like 10.');
    expect(parseStarDelta('bridge', ['1', '1', '1', '1', '2000000000'], '').error).toBe('Use R5 of at most 1,000,000,000 Ω.');
    expect(parseStarDelta('bridge', ['1', '1', '1', '1', '1'], 'abc').error).toBe('Type the supply voltage in volts as a number, like 12 (or leave it empty).');
    expect(parseStarDelta('bridge', ['1', '1', '1', '1', '1'], '2000000').error).toBe('Use a supply of at most 1,000,000 V.');
    expect(parseStarDelta('bridge', ['1', '1', '1', '1', '1'], '').values!.volts).toBe(0);
    expect(parseStarDelta('d2y', ['1', '1', '1'], 'abc').error).toBeUndefined();
  });
});
