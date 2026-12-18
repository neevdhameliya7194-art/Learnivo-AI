import { describe, expect, it } from 'vitest';
import { fmtSettling, parseSettling, settlingCd, settlingDrag, solveSettling } from '../src/settling';

const run = (...a: Parameters<typeof parseSettling>) => {
  const p = parseSettling(...a);
  if (!p.values) throw new Error(p.error);
  return solveSettling(p.values);
};

describe('Falling sphere: Stokes law and terminal velocity', () => {
  it('a steel ball in glycerine obeys Stokes law', () => {
    const r = run('2', '7800', '1260', '1.41');
    const vS = (6540 * 9.81 * 0.002 ** 2) / (18 * 1.41);
    expect(r.vStokes).toBeCloseTo(vS, 12);
    expect(r.stokesValid).toBe(true);
    expect(r.regime).toBe('Stokes');
    // At Re ≈ 0.02 the Schiller–Naumann correction is under 1%.
    expect(r.v / r.vStokes).toBeGreaterThan(0.99);
    expect(r.v).toBeLessThan(r.vStokes);
    expect(r.answer).toBe(
      "Stokes' law gives v = (ρs − ρf)·g·d²/(18μ) = 0.01011 m/s at Re = 0.01807, inside its range (Re below about 1). With the drag curve Cd = 24/Re·(1 + 0.15·Re^0.687) it falls at 0.01002 m/s (Re = 0.0179, Cd = 1353, Stokes range).",
    );
  });

  it('a raindrop in air is far outside Stokes law and lands in Newton’s range or near it', () => {
    const r = run('1', '1000', '1.2', '1.8e-5');
    expect(r.stokesValid).toBe(false);
    expect(r.vStokes).toBeGreaterThan(25);
    expect(r.v).toBeGreaterThan(3);
    expect(r.v).toBeLessThan(5);
    expect(r.answer).toContain('far outside its range');
  });

  it('a large steel ball in water uses Cd = 0.44 and matches the Newton formula', () => {
    const r = run('20', '7800', '1000', '0.001');
    expect(r.regime).toBe('Newton');
    const vN = Math.sqrt((4 * 9.81 * 0.02 * 6800) / (3 * 0.44 * 1000));
    expect(r.v).toBeCloseTo(vN, 9);
    expect(r.cd).toBe(0.44);
  });

  it('a light sphere rises at the same speed a heavy one with the same density gap would fall', () => {
    const up = run('1', '500', '1000', '0.05');
    const down = run('1', '1500', '1000', '0.05');
    expect(up.rises).toBe(true);
    expect(down.rises).toBe(false);
    expect(up.v).toBeCloseTo(down.v, 12);
    expect(up.answer).toContain('it rises at');
  });

  it('at the terminal speed drag balances the net weight, and the speed grows with the diameter', () => {
    let prev = 0;
    for (const d of [0.01, 0.05, 0.2, 1, 3, 10, 30]) {
      const r = run(String(d), '2650', '1000', '0.001');
      expect(settlingDrag(r.input, r.v) / r.weight).toBeCloseTo(1, 9);
      expect(r.v).toBeGreaterThan(prev);
      expect(r.v).toBeLessThanOrEqual(r.vStokes * (1 + 1e-12));
      prev = r.v;
    }
  });

  it('the drag curve meets Stokes at small Re and is almost continuous at Re = 1000', () => {
    expect(settlingCd(1e-4) * 1e-4).toBeCloseTo(24, 1);
    expect(settlingCd(999.999)).toBeCloseTo(0.44, 2);
    expect(settlingCd(5000)).toBe(0.44);
  });

  it('rejects every kind of mistake with a friendly message', () => {
    expect(parseSettling('0', '7800', '1000', '0.001').error).toBe('The diameter is a number of millimetres, more than 0 and at most 1000.');
    expect(parseSettling('2', 'heavy', '1000', '0.001').error).toBe("The sphere's density is a number of kg/m³, more than 0 and at most 25000.");
    expect(parseSettling('2', '7800', '0', '0.001').error).toBe("The fluid's density is a number of kg/m³, more than 0 and at most 25000.");
    expect(parseSettling('2', '1000', '1000', '0.001').error).toBe('The sphere and the fluid have the same density, so the sphere neither sinks nor rises: there is no terminal velocity.');
    expect(parseSettling('2', '7800', '1000', '-1').error).toBe('The viscosity is a number of Pa·s, more than 0 and at most 1000 (water is about 0.001, air 0.000018 or 1.8e-5).');
    expect(parseSettling('500', '20000', '1.2', '1.8e-5').error).toMatch(/^This sphere would reach Re = .*, past about 200 000 where the drag crisis sets in\./);
  });

  it('formats with 4 significant figures and exponents for tiny values', () => {
    expect(fmtSettling(0.000012346)).toBe('1.235e−5');
    expect(fmtSettling(-2.5)).toBe('−2.5');
    expect(fmtSettling(1355.04)).toBe('1355');
  });
});
