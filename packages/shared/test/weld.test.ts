import { describe, expect, it } from 'vitest';
import { parseWeld, solveWeld } from '../src/weld';

const run = (...a: Parameters<typeof parseWeld>) => {
  const p = parseWeld(...a);
  if (!p.values) throw new Error(p.error);
  return solveWeld(p.values);
};

describe('Fillet welds', () => {
  it('splits the welds of an equal angle so there is no moment about its centroid', () => {
    const r = run('150', '6', '80', '28.4', '71.6', '12.5');
    expect(r.throat).toBeCloseTo(4.242, 6);
    expect(r.perMm).toBeCloseTo(339.36, 6);
    expect(r.total).toBeCloseTo(442.009, 2);
    expect(r.la).toBeCloseTo(316.48, 1);
    expect(r.lb).toBeCloseTo(125.53, 1);
    expect(r.answer).toBe('Weld A (28.4 mm from the centroid) 329 mm and weld B (71.6 mm) 138 mm: 442 mm of 6 mm fillet carries 150 kN.');
    expect(r.lines[3]).toBe('No moment about the centroid: la × 28.4 = lb × 71.6, so la = L × b/(a + b) = 316.5 mm and lb = L × a/(a + b) = 125.5 mm.');
    expect(r.lines[4]).toBe('Add 12.5 mm to each weld for the craters: lay 329 mm and 138 mm.');
  });

  it('a plate with two parallel welds needs equal halves (textbook: P = 1.414 s l τ)', () => {
    const r = run('60', '10', '56', '50', '50', '0');
    expect(r.la).toBeCloseTo(r.lb, 9);
    // Double parallel fillet: P = 2 × 0.707 s l τ for each length l.
    expect(1.414 * 10 * r.la * 56).toBeCloseTo(60000, 6);
    expect(r.lines[4]).toBe('No crater allowance is added, so lay the effective lengths.');
  });

  it('balances force and moment on random inputs', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const P = 10 + rnd() * 800;
      const s = 3 + Math.floor(rnd() * 15);
      const tau = 40 + rnd() * 100;
      const a = 10 + rnd() * 90;
      const b = 10 + rnd() * 150;
      const r = solveWeld({ P, s, tau, a, b, allow: 0 });
      expect(0.707 * s * tau * (r.la + r.lb)).toBeCloseTo(P * 1000, 6);
      expect(r.la * a - r.lb * b).toBeCloseTo(0, 6);
      // The weld nearer the centroid is the longer one.
      expect(a < b ? r.la > r.lb : r.la <= r.lb + 1e-9).toBe(true);
    }
  });

  it('clear mistakes', () => {
    expect(parseWeld('0', '6', '80', '28', '72', '0').error).toBe('Type the load P in kN, more than 0 and at most 5000.');
    expect(parseWeld('', '6', '80', '28', '72', '0').error).toBe('Type the load P in kN, more than 0 and at most 5000.');
    expect(parseWeld('100', '0.5', '80', '28', '72', '0').error).toBe('The weld size s is 1 to 50 mm.');
    expect(parseWeld('100', '6', 'x', '28', '72', '0').error).toBe('The allowable shear stress τ is 1 to 500 N/mm².');
    expect(parseWeld('100', '6', '80', '0', '72', '0').error).toBe('The distances a and b from the centroid are each 1 to 1000 mm.');
    expect(parseWeld('100', '6', '80', '28', '2000', '0').error).toBe('The distances a and b from the centroid are each 1 to 1000 mm.');
    expect(parseWeld('100', '6', '80', '28', '72', '-1').error).toBe('The end allowance is 0 to 50 mm for each weld.');
  });
});
