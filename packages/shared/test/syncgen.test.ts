import { describe, expect, it } from 'vitest';
import { parseSyncGen, solveSyncGen, syncGenEmf } from '../src/syncgen';

const run = (...a: Parameters<typeof parseSyncGen>) => {
  const p = parseSyncGen(...a);
  if (!p.values) throw new Error(p.error);
  return solveSyncGen(p.values);
};

describe('alternator regulation by the EMF method', () => {
  it('textbook: 1600 kVA, 13.5 kV star, Ra 1.5 Ω, Xs 30 Ω at full load 0.8 lagging and leading', () => {
    const lag = run('3', '1600', '13500', '1.5', 'xs', '30', '', '', '0.8', 'lag', '1');
    expect(lag.v).toBeCloseTo(7794.2, 1);
    expect(lag.i).toBeCloseTo(68.43, 2);
    expect(lag.e).toBeCloseTo(9244.2, 1);
    expect(lag.reg).toBeCloseTo(18.6, 1);
    expect(lag.answer).toBe('E = 9244 V per phase (16010 V line), so the regulation at full load, 0.8 lagging is 18.6 % with load angle δ = 9.845°.');
    const lead = run('3', '1600', '13500', '1.5', 'xs', '30', '', '', '0.8', 'lead', '1');
    expect(lead.reg).toBeCloseTo(-11.99, 1);
    expect(lead.answer).toContain('0.8 leading is −11.99 %');
  });

  it('textbook: single-phase 50 kVA, 500 V, Zs from OC 450 V and SC 200 A', () => {
    const r = run('1', '50', '500', '0.2', 'test', '', '450', '200', '0.8', 'lag', '1');
    expect(r.zs).toBeCloseTo(2.25, 9);
    expect(r.xs).toBeCloseTo(Math.sqrt(2.25 ** 2 - 0.04), 9);
    expect(r.i).toBe(100);
    expect(r.reg).toBeCloseTo(34.3, 1);
    expect(r.steps[1]).toBe('Zs = 450 ÷ 200 = 2.25 Ω; Xs = √(Zs² − Ra²) = √(2.25² − 0.2²) = 2.241 Ω.');
  });

  it('matches the textbook magnitude formulas for random machines', () => {
    let seed = 5;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let k = 0; k < 200; k++) {
      const v = 100 + rnd() * 5000;
      const i = 1 + rnd() * 500;
      const ra = rnd() * 2;
      const xs = 0.1 + rnd() * 20;
      const pf = 0.05 + rnd() * 0.95;
      const s = Math.sqrt(1 - pf * pf);
      const lag = Math.sqrt((v * pf + i * ra) ** 2 + (v * s + i * xs) ** 2);
      const lead = Math.sqrt((v * pf + i * ra) ** 2 + (v * s - i * xs) ** 2);
      expect(syncGenEmf(v, i, ra, xs, Math.acos(pf)).e).toBeCloseTo(lag, 6);
      expect(syncGenEmf(v, i, ra, xs, -Math.acos(pf)).e).toBeCloseTo(lead, 6);
    }
  });

  it('regulation rises with load and from leading to lagging, and the zero-regulation pf gives E = V', () => {
    const half = run('3', '1600', '13500', '1.5', 'xs', '30', '', '', '0.8', 'lag', '0.5');
    const full = run('3', '1600', '13500', '1.5', 'xs', '30', '', '', '0.8', 'lag', '1');
    expect(half.reg).toBeLessThan(full.reg);
    expect(half.answer).toContain('at 0.5 × full load, 0.8 lagging');
    const regs = full.curve.map((p) => p.reg);
    for (let k = 1; k < regs.length; k++) expect(regs[k]!).toBeGreaterThan(regs[k - 1]!);
    expect(full.curve[4]).toMatchObject({ pf: 1, kind: 'unity' });
    expect(full.zeroPf).not.toBeNull();
    expect(syncGenEmf(full.v, full.i, 1.5, 30, -Math.acos(full.zeroPf!)).e).toBeCloseTo(full.v, 6);
    const unity = run('3', '1600', '13500', '1.5', 'xs', '30', '', '', '1', 'lead', '1');
    expect(unity.answer).toContain('at full load, unity power factor is');
    // A huge reactance drop can never be cancelled: E stays above V even at zero pf leading.
    const tiny = run('1', '10', '100', '5', 'xs', '0.1', '', '', '0.8', 'lag', '1');
    expect(tiny.zeroPf).toBeNull();
  });

  it('clear mistakes', () => {
    const ok = ['3', '1600', '13500', '1.5', 'xs', '30', '450', '200', '0.8', 'lag', '1'] as const;
    const bad = (k: number, v: string) => {
      const a = [...ok] as string[];
      a[k] = v;
      return parseSyncGen(...(a as Parameters<typeof parseSyncGen>)).error;
    };
    expect(bad(0, '2')).toBe('Choose a single-phase or a three-phase (star) alternator.');
    expect(bad(1, '0')).toBe('The rating must be above 0 and at most 1000000 kVA.');
    expect(bad(2, '')).toBe('The rated voltage must be above 0 and at most 1000000 V.');
    expect(bad(3, '−1')).toBe('The armature resistance must be from 0 to 100000 Ω per phase.');
    expect(bad(4, 'x')).toBe('Choose whether Xs is given or found from the open- and short-circuit tests.');
    expect(bad(5, '0')).toBe('The synchronous reactance must be above 0 and at most 100000 Ω per phase.');
    const t = (k: number, v: string) => {
      const a = [...ok] as string[];
      a[4] = 'test';
      a[k] = v;
      return parseSyncGen(...(a as Parameters<typeof parseSyncGen>)).error;
    };
    expect(t(6, '')).toBe('The open-circuit voltage must be above 0 and at most 1000000 V.');
    expect(t(7, '0')).toBe('The short-circuit current must be above 0 A.');
    expect(t(3, '5')).toBe('The synchronous impedance from the tests (1.299 Ω) must be larger than Ra, or no reactance is left.');
    expect(bad(8, '1.2')).toBe('The power factor must be above 0 and at most 1, such as 0.8.');
    expect(bad(9, 'unity')).toBe('Choose a lagging or a leading power factor.');
    expect(bad(10, '3')).toBe('The load must be above 0 and at most 2 times full load, such as 1 or 0.5.');
  });
});
