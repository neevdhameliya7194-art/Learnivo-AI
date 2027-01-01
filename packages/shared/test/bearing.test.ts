import { describe, expect, it } from 'vitest';
import { BEARING_A1, bearingL10, parseBearing, solveBearing } from '../src/bearing';

const run = (...a: Parameters<typeof parseBearing>) => {
  const p = parseBearing(...a);
  if (!p.values) throw new Error(p.error);
  return solveBearing(p.values);
};

describe('Rolling bearing life', () => {
  it('a ball bearing under a radial load: (35.1/5)³ = 345.9 million revolutions', () => {
    const r = run('ball', '35.1', '5', '0', '1', '0', '1000', '90', '5000');
    expect(r.P).toBe(5);
    expect(r.L10).toBeCloseTo(345.948, 3);
    expect(r.L10h).toBeCloseTo(5765.8, 1);
    expect(r.Lh).toBe(r.L10h);
    expect(r.ok).toBe(true);
    expect(r.doubling).toBe(8);
    expect(r.answer).toBe('P = X·Fr = 1 × 5 = 5 kN. L10 = (C/P)^3 = (35.1/5)^3 = 345.9 million revolutions, or 5766 hours at 1000 rpm. This meets the required 5000 hours (it needs C of at least 33.47 kN).');
  });

  it('a combined radial and axial load', () => {
    const r = run('ball', '30.7', '4', '1.5', '0.56', '1.6', '1440', '90', '3000');
    expect(r.radialPart).toBeCloseTo(2.24, 9);
    expect(r.axialPart).toBeCloseTo(2.4, 9);
    expect(r.P).toBeCloseTo(4.64, 9);
    expect(r.answer).toBe('P = X·Fr + Y·Fa = 0.56 × 4 + 1.6 × 1.5 = 4.64 kN. L10 = (C/P)^3 = (30.7/4.64)^3 = 289.6 million revolutions, or 3352 hours at 1440 rpm. This meets the required 3000 hours (it needs C of at least 29.58 kN).');
  });

  it('a roller bearing uses the exponent 10/3 and reports the C and load it needs', () => {
    const r = run('roller', '60', '8', '0', '1', '0', '750', '90', '20000');
    expect(r.p).toBeCloseTo(10 / 3, 12);
    expect(r.L10).toBeCloseTo(7.5 ** (10 / 3), 9);
    expect(r.ok).toBe(false);
    expect(r.doubling).toBeCloseTo(10.079, 3);
    expect(r.answer).toBe('P = X·Fr = 1 × 8 = 8 kN. L10 = (C/P)^(10/3) = (60/8)^(10/3) = 825.8 million revolutions, or 18350 hours at 750 rpm. This falls short of the required 20000 hours: choose a bearing with C of at least 61.57 kN, or keep the load below 7.796 kN.');
  });

  it('99% reliability multiplies the life by a1 = 0.25', () => {
    const r = run('ball', '35.1', '5', '0', '1', '0', '1000', '99', '5000');
    expect(r.a1).toBe(0.25);
    expect(r.La).toBeCloseTo(r.L10 * 0.25, 9);
    expect(r.answer).toBe('P = X·Fr = 1 × 5 = 5 kN. L10 = (C/P)^3 = (35.1/5)^3 = 345.9 million revolutions, or 5766 hours at 1000 rpm; at 99% reliability a1 = 0.25, so 86.49 million revolutions or 1441 hours. This falls short of the required 5000 hours: choose a bearing with C of at least 53.13 kN, or keep the load below 3.303 kN.');
    // Higher reliability always means a shorter life.
    const rs = [90, 95, 96, 97, 98, 99];
    for (let k = 1; k < rs.length; k++) expect(BEARING_A1[rs[k]!]!).toBeLessThan(BEARING_A1[rs[k - 1]!]!);
  });

  it('the required C and the largest load land exactly on the required life (random bearings)', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 300; t++) {
      const kind = rnd() < 0.5 ? 'ball' : 'roller';
      const input = {
        kind: kind as 'ball' | 'roller',
        C: 1 + rnd() * 200,
        Fr: rnd() * 30,
        Fa: rnd() * 10,
        X: 0.4 + rnd() * 0.6,
        Y: rnd() * 2,
        N: 50 + rnd() * 5000,
        R: [90, 95, 96, 97, 98, 99][Math.floor(rnd() * 6)]!,
        Lreq: 100 + rnd() * 50000,
      };
      if (input.X * input.Fr + input.Y * input.Fa <= 0) continue;
      const r = solveBearing(input);
      // Life in hours by direct counting: revolutions / revolutions per hour.
      const revs = bearingL10(input.C, r.P, kind) * r.a1 * 1e6;
      expect(r.Lh / (revs / (input.N * 60))).toBeCloseTo(1, 9);
      expect(solveBearing({ ...input, C: r.Creq }).Lh / input.Lreq).toBeCloseTo(1, 9);
      const atMax = solveBearing({ ...input, Fr: r.Pmax, Fa: 0, X: 1, Y: 0 });
      expect(atMax.Lh / input.Lreq).toBeCloseTo(1, 9);
      expect(r.ok).toBe(r.Lh >= input.Lreq);
      expect(r.ok).toBe(input.C >= r.Creq * (1 - 1e-9));
      // Doubling the load divides the life by 2^p.
      const doubled = solveBearing({ ...input, Fr: input.Fr * 2, Fa: input.Fa * 2 });
      expect(r.L10 / doubled.L10).toBeCloseTo(r.doubling, 9);
    }
  });

  it('clear mistakes', () => {
    const ok = ['ball', '35.1', '5', '0', '1', '0', '1000', '90', '5000'] as const;
    const at = (k: number, v: string) => {
      const a = [...ok] as string[];
      a[k] = v;
      return parseBearing(...(a as unknown as Parameters<typeof parseBearing>)).error;
    };
    expect(at(0, 'needle')).toBe('Choose a ball bearing or a roller bearing.');
    expect(at(1, '0')).toBe('The dynamic load rating C is a number of kN, more than 0 and at most 100000.');
    expect(at(1, 'abc')).toBe('The dynamic load rating C is a number of kN, more than 0 and at most 100000.');
    expect(at(2, '-1')).toBe('The radial load Fr is a number of kN, from 0 to 100000.');
    expect(at(3, '')).toBe('The axial load Fa is a number of kN, from 0 to 100000.');
    expect(at(4, '11')).toBe('The radial factor X is a number from 0 to 10.');
    expect(at(5, 'y')).toBe('The thrust factor Y is a number from 0 to 10.');
    expect(at(4, '0')).toBe('The equivalent load X·Fr + Y·Fa must be more than 0: give a load and a factor that is not 0.');
    expect(at(6, '0')).toBe('The speed N is a number of rpm, more than 0 and at most 1000000.');
    expect(at(7, '92')).toBe('The reliability is one of 90, 95, 96, 97, 98 or 99 per cent.');
    expect(at(7, '100')).toBe('The reliability is one of 90, 95, 96, 97, 98 or 99 per cent.');
    expect(at(8, '0')).toBe('The required life is a number of hours, more than 0 and at most 10000000.');
    expect(parseBearing('roller', ' 60 ', '8.', '.5', '1', '0', '750', '95', '20000').values).toEqual({ kind: 'roller', C: 60, Fr: 8, Fa: 0.5, X: 1, Y: 0, N: 750, R: 95, Lreq: 20000 });
  });
});
