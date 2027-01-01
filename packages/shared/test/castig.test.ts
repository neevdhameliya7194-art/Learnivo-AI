import { describe, expect, it } from 'vitest';
import { castigMoment, castigShow, parseCastig, solveCastig, type CastigInput } from '../src/castig';

const run = (...a: Parameters<typeof parseCastig>) => {
  const p = parseCastig(...a);
  if (!p.values) throw new Error(p.error);
  return solveCastig(p.values);
};

/** Independent: integrate M/EI twice on a fine grid (trapezoid) and apply the support conditions. */
function doubleIntegration(inp: CastigInput, x0: number): number {
  const n = 20000;
  const h = inp.l / n;
  const ei = inp.e * inp.i;
  const slope = [0];
  const y = [0];
  for (let k = 1; k <= n; k++) {
    const a = castigMoment(inp, (k - 1) * h) / ei;
    const b = castigMoment(inp, k * h) / ei;
    slope.push(slope[k - 1]! + ((a + b) / 2) * h);
    y.push(y[k - 1]! + ((slope[k - 1]! + slope[k]!) / 2) * h);
  }
  const at = (x: number) => {
    const k = Math.min(n - 1, Math.floor(x / h));
    const t = x / h - k;
    return y[k]! * (1 - t) + y[k + 1]! * t;
  };
  // EI·y″ = M with y upward. Cantilever: y(0) = y′(0) = 0 already. Simply supported: add c·x so that y(L) = 0.
  const raw = at(x0);
  const yx = inp.beam === 'cantilever' ? raw : raw - (y[n]! * x0) / inp.l;
  return -yx; // downward positive
}

describe("Castigliano's theorem", () => {
  it('cantilever with a tip load: PL³/3EI, and δ = 2U/P', () => {
    const r = run('cantilever', '3', '200', '50', '10 at 3', '0', '3');
    const ei = 200 * 50;
    expect(r.ei).toBe(10000);
    expect(r.delta).toBeCloseTo((10 * 27) / (3 * ei), 12);
    expect(r.u).toBeCloseTo((100 * 27) / (6 * ei), 12);
    expect(r.delta).toBeCloseTo((2 * r.u) / 10, 12);
    expect(r.real).toBe(true);
    expect(r.rb).toBeCloseTo(30, 12);
    expect(r.answer).toBe('δ at x = 3 m is 9 mm down (EI = 10000 kN·m²; a real load acts there, so δ = ∂U/∂P). Strain energy U = 45 J.');
  });

  it('simply supported: centre load PL³/48EI and uniform load 5wL⁴/384EI', () => {
    const r = run('simply', '6', '200', '80', '20 at 3', '0', '3');
    const ei = 16000;
    expect(r.delta).toBeCloseTo((20 * 216) / (48 * ei), 12);
    expect(r.u).toBeCloseTo((400 * 216) / (96 * ei), 12);
    const u = run('simply', '6', '200', '80', '', '5', '3');
    expect(u.delta).toBeCloseTo((5 * 5 * 6 ** 4) / (384 * ei), 12);
    expect(u.real).toBe(false);
    expect(u.mMax).toBeCloseTo((5 * 36) / 8, 9);
    expect(u.xMmax).toBeCloseTo(3, 9);
  });

  it('point load off centre: Pa²b²/(3EIL) under the load', () => {
    const r = run('simply', '5', '210', '20', '12 at 2', '0', '2');
    expect(r.delta).toBeCloseTo((12 * 4 * 9) / (3 * 4200 * 5), 12);
    expect(r.ra).toBeCloseTo(7.2, 12);
    expect(r.rb).toBeCloseTo(4.8, 12);
  });

  it('cantilever with a uniform load: wL⁴/8EI at the tip, and mid-length by a dummy load', () => {
    const r = run('cantilever', '4', '200', '25', '', '2', '4');
    expect(r.delta).toBeCloseTo((2 * 256) / (8 * 5000), 12);
    // Elastic curve y = w x²(6L² − 4Lx + x²)/(24EI)
    const mid = run('cantilever', '4', '200', '25', '', '2', '2');
    expect(mid.delta).toBeCloseTo((2 * 4 * (96 - 32 + 4)) / (24 * 5000), 12);
  });

  it('agrees with double integration and Maxwell reciprocity on random beams', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 40; t++) {
      const beam = t % 2 ? 'simply' : 'cantilever';
      const l = 2 + Math.round(rnd() * 8);
      const loads = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ p: 1 + Math.round(rnd() * 30), a: Math.round(rnd() * l * 10) / 10 }));
      const w = rnd() < 0.5 ? 0 : Math.round(rnd() * 10);
      const x = Math.max(0.1, Math.min(l - (beam === 'simply' ? 0.1 : 0), Math.round(rnd() * l * 10) / 10));
      const inp: CastigInput = { beam, l, e: 200, i: 10 + Math.round(rnd() * 90), loads, w, x };
      const r = solveCastig(inp);
      expect(r.delta).toBeCloseTo(doubleIntegration(inp, x), 6);
      // Maxwell: deflection at x from a unit load at a equals deflection at a from a unit load at x.
      const a = loads[0]!.a;
      if (a > 0 && (beam === 'cantilever' || a < l)) {
        const d1 = solveCastig({ ...inp, loads: [{ p: 1, a }], w: 0, x }).delta;
        const d2 = solveCastig({ ...inp, loads: [{ p: 1, a: x }], w: 0, x: a }).delta;
        expect(d1).toBeCloseTo(d2, 12);
      }
    }
  });

  it('the shape is zero at the supports and matches δ at the point', () => {
    const r = run('simply', '8', '200', '40', '10 at 2, 15 at 6', '1', '4');
    expect(r.shape[0]!.d).toBe(0);
    expect(r.shape[40]!.d).toBe(0);
    expect(r.shape[20]!.d).toBeCloseTo(r.delta, 12);
    expect(castigShow(-0.001234)).toBe('−0.001234');
  });

  it('gives a friendly message for each mistake', () => {
    expect(parseCastig('fixed', '3', '200', '50', '10 at 3', '0', '3').error).toBe('Choose a cantilever or a simply supported beam.');
    expect(parseCastig('simply', '0', '200', '50', '10 at 3', '0', '3').error).toBe('The span L is from 0.1 to 100 m.');
    expect(parseCastig('simply', '6', '', '50', '10 at 3', '0', '3').error).toBe('E is from 0.1 to 1000 GPa (steel is about 200).');
    expect(parseCastig('simply', '6', '200', '0', '10 at 3', '0', '3').error).toBe('I is from 0.001 to 1000000 × 10⁶ mm⁴.');
    expect(parseCastig('simply', '6', '200', '50', '1 at 1, 1 at 1, 1 at 1, 1 at 1, 1 at 1, 1 at 1, 1 at 1', '0', '3').error).toBe('Use at most 6 point loads.');
    expect(parseCastig('simply', '6', '200', '50', '10 kN', '0', '3').error).toBe('"10 kN" should be a load and a place, such as 10 at 2 (kN at m).');
    expect(parseCastig('simply', '6', '200', '50', '-5 at 2', '0', '3').error).toBe('The load in "-5 at 2" must be more than 0 and at most 10000 kN.');
    expect(parseCastig('simply', '6', '200', '50', '5 at 7', '0', '3').error).toBe('The place in "5 at 7" must be on the beam, from 0 to 6 m.');
    expect(parseCastig('simply', '6', '200', '50', '5 at 2', '-1', '3').error).toBe('The uniform load w is from 0 to 1000 kN/m.');
    expect(parseCastig('simply', '6', '200', '50', '', '0', '3').error).toBe('Add at least one point load or a uniform load.');
    expect(parseCastig('simply', '6', '200', '50', '5 at 2', '0', '6').error).toBe('The point must lie between the supports: more than 0 and less than 6 m.');
    expect(parseCastig('cantilever', '6', '200', '50', '5 at 2', '0', '0').error).toBe('The point must be after the fixed end: more than 0 and at most 6 m.');
    expect(parseCastig('simply', '6', '200', '50', '5 kN at 2 m', '', '3').values?.loads).toEqual([{ p: 5, a: 2 }]);
  });
});
