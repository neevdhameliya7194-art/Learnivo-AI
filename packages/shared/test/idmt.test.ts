import { describe, expect, it } from 'vitest';
import { idmtTime, parseIdmt, solveIdmt, type IdmtCurveId } from '../src/idmt';

const base = { fault: '2000', ct1: '200', ps1: '100', tms1: '0.1', ct2: '400', ps2: '100', margin: '0.4' };
const run = (curve: IdmtCurveId, over: Partial<typeof base> = {}) => {
  const p = parseIdmt(curve, { ...base, ...over });
  if (!p.values) throw new Error(p.error);
  return solveIdmt(p.values);
};

describe('IDMT relay grading', () => {
  it('textbook times at 10 times the setting: 2.97 s, 1.5 s and 0.81 s with TMS 1', () => {
    expect(idmtTime('si', 1, 10)).toBeCloseTo(2.971, 3);
    expect(idmtTime('vi', 1, 10)).toBeCloseTo(1.5, 10);
    expect(idmtTime('ei', 1, 10)).toBeCloseTo(0.8081, 4);
    expect(idmtTime('si', 1, 2)).toBeCloseTo(10.03, 2);
    expect(idmtTime('si', 1, 1)).toBe(Infinity);
  });

  it('grades the backup relay', () => {
    const r = run('si');
    expect(r.t1).toBeCloseTo(0.2971, 4);
    // PSM 5: 4.28 s with TMS 1; 0.6971 / 4.28 = 0.1629, so 0.17.
    expect(r.tmsExact).toBeCloseTo(0.1629, 4);
    expect(r.answer).toBe('R1 trips after 0.2971 s. Set R2 to TMS 0.17: it waits 0.7276 s, which is 0.4305 s longer.');
    expect(r.working[1]).toBe('t1 = 0.1 × 0.14 ÷ (10^0.02 − 1) = 0.2971 s.');
    expect(run('vi', { tms1: '0.8', margin: '1' }).tms2).toBe(0.66);
    expect(run('ei', { tms1: '0.5' }).answer).toBe('R1 trips after 0.404 s. Set R2 to TMS 0.25: it waits 0.8333 s, which is 0.4293 s longer.');
    expect(run('ei', { fault: '3000', ps2: '50', margin: '1' }).answer).toContain('R2 would need TMS 2.9, but the dial ends at 1');
  });

  it('smallest step that works, and the margin also holds for every smaller fault', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let n = 0; n < 500; n++) {
      const curve = (['si', 'vi', 'ei'] as const)[Math.floor(rnd() * 3)]!;
      const p1 = 50 + rnd() * 300;
      const p2 = p1 * (1 + rnd() * 2);
      const fault = p2 * (1.1 + rnd() * 12);
      const r = solveIdmt({ curve, fault, ct1: p1, ps1: 100, tms1: 0.05 + rnd() * 0.5, ct2: p2, ps2: 100, margin: 0.2 + rnd() * 0.4 });
      expect(r.t2 - r.t1).toBeGreaterThanOrEqual(r.input.margin - 1e-8);
      if (r.tms2 > 0.01) expect(idmtTime(curve, r.tms2 - 0.01, r.psm2)).toBeLessThan(r.t1 + r.input.margin);
      for (let k = 1; k <= 20; k++) {
        const i = p2 * 1.01 + ((fault - p2 * 1.01) * k) / 20;
        expect(idmtTime(curve, r.tms2, i / p2) - idmtTime(curve, r.input.tms1, i / p1)).toBeGreaterThanOrEqual(r.input.margin - 1e-8);
      }
    }
  });

  it('clear mistakes', () => {
    const e = (over: Partial<typeof base>) => parseIdmt('si', { ...base, ...over }).error;
    expect(e({ fault: '0' })).toBe('The fault current must be from 1 to 100000 A.');
    expect(e({ ct1: 'x' })).toBe('R1: the CT primary current must be from 1 to 10000 A.');
    expect(e({ ps2: '5' })).toBe('R2: the plug setting must be from 10 to 250 %.');
    expect(e({ tms1: '1.5' })).toBe('The TMS of R1 must be from 0.01 to 1.');
    expect(e({ margin: '2' })).toBe('The grading margin must be from 0.1 to 1 s.');
    expect(e({ ct2: '100' })).toBe('R2 would start at 100 A, before R1 at 200 A. The backup must not start first.');
    expect(e({ fault: '410' })).toBe('The fault current must be more than 1.05 times the pickup of R2 (400 A), or R2 never sees it.');
  });
});
