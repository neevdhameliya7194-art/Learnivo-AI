import { describe, expect, it } from 'vitest';
import { leadLagAsymDb, leadLagAt, parseLeadLag, solveLeadLag, type LeadLagMode } from '../src/leadlag';

const run = (mode: LeadLagMode, a: string, b: string) => {
  const r = parseLeadLag(mode, a, b);
  if (!r.values) throw new Error(r.error);
  return solveLeadLag(r.values);
};

describe('Lead and lag compensators', () => {
  it('lead network T = 1, a = 0.1: 54.9° at √10 rad/s with +10 dB', () => {
    const r = run('analyse', '1', '0.1');
    expect(r.kind).toBe('lead');
    expect(r.phiM).toBeCloseTo(54.9032, 3);
    expect(r.wM).toBeCloseTo(Math.sqrt(10), 12);
    expect(r.dbM).toBeCloseTo(10, 12);
    expect(r.dbHigh).toBeCloseTo(20, 12);
    expect(r.zero).toBe(-1);
    expect(r.pole).toBeCloseTo(-10, 12);
    expect(r.answer).toBe('Lead network: up to 54.9° of phase lead at ωm = 3.162 rad/s, where the gain is +10 dB. Zero at −1, pole at −10.');
  });

  it('lag network T = 1, a = 10 mirrors the lead network', () => {
    const r = run('analyse', '1', '10');
    expect(r.kind).toBe('lag');
    expect(r.phiM).toBeCloseTo(-54.9032, 3);
    expect(r.wM).toBeCloseTo(1 / Math.sqrt(10), 12);
    expect(r.dbHigh).toBeCloseTo(-20, 12);
    expect(r.answer).toBe('Lag network: up to 54.9° of phase lag at ωm = 0.3162 rad/s; high frequencies are cut by 20 dB. Pole at −0.1, zero at −1.');
  });

  it('designs a 30° lead at 2 rad/s: a = 1/3 and T = 1/√3', () => {
    const r = run('design', '30', '2');
    expect(r.a).toBeCloseTo(1 / 3, 12);
    expect(r.T).toBeCloseTo(Math.sqrt(3) / 2, 12);
    expect(r.phiM).toBeCloseTo(30, 10);
    expect(r.wM).toBeCloseTo(2, 12);
  });

  it('agrees with the complex number (1 + jωT)/(1 + jωaT) and a brute-force search for the extreme phase', () => {
    let seed = 3;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 200; t++) {
      const T = 10 ** (rnd() * 4 - 2);
      const a = rnd() < 0.5 ? 0.02 + rnd() * 0.9 : 1.1 + rnd() * 40;
      const r = solveLeadLag({ mode: 'analyse', first: T, second: a });
      for (const { point: p } of r.table) {
        const re = (1 + a * T * T * p.w * p.w) / (1 + (a * T * p.w) ** 2);
        const im = (p.w * T * (1 - a)) / (1 + (a * T * p.w) ** 2);
        expect(p.db).toBeCloseTo(20 * Math.log10(Math.hypot(re, im)), 9);
        expect(p.phase).toBeCloseTo((Math.atan2(im, re) * 180) / Math.PI, 9);
      }
      let best = 0;
      let bestW = 0;
      for (let k = 0; k <= 4000; k++) {
        const w = (r.wM / 100) * 10 ** (k / 1000);
        const ph = leadLagAt(T, a, w).phase;
        if (Math.abs(ph) > Math.abs(best)) [best, bestW] = [ph, w];
      }
      expect(best).toBeCloseTo(r.phiM, 4);
      expect(Math.abs(Math.log10(bestW / r.wM))).toBeLessThan(0.002);
      expect(leadLagAt(T, a, r.wM).db).toBeCloseTo(r.dbM, 9);
      // Design reproduces any lead network.
      if (a < 1 && r.phiM >= 1 && r.phiM <= 75) {
        const d = solveLeadLag({ mode: 'design', first: r.phiM, second: r.wM });
        expect(d.a).toBeCloseTo(a, 9);
        expect(d.T / T).toBeCloseTo(1, 9);
      }
    }
  });

  it('straight-line magnitude: 0 dB, a slope between the corners, then −20·log10(a)', () => {
    expect(leadLagAsymDb(1, 0.1, 0.5)).toBe(0);
    expect(leadLagAsymDb(1, 0.1, Math.sqrt(10))).toBeCloseTo(10, 12);
    expect(leadLagAsymDb(1, 0.1, 100)).toBeCloseTo(20, 12);
    expect(leadLagAsymDb(1, 10, 1)).toBeCloseTo(-20, 12);
    expect(leadLagAsymDb(1, 10, 0.01)).toBe(0);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseLeadLag('analyse', '', '0.1').error).toBe('Enter the time constant T in seconds, such as 1.');
    expect(parseLeadLag('analyse', '0', '0.1').error).toBe('T must be between 0.000001 s and 1,000,000 s.');
    expect(parseLeadLag('analyse', '1', 'x').error).toBe('Enter a as a number: below 1 for a lead network, above 1 for a lag network.');
    expect(parseLeadLag('analyse', '1', '1').error).toBe('a = 1 makes the network a plain wire: choose a below 1 (lead) or above 1 (lag).');
    expect(parseLeadLag('analyse', '1', '−2').error).toBe('a must be between 0.001 and 1000.');
    expect(parseLeadLag('analyse', '1', '2000').error).toBe('a must be between 0.001 and 1000.');
    expect(parseLeadLag('design', '', '2').error).toBe('Enter the phase lead wanted, in degrees, such as 40.');
    expect(parseLeadLag('design', '80', '2').error).toBe('The phase lead must be between 1° and 75°; for more, use two lead stages.');
    expect(parseLeadLag('design', '0.5', '2').error).toBe('The phase lead must be between 1° and 75°; for more, use two lead stages.');
    expect(parseLeadLag('design', '30', '').error).toBe('Enter the frequency ωm in rad/s where the lead is wanted, such as 5.');
    expect(parseLeadLag('design', '30', '0').error).toBe('ωm must be above 0 and at most 1,000,000 rad/s.');
  });
});
