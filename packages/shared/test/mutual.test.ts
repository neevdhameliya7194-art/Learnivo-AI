import { describe, expect, it } from 'vitest';
import { MUTUAL_EXAMPLES, parseMutual, solveMutual, type MutualConn } from '../src/mutual';

const run = (...a: Parameters<typeof parseMutual>) => {
  const p = parseMutual(...a);
  if (!p.values) throw new Error(p.error);
  return solveMutual(p.values);
};

describe('Coupled coils and mutual inductance', () => {
  it('textbook pair: 50 mH and 200 mH with k = 0.4', () => {
    const e = MUTUAL_EXAMPLES[0];
    const r = run(e.L1, e.L2, e.k, e.I, e.conn);
    expect(r.M).toBeCloseTo(40, 10);
    expect(r.Mmax).toBeCloseTo(100, 10);
    expect(r.L.sa).toBeCloseTo(330, 10);
    expect(r.L.so).toBeCloseTo(170, 10);
    expect(r.L.pa).toBeCloseTo(8400 / 170, 10);
    expect(r.L.po).toBeCloseTo(8400 / 330, 10);
    expect(r.energy).toBeCloseTo(660, 10);
    expect(r.answer).toBe('M = 40 mH, so the series aiding pair acts as 330 mH and stores 660 mJ at 2 A.');
    // Two series tests give back M = (L_aiding − L_opposing)/4.
    expect((r.L.sa - r.L.so) / 4).toBeCloseTo(r.M, 10);
  });

  it('equal coils: parallel aiding is (L + M)/2 and perfect coupling has no 0/0', () => {
    const r = run('10', '10', '0.6', '3', 'pa');
    expect(r.L.pa).toBeCloseTo(8, 10);
    expect(r.L.po).toBeCloseTo(2, 10);
    expect(r.answer).toBe('M = 6 mH, so the parallel aiding pair acts as 8 mH and stores 36 mJ at 3 A.');
    const p = run('30', '30', '1', '1', 'pa');
    expect(p.L.pa).toBe(30);
    expect(p.L.so).toBe(0);
    expect(p.L.po).toBe(0);
    expect(p.steps[3]).toBe('Parallel aiding: L1 L2 − M² and L1 + L2 − 2M are both 0, because the coils are identical and perfectly coupled. They share the current equally, so L = (L1 + M)/2 = 30 mH.');
    // No coupling: plain series and parallel.
    const n = run('20', '30', '0', '1', 'po');
    expect(n.L.sa).toBe(50);
    expect(n.L.pa).toBeCloseTo(12, 10);
    expect(n.L.po).toBeCloseTo(12, 10);
  });

  it('on 400 random pairs the energy of the branch currents matches ½ L I², aiding is never below opposing', () => {
    let seed = 23;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const L1 = 1 + Math.round(rnd() * 500);
      const L2 = 1 + Math.round(rnd() * 500);
      const k = Math.round(rnd() * 99) / 100;
      const I = 0.5 + Math.round(rnd() * 40) / 4;
      for (const conn of ['sa', 'so', 'pa', 'po'] as MutualConn[]) {
        const r = run(String(L1), String(L2), String(k), String(I), conn);
        const m = (conn === 'sa' || conn === 'pa' ? 1 : -1) * r.M;
        let W: number;
        if (conn[0] === 's') W = 0.5 * L1 * I * I + 0.5 * L2 * I * I + m * I * I;
        else {
          // Same voltage across both coils: L1 i1 + m i2 = L2 i2 + m i1 with i1 + i2 = I.
          const i1 = ((L2 - m) * I) / (L1 + L2 - 2 * m);
          const i2 = I - i1;
          expect(L1 * i1 + m * i2).toBeCloseTo(L2 * i2 + m * i1, 6);
          W = 0.5 * L1 * i1 * i1 + 0.5 * L2 * i2 * i2 + m * i1 * i2;
        }
        expect(r.energy).toBeCloseTo(W, 6);
        expect(r.L.sa).toBeGreaterThanOrEqual(r.L.so);
        expect(r.L.pa).toBeGreaterThanOrEqual(r.L.po - 1e-9);
        expect(r.L.po).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseMutual('x', '10', '0.5', '1', 'sa').error).toBe('L1 must be a number.');
    expect(parseMutual('10', '', '0.5', '1', 'sa').error).toBe('L2 must be a number.');
    expect(parseMutual('0', '10', '0.5', '1', 'sa').error).toBe('L1 and L2 are positive inductances in mH, up to 1,000,000.');
    expect(parseMutual('10', '10', 'k', '1', 'sa').error).toBe('The coupling coefficient k must be a number.');
    expect(parseMutual('10', '10', '1.2', '1', 'sa').error).toBe('The coupling coefficient k is from 0 (no coupling) to 1 (every flux line links both coils).');
    expect(parseMutual('10', '10', '0.5', '?', 'sa').error).toBe('The current I must be a number.');
    expect(parseMutual('10', '10', '0.5', '−2', 'sa').error).toBe('The current I is from 0 to 1,000 A.');
    expect(parseMutual('10', '10', '0.5', '1', 'xx').error).toBe('Choose a connection: series aiding, series opposing, parallel aiding or parallel opposing.');
  });
});
