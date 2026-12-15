import { describe, expect, it } from 'vitest';
import { parseHelSpring, solveHelSpring, wahlFactor } from '../src/helspring';

const run = (...a: Parameters<typeof parseHelSpring>) => {
  const p = parseHelSpring(...a);
  if (!p.values) throw new Error(p.error);
  return solveHelSpring(p.values);
};

describe('Helical spring', () => {
  it('6 mm wire, 36 mm coil, 10 coils, 500 N: 265.8 MPa and 18 mm', () => {
    const r = run('6', '36', '10', '500', '80', '420');
    expect(r.C).toBe(6);
    expect(r.K).toBeCloseTo(1.2525, 4);
    expect(r.ks).toBeCloseTo(1.0833, 4);
    expect(r.tauNominal).toBeCloseTo(212.21, 2);
    expect(r.delta).toBeCloseTo(18, 9);
    expect(r.k).toBeCloseTo(27.778, 3);
    expect(r.energy).toBeCloseTo(4.5, 9);
    expect(r.solidLength).toBe(72);
    expect(r.freeLength).toBeCloseTo(92.7, 9);
    expect(r.safe).toBe(true);
    expect(r.answer).toBe('C = 36/6 = 6, Wahl factor K = 1.252. τ = K × 8WD/(πd³) = 1.252 × 212.2 = 265.8 MPa, within the allowable 420 MPa (factor of safety 1.58). Deflection δ = 8WD³n/(Gd⁴) = 18 mm, stiffness k = 27.78 N/mm, energy stored 4.5 J. With squared and ground ends: 12 coils in all, solid length 72 mm, free length 92.7 mm, pitch 8.427 mm.');
  });

  it('an overloaded spring reports the largest safe load', () => {
    const r = run('8', '40', '6', '3000', '80', '420');
    expect(r.safe).toBe(false);
    expect(r.maxLoad).toBeCloseTo(1611, 0);
    // At the largest safe load the stress equals the allowable stress.
    expect(solveHelSpring({ ...r.input, W: r.maxLoad }).tau).toBeCloseTo(420, 9);
    expect(r.answer).toContain('above the allowable 420 MPa, so the spring would fail: it can carry at most 1611 N.');
  });

  it('warns about very small and very large spring indexes', () => {
    expect(run('5', '12', '6', '1200', '80', '600').indexNote).toBe('An index below 4 is hard to coil and has high curvature stress.');
    expect(run('2', '30', '20', '20', '80', '400').indexNote).toBe('An index above 12 makes a floppy spring that tangles and buckles easily.');
    expect(run('4', '40', '12', '150', '80', '350').indexNote).toBe('');
    expect(run('2', '30', '20', '20', '80', '400').slenderness).toBeGreaterThan(4);
  });

  it('the Wahl factor falls towards 1 as the index grows and always exceeds Ks', () => {
    expect(wahlFactor(4)).toBeCloseTo(1.4038, 4);
    expect(wahlFactor(10)).toBeCloseTo(1.1448, 4);
    let prev = Infinity;
    for (let C = 2; C <= 30; C += 0.5) {
      const K = wahlFactor(C);
      expect(K).toBeLessThan(prev);
      expect(K).toBeGreaterThan(1 + 0.5 / C);
      prev = K;
    }
  });

  it('agrees with wire torsion energy and springs in series on random springs', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 300; t++) {
      const d = 0.5 + rnd() * 20;
      const D = d * (2 + rnd() * 18);
      const n = 1 + Math.floor(rnd() * 40);
      const W = 1 + rnd() * 5000;
      const G = 20 + rnd() * 70;
      const r = solveHelSpring({ d, D, n, W, G, tauAllow: 500 });
      // Wire in torsion: T = W·D/2 over length π·D·n, J = π·d⁴/32. U = T²L/(2GJ) and δ = 2U/W.
      const T = (W * D) / 2;
      const len = Math.PI * D * n;
      const J = (Math.PI * d ** 4) / 32;
      const U = (T * T * len) / (2 * G * 1000 * J);
      expect(r.delta).toBeCloseTo((2 * U) / W, 6);
      expect(r.energy).toBeCloseTo(U / 1000, 9);
      // Torsion shear at the wire surface, T·(d/2)/J, is the nominal stress.
      expect(r.tauNominal).toBeCloseTo((T * d) / 2 / J, 6);
      // Splitting the coils into two springs in series gives the same stiffness.
      const a = solveHelSpring({ d, D, n: n * 0.3, W, G, tauAllow: 500 }).k;
      const b = solveHelSpring({ d, D, n: n * 0.7, W, G, tauAllow: 500 }).k;
      expect((a * b) / (a + b) / r.k).toBeCloseTo(1, 9);
      expect(r.tau).toBeGreaterThan(r.tauDirect);
      expect(r.tauDirect).toBeGreaterThan(r.tauNominal);
      expect(r.safe).toBe(r.tau <= 500);
      expect(r.pitch * (r.totalCoils - 1)).toBeCloseTo(r.freeLength, 9);
    }
  });

  it('clear mistakes', () => {
    expect(parseHelSpring('0', '36', '10', '500', '80', '420').error).toBe('The wire diameter d is a number of millimetres, more than 0 and at most 100.');
    expect(parseHelSpring('x', '36', '10', '500', '80', '420').error).toBe('The wire diameter d is a number of millimetres, more than 0 and at most 100.');
    expect(parseHelSpring('6', '', '10', '500', '80', '420').error).toBe('The mean coil diameter D is a number of millimetres, more than 0 and at most 1000.');
    expect(parseHelSpring('6', '11', '10', '500', '80', '420').error).toBe('The mean coil diameter must be at least twice the wire diameter (spring index D/d of 2 or more).');
    expect(parseHelSpring('6', '36', '0.5', '500', '80', '420').error).toBe('The number of active coils is a number from 1 to 100.');
    expect(parseHelSpring('6', '36', '101', '500', '80', '420').error).toBe('The number of active coils is a number from 1 to 100.');
    expect(parseHelSpring('6', '36', '10', '-5', '80', '420').error).toBe('The load W is a number of newtons, more than 0 and at most 1000000.');
    expect(parseHelSpring('6', '36', '10', '500', '300', '420').error).toBe('The modulus of rigidity G is a number of GPa, more than 0 and at most 200.');
    expect(parseHelSpring('6', '36', '10', '500', '80', '0').error).toBe('The allowable shear stress is a number of MPa, more than 0 and at most 5000.');
    expect(parseHelSpring(' 6 ', '12', '8.5', '500.', '.8', '420').values).toEqual({ d: 6, D: 12, n: 8.5, W: 500, G: 0.8, tauAllow: 420 });
  });
});
