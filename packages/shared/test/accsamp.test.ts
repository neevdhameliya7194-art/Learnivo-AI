import { describe, expect, it } from 'vitest';
import { accSampPa, accSampPoint, parseAccSamp, solveAccSamp } from '../src/accsamp';

const form = { lot: '10000', n: '89', c: '2', aql: '1', ltpd: '6' };
const run = (f: Partial<typeof form> = {}) => {
  const p = parseAccSamp({ ...form, ...f });
  if (!p.values) throw new Error(p.error);
  return solveAccSamp(p.values);
};
const choose = (n: number, k: number) => Array.from({ length: k }, (_, i) => (n - i) / (i + 1)).reduce((a, b) => a * b, 1);

describe('Acceptance sampling', () => {
  it('the well-known plan n = 89, c = 2', () => {
    const r = run();
    expect(r.atAql.pa).toBeCloseTo(0.9397, 4);
    expect(accSampPa(89, 2, 0.02)).toBeCloseTo(0.7366, 4);
    expect(r.atAql.ati).toBeCloseTo(687, 0);
    expect(r.alpha + r.atAql.pa).toBeCloseTo(1, 12);
  });

  it('the AOQL agrees with the published factors y (Poisson): AOQL ≈ y(1/n − 1/N)', () => {
    for (const [c, y] of [[0, 0.3679], [1, 0.84], [2, 1.371]] as const) {
      const r = run({ n: '400', c: String(c) });
      expect(Math.abs(r.aoql.value / (y * (1 / 400 - 1 / 10000)) - 1)).toBeLessThan(0.005);
    }
  });

  it('matches the binomial sum written out', () => {
    for (const [n, c, p] of [[10, 0, 0.1], [20, 1, 0.05], [50, 3, 0.04], [30, 5, 0.3], [12, 11, 0.9]] as const) {
      let sum = 0;
      for (let k = 0; k <= c; k++) sum += choose(n, k) * p ** k * (1 - p) ** (n - k);
      expect(accSampPa(n, c, p)).toBeCloseTo(sum, 12);
    }
    expect(accSampPa(10, 0, 0.1)).toBeCloseTo(0.9 ** 10, 12);
    expect(accSampPa(2000, 0, 0.6)).toBeCloseTo(0, 12);
    expect([accSampPa(5, 1, 0), accSampPa(5, 1, 1), accSampPa(5, 5, 0.5)]).toEqual([1, 0, 1]);
  });

  it('the OC curve falls, a larger c accepts more, a larger n accepts less, and the AOQL is the peak', () => {
    for (const [n, c] of [[20, 0], [50, 1], [89, 2], [200, 7]] as const) {
      const r = run({ n: String(n), c: String(c) });
      r.curve.slice(1).forEach((q, i) => expect(q.pa).toBeLessThanOrEqual(r.curve[i]!.pa + 1e-12));
      for (let p = 0.002; p < 1; p += 0.007) {
        expect(accSampPa(n, c + 1, p)).toBeGreaterThanOrEqual(accSampPa(n, c, p));
        expect(accSampPa(n + 1, c, p)).toBeLessThanOrEqual(accSampPa(n, c, p) + 1e-12);
        expect(accSampPoint(r.input, p).aoq).toBeLessThanOrEqual(r.aoql.value + 1e-12);
      }
    }
  });

  it('the suggested plan meets both risks and no smaller sample does', () => {
    for (const [aql, ltpd] of [['1', '6'], ['2', '8'], ['0.5', '4'], ['5', '20']] as const) {
      const r = run({ aql, ltpd });
      const g = r.suggested!;
      const [a, b] = [Number(aql) / 100, Number(ltpd) / 100];
      expect(1 - accSampPa(g.n, g.c, a)).toBeLessThanOrEqual(0.05);
      expect(accSampPa(g.n, g.c, b)).toBeLessThanOrEqual(0.1);
      for (let n = 1; n < g.n; n++) for (let c = 0; c < Math.min(n, 20); c++) expect(1 - accSampPa(n, c, a) <= 0.05 && accSampPa(n, c, b) <= 0.1, `${n} ${c}`).toBe(false);
    }
    expect(run({ aql: '1', ltpd: '1.1' }).suggested).toBeNull();
    expect(run({ lot: '30', n: '10', c: '0' }).lines[4]).toContain('No plan within the limits');
  });

  it('explains every mistake', () => {
    const err = (f: Partial<typeof form>) => parseAccSamp({ ...form, ...f }).error;
    expect(err({ lot: '1' })).toBe('The lot size must be a whole number from 2 to 1000000.');
    expect(err({ n: '2.5' })).toBe('The sample size must be a whole number from 1 to 2000.');
    expect(err({ lot: '80' })).toBe('The sample must be smaller than the lot.');
    expect(err({ c: '' })).toBe('The acceptance number must be a whole number from 0 to 50.');
    expect(err({ n: '2' })).toBe('The acceptance number must be less than the sample size, or every lot would pass.');
    expect(err({ aql: '0' })).toBe('The AQL must be above 0% and below 50%.');
    expect(err({ ltpd: '1' })).toBe('The LTPD must be above the AQL and at most 60%.');
    expect(err({ ltpd: 'x' })).toContain('LTPD');
  });
});
