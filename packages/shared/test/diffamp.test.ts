import { describe, expect, it } from 'vitest';
import { DIFF_AMP_VT, diffAmpShare, parseDiffAmp, solveDiffAmp } from '../src/diffamp';

const base = { vcc: '15', vee: '15', rc: '10', re: '14.3', beta: '100', v1: '2', v2: '-2' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseDiffAmp({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveDiffAmp(p.values);
};

describe('Differential amplifier', () => {
  it('a hand-worked stage: 1 mA tail, 10 kΩ collectors', () => {
    const r = run();
    expect(r.tail).toBeCloseTo(1, 12);
    expect(r.reDyn).toBeCloseTo(52, 10);
    expect(r.vc).toBeCloseTo(10, 10);
    expect(r.ad).toBeCloseTo(10000 / 104, 10);
    expect(r.adBoth).toBeCloseTo(10000 / 52, 10);
    expect(r.ac).toBeCloseTo(10000 / 28652, 10);
    expect(r.cmrr).toBeCloseTo(28652 / 104, 9);
    expect(r.cmrrDb).toBeCloseTo(20 * Math.log10(275.5), 9);
    expect(r.rin).toBeCloseTo(10.4, 10);
    expect(r.vo).toBeCloseTo(4 * (10000 / 104), 9);
    expect(r.answer).toBe('Differential gain 96.15, common-mode gain 0.349, CMRR 275.5 (48.8 dB), each transistor at 0.5 mA.');
  });

  it('gains agree with solving the small-signal circuit node by node', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 100; t++) {
      const r = run({ rc: String(1 + rnd() * 9), re: String(12 + rnd() * 60), v1: String(-20 + rnd() * 40), v2: String(-20 + rnd() * 40) });
      const { v1, v2, rc, re } = r.input;
      // Tail node voltage ve: (v1 − ve)/re' + (v2 − ve)/re' = ve/RE.
      const g = 1 / r.reDyn;
      const ve = ((v1 + v2) * g) / (2 * g + 1 / (re * 1000));
      const i2 = (v2 - ve) * g;
      expect(r.vo).toBeCloseTo(-i2 * rc * 1000, 6);
    }
  });

  it('re is the slope of the large-signal curve at vd = 0', () => {
    const h = 1e-3;
    const slope = (diffAmpShare(h) - diffAmpShare(-h)) / (2 * h);
    expect(slope).toBeCloseTo(1 / (4 * DIFF_AMP_VT), 8);
    expect(diffAmpShare(0)).toBe(0.5);
    expect(diffAmpShare(4 * DIFF_AMP_VT)).toBeGreaterThan(0.98);
    expect(diffAmpShare(30) + diffAmpShare(-30)).toBeCloseTo(1, 12);
  });

  it('a pure common-mode input leaves only the small common-mode output; CMRR depends on VEE, not on RE', () => {
    const r = run({ v1: '10', v2: '10' });
    expect(r.vd).toBe(0);
    expect(r.vo).toBeCloseTo(-10 * r.ac, 12);
    // RE/re = RE·I/(2·26 mV) = (VEE − 0.7)/52 mV, whatever RE is.
    expect(run({ re: '30' }).cmrr).toBeCloseTo(r.cmrr, 8);
    expect(r.cmrr).toBeCloseTo(14.3 / 0.052 + 0.5, 8);
    expect(run({ vee: '30' }).cmrr).toBeGreaterThan(r.cmrr);
    expect(run({ v1: '20', v2: '-20' }).small).toBe(false);
    expect(run().small).toBe(true);
    expect(run({ v1: '-1', v2: '-3' }).steps[6]).toBe('Inputs: vd = v1 − v2 = 2 mV and vcm = (v1 + v2)/2 = −2 mV. Output at the second collector vo = Ad·vd − Ac·vcm = 192.3 + 0.698 = 193 mV.');
  });

  it('a saturated stage is reported', () => {
    const r = run({ rc: '40' });
    expect(r.active).toBe(false);
    expect(r.answer).toBe('Not a working amplifier: VC would be −5 V, below the bases at 0 V, so both transistors saturate. Use a smaller RC or a larger RE.');
  });

  it('clear mistakes', () => {
    expect(parseDiffAmp({ ...base, vcc: 'x' }).error).toBe('VCC must be a number from 1 to 100.');
    expect(parseDiffAmp({ ...base, vee: '-15' }).error).toBe('VEE (type it as a positive number) must be a number from 1 to 100.');
    expect(parseDiffAmp({ ...base, rc: '0' }).error).toBe('RC in kΩ must be a number from 0.01 to 1000.');
    expect(parseDiffAmp({ ...base, re: '' }).error).toBe('RE in kΩ must be a number from 0.01 to 10000.');
    expect(parseDiffAmp({ ...base, beta: '5' }).error).toBe('β must be a number from 10 to 1000.');
    expect(parseDiffAmp({ ...base, v1: '2000' }).error).toBe('v1 in mV must be a number from −1000 to 1000.');
    expect(parseDiffAmp({ ...base, v2: 'y' }).error).toBe('v2 in mV must be a number from −1000 to 1000.');
  });
});
