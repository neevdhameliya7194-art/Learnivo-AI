import { describe, expect, it } from 'vitest';
import { npvAt, parseNpv, showNpvMoney, solveNpv } from '../src/npv';

const run = (rate: string, a: string, b = '') => {
  const p = parseNpv(rate, a, b);
  if (!p.values) throw new Error(p.error);
  return solveNpv(p.values);
};

describe('Project selection by cash flow', () => {
  it('a textbook project: profit 50,000, ROI 10%, NPV just above 0 at 10%', () => {
    const p = run('10', '-100000 10000 10000 10000 20000 100000').projects[0]!;
    expect([p.netProfit, p.roi]).toEqual([50000, 10]);
    // 10000(0.9091 + 0.8264 + 0.7513) + 20000·0.6830 + 100000·0.6209 − 100000
    expect(p.npv).toBeCloseTo(621, 0);
    expect(p.payback).toBe(4.5);
    expect(p.years[2]!.factor).toBeCloseTo(0.8264, 4);
    expect(p.irr!).toBeGreaterThan(10);
    expect(p.irr!).toBeLessThan(10.2);
  });

  it('a level cash flow matches the annuity formula', () => {
    const p = run('10', '−100,000 30000 30000 30000 30000 30000').projects[0]!;
    expect(p.npv).toBeCloseTo((30000 * (1 - 1.1 ** -5)) / 0.1 - 100000, 6);
    expect(p.payback).toBeCloseTo(10 / 3, 10);
    expect(p.irr).toBeCloseTo(15.24, 2);
    expect(p.discountedPayback!).toBeCloseTo(4 + (100000 - 30000 * ((1 - 1.1 ** -4) / 0.1)) / (30000 / 1.1 ** 5), 8);
  });

  it('a one-year loan has an exact IRR, also when it is negative', () => {
    expect(run('5', '-100 112').projects[0]!.irr).toBeCloseTo(12, 9);
    expect(run('5', '-100 80').projects[0]!.irr).toBeCloseTo(-20, 9);
    expect(run('5', '-100 80').projects[0]!.payback).toBeNull();
    expect(run('5', '-100 80').answer).toBe('Project A loses value at 5%: its NPV is −24.');
  });

  it('NPV and IRR can disagree, and NPV decides', () => {
    const r = run('10', '-1000 1300', '-10000 12000');
    expect(r.projects.map((p) => Math.round(p.irr!))).toEqual([30, 20]);
    expect(r.answer).toBe('Choose B: at 10% its NPV is 909 against 182 for A. A has the higher IRR, but NPV measures the value added, so it decides.');
    expect(run('50', '-1000 1300', '-10000 12000').answer).toBe('Neither project adds value at 50%: the NPVs are −133 for A and −2,000 for B.');
    expect(run('0', '-10 20', '-20 30').answer).toBe('A and B are equal at 0%: both have an NPV of 10.');
  });

  it('several sign changes give no single IRR', () => {
    const p = run('10', '-1000 2500 -1540').projects[0]!;
    expect(p.irr).toBeNull();
    expect(p.lines[3]).toBe('The cash flow changes sign more than once, so there may be several IRRs or none. Use the NPV.');
    // Both 10% and 40% make this NPV 0.
    expect(npvAt([-1000, 2500, -1540], 10)).toBeCloseTo(0, 8);
    expect(npvAt([-1000, 2500, -1540], 40)).toBeCloseTo(0, 8);
  });

  it('on random projects the IRR zeroes the NPV, and NPV falls as the rate rises', () => {
    let seed = 29;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    for (let t = 0; t < 200; t++) {
      const flows = [-(1000 + rnd(9000)), ...Array.from({ length: 1 + rnd(8) }, () => 100 + rnd(4000))];
      const rate = rnd(30);
      const p = run(String(rate), flows.join(' ')).projects[0]!;
      expect(Math.abs(npvAt(flows, p.irr!))).toBeLessThan(1e-5);
      expect(npvAt(flows, 5)).toBeGreaterThan(npvAt(flows, 6));
      if (p.payback !== null && p.discountedPayback !== null) expect(p.discountedPayback).toBeGreaterThanOrEqual(p.payback - 1e-9);
      if (Math.abs(p.npv) > 1e-6) expect(p.npv > 0).toBe(p.irr! > rate);
    }
  });

  it('writes amounts and explains mistakes', () => {
    expect([showNpvMoney(1234567.4), showNpvMoney(-999.6), showNpvMoney(-0.2)]).toEqual(['1,234,567', '−1,000', '0']);
    const e = (rate: string, a: string, b = '') => parseNpv(rate, a, b).error;
    expect(e('200', '-1 2')).toBe('The discount rate must be from 0 to 100 percent.');
    expect(e('10', '-1')).toBe('Project A needs 2 to 11 cash flows with spaces between them, year 0 first.');
    expect(e('10', '-1 x')).toBe('"x" in project A is not a number.');
    expect(e('10', '-1 2000000000')).toBe('Keep every amount in project A within 1,000,000,000.');
    expect(e('10', '-1 2', '5 6')).toBe('Project B must start with money going out: make year 0 negative, such as −100000.');
    expect(e('10', '-1 -2')).toBe('Project A never brings money in. Give at least one positive cash flow.');
  });
});
