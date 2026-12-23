import { describe, expect, it } from 'vitest';
import { fatigueCycles, parseFatigue, solveFatigue } from '../src/fatigue';

const base = { max: '200', min: '40', sut: '600', sy: '400', se: '240', kf: '1' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseFatigue({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveFatigue(p.values);
};

describe('fatigue safety factors', () => {
  it('values worked by hand', () => {
    const r = run();
    expect([r.sa, r.sm]).toEqual([80, 120]);
    expect(r.goodman).toBeCloseTo(1.875, 10); // 1/3 + 1/5 = 8/15
    expect(r.soderberg).toBeCloseTo(30 / 19, 10); // 1/3 + 3/10 = 19/30
    expect(r.gerber).toBeCloseTo((-1 / 3 + Math.sqrt(1 / 9 + 0.16)) / 0.08, 10);
    expect(r.yielding).toBe(2);
    expect(r.answer).toBe('Alternating stress 80 MPa, mean stress 120 MPa. The part should last for ever by Goodman, with a safety factor of 1.875.');
    // A notch counts for the alternating part only: 2/3 + 1/5 = 13/15.
    expect(run({ kf: '2' }).goodman).toBeCloseTo(15 / 13, 10);
  });

  it('a point on the Goodman line is safe, fully reversed loads and compression', () => {
    expect(run({ max: '240', min: '-240' })).toMatchObject({ state: 'infinite', sm: 0 });
    const r = run({ max: '40', min: '-200' });
    expect(r).toMatchObject({ sa: 120, sm: -80, mean: 0 });
    expect(r.goodman).toBe(2);
    expect(r.gerber).toBe(2);
    expect(r.yielding).toBe(2);
    expect(r.working[1]).toContain('−80 MPa, counted as 0');
    // Steady load: no fatigue, only strength.
    expect(run({ max: '300', min: '300' }).goodman).toBe(2);
  });

  it('finite life lies on the S–N line; low-cycle and yield are named', () => {
    expect(fatigueCycles(540, 600, 240)).toBeCloseTo(1e3, 6);
    expect(fatigueCycles(240, 600, 240)).toBeCloseTo(1e6, 3);
    const r = run({ max: '360', min: '-360' });
    // a = (0.9 Sut)²/Se, b = −log(0.9 Sut/Se)/3, N = (σ/a)^(1/b)
    const a = 540 ** 2 / 240;
    const b = -Math.log10(540 / 240) / 3;
    expect(r.state).toBe('finite');
    expect(r.cycles! / (360 / a) ** (1 / b)).toBeCloseTo(1, 9);
    expect(run({ max: '390', min: '-390', kf: '2' }).state).toBe('low');
    expect(run({ max: '410', min: '0' }).state).toBe('yield');
    expect(run({ max: '0', min: '-410' }).state).toBe('yield');
  });

  it('every factor scales its point onto its own line (random parts)', () => {
    let seed = 5;
    const u = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 500; i++) {
      const sut = 300 + 900 * u();
      const sy = sut * (0.5 + 0.5 * u());
      const se = sut * (0.2 + 0.3 * u());
      const min = -300 + 600 * u();
      const input = { max: min + 1 + 400 * u(), min, sut, sy, se, kf: 1 + 2 * u() };
      const r = solveFatigue(input);
      expect((r.goodman * r.ka) / se + (r.goodman * r.mean) / sut).toBeCloseTo(1, 9);
      expect((r.soderberg * r.ka) / se + (r.soderberg * r.mean) / sy).toBeCloseTo(1, 9);
      expect((r.gerber * r.ka) / se + ((r.gerber * r.mean) / sut) ** 2).toBeCloseTo(1, 9);
      expect(r.soderberg).toBeLessThanOrEqual(r.goodman + 1e-12);
      // Doubling the load halves the straight-line factors.
      const d = solveFatigue({ ...input, max: input.max * 2, min: input.min * 2 });
      expect(d.goodman).toBeCloseTo(r.goodman / 2, 9);
      if (r.goodman > 1) expect(r.gerber).toBeGreaterThanOrEqual(r.goodman - 1e-12);
      if (r.state === 'finite') {
        expect(r.cycles!).toBeGreaterThan(1e3 - 1e-6);
        expect(r.cycles!).toBeLessThan(1e6 + 1);
      }
    }
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseFatigue({ ...base, ...o }).error;
    expect(e({ max: 'x' })).toBe('The stresses must be numbers from −3000 to 3000 MPa.');
    expect(e({ min: '-3001' })).toBe('The stresses must be numbers from −3000 to 3000 MPa.');
    expect(e({ min: '201' })).toBe('The smallest stress must not be above the largest stress.');
    expect(e({ max: '0', min: '0' })).toBe('Both stresses are 0, so there is no load.');
    expect(e({ sut: '0' })).toBe('The tensile strength Sut must be more than 0 and at most 3000 MPa.');
    expect(e({ sy: '601' })).toBe('The yield strength Sy must be more than 0 and at most Sut.');
    expect(e({ se: '540' })).toBe('The endurance limit Se must be more than 0 and below 0.9 × Sut.');
    expect(e({ kf: '0.9' })).toBe('The notch factor Kf must be 1 to 10.');
    expect(parseFatigue({ ...base, min: '−40' }).values!.min).toBe(-40);
  });
});
