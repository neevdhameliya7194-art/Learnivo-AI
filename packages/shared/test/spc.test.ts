import { describe, expect, it } from 'vitest';
import { parseControlChart, solveControlChart, SPC_CONSTANTS, spcList } from '../src/spc';

const run = (...a: Parameters<typeof parseControlChart>) => {
  const p = parseControlChart(...a);
  if (!p.values) throw new Error(p.error);
  return solveControlChart(p.values);
};

const SHAFTS = '10.2 9.9 10.1 10.0\n9.8 10.1 10.0 10.2\n10.1 10.0 9.9 10.0\n10.0 10.3 10.1 9.9\n9.9 10.0 10.2 10.1\n10.1 9.8 10.0 10.0\n10.0 10.1 9.9 10.2\n10.2 10.0 10.1 9.9';

describe('X̄ and R control charts', () => {
  it('shaft diameters in control, with Cp and Cpk', () => {
    const r = run(SHAFTS, '9.5', '10.5');
    expect(r.xbarbar).toBeCloseTo(10.034375, 9);
    expect(r.rbar).toBeCloseTo(0.3125, 9);
    expect(r.xUcl).toBeCloseTo(10.034375 + 0.729 * 0.3125, 9);
    expect(r.rUcl).toBeCloseTo(2.282 * 0.3125, 9);
    expect(r.rLcl).toBe(0);
    expect(r.inControl).toBe(true);
    expect(r.answer).toBe('In control: every mean is within 9.807 to 10.26 and every range within 0 to 0.7131.');
    expect(r.cp).toBeCloseTo(1 / (6 * (0.3125 / 2.059)), 9);
    expect(r.steps.at(-1)).toBe('Cp = (USL − LSL) / 6σ = 1 / 0.9106 = 1.098; Cpk = min(USL − X̿, X̿ − LSL) / 3σ = 1.023.');
  });

  it('a shifted subgroup, a run of seven and limits from the table', () => {
    expect(run(SHAFTS.replace('10.0 10.3 10.1 9.9', '10.6 10.5 10.7 10.4'), '', '').answer).toBe('Out of control: subgroup 4 outside the X̄ limits.');
    const shift = run('50 49 51 50 48\n49 50 50 48 49\n48 50 49 49 50\n49 48 50 49 50\n50 48 49 49 49\n49 49 48 50 50\n48 49 50 49 49\n51 52 50 51 52\n52 51 53 51 50\n51 52 51 53 52', '', '');
    expect(shift.answer).toBe('Out of control: subgroups 8, 9 and 10 outside the X̄ limits; a run of 7 means on one side of the centre line.');
    expect(shift.groups.filter((g) => g.inRun).map((g) => g.index)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    // n = 7 has D3 > 0, so a range can fall below the R chart's lower limit.
    const r7 = run('1 2 3 4 5 6 7\n1 3 5 7 9 11 13\n2 2 2 2 2 2 2\n4 6 8 1 3 5 7', '', '');
    expect(r7.rLcl).toBeCloseTo(SPC_CONSTANTS[7]!.d3 * r7.rbar, 9);
    expect(r7.groups[2]!.rangeOut).toBe('below');
  });

  it('matches the definitions on random data', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 150; t++) {
      const n = 2 + Math.floor(rnd() * 9);
      const k = 2 + Math.floor(rnd() * 12);
      const g = Array.from({ length: k }, () => Array.from({ length: n }, () => Math.round(rnd() * 100) / 10));
      const p = parseControlChart(g.map((x) => x.join(' ')).join('\n'), '', '');
      if (!p.values) continue;
      const r = solveControlChart(p.values);
      const means = g.map((x) => x.reduce((a, b) => a + b) / n);
      const xbb = means.reduce((a, b) => a + b) / k;
      const rb = g.map((x) => Math.max(...x) - Math.min(...x)).reduce((a, b) => a + b) / k;
      expect(r.xbarbar).toBeCloseTo(xbb, 9);
      expect(r.xUcl - r.xbarbar).toBeCloseTo(r.xbarbar - r.xLcl, 9);
      expect(r.rUcl).toBeGreaterThanOrEqual(rb);
      expect(r.rLcl).toBeLessThanOrEqual(rb);
      for (const x of r.groups) expect(x.meanOut === null).toBe(x.mean <= r.xUcl + 1e-9 && x.mean >= r.xLcl - 1e-9);
      expect(r.inControl).toBe(r.groups.every((x) => !x.meanOut && !x.rangeOut && !x.inRun));
    }
  });

  it('lists subgroups in plain English', () => {
    expect(spcList([4])).toBe('subgroup 4');
    expect(spcList([2, 5])).toBe('subgroups 2 and 5');
  });

  it('clear mistakes', () => {
    expect(parseControlChart(' ', '', '').error).toBe('Type one subgroup per line (or separate subgroups with ;), such as 10.2 9.9 10.1.');
    expect(parseControlChart('1 2', '', '').error).toBe('Use 2 to 30 subgroups (you have 1).');
    expect(parseControlChart('1 2; 3 x', '', '').error).toBe('Subgroup 2: "x" is not a number.');
    expect(parseControlChart('1; 3', '', '').error).toBe('Each subgroup needs 2 to 10 measurements (subgroup 1 has 1).');
    expect(parseControlChart('1 2 3; 3 4', '', '').error).toBe('Every subgroup must have the same size: subgroup 1 has 3, subgroup 2 has 2.');
    expect(parseControlChart('5 5; 6 6', '', '').error).toBe('Every subgroup has a range of 0, so there is no variation to set limits from.');
    expect(parseControlChart('1 2; 3 4', '1', '').error).toBe('Give both specification limits for Cp and Cpk, or leave both empty.');
    expect(parseControlChart('1 2; 3 4', 'a', '5').error).toBe('The specification limits must be numbers.');
    expect(parseControlChart('1 2; 3 4', '5', '5').error).toBe('The upper specification limit must be above the lower one.');
    expect(parseControlChart('−1 2; 3 4', '−5', '9').values!.groups[0]).toEqual([-1, 2]);
  });
});
