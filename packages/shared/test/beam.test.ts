import { describe, expect, it } from 'vitest';
import { analyseBeam, checkBeam, describeLoad, fmtBeam, parseLoads, type BeamInput, type BeamLoad } from '../src/beam';

const simple = (length: number, loads: BeamLoad[], a = 0, b = length): BeamInput => ({ length, kind: 'simple', a, b, loads });
const loadsOf = (text: string, length: number) => parseLoads(text, length).loads!;
const near = (v: number | undefined, want: number) => expect(v).toBeCloseTo(want, 6);

describe('beam: reading loads', () => {
  it('reads the four kinds of load', () => {
    expect(loadsOf('P 10 at 2\nUDL 5 from 0 to 4; UVL 0 to 6 from 0 to 3\nM 8 at 3', 6)).toEqual([
      { type: 'point', p: 10, x: 2 },
      { type: 'dist', w1: 5, w2: 5, from: 0, to: 4 },
      { type: 'dist', w1: 0, w2: 6, from: 0, to: 3 },
      { type: 'moment', m: 8, x: 3 },
    ]);
    expect(loadsOf('udl 5', 8)).toEqual([{ type: 'dist', w1: 5, w2: 5, from: 0, to: 8 }]);
    expect(loadsOf('10 kN at 2 m', 6)).toEqual([{ type: 'point', p: 10, x: 2 }]);
    expect(loadsOf('P 4 kN upward at 1.5; M 8 kN·m anticlockwise at 3; P −2 at 1', 6)).toEqual([
      { type: 'point', p: -4, x: 1.5 },
      { type: 'moment', m: -8, x: 3 },
      { type: 'point', p: -2, x: 1 },
    ]);
    expect(parseLoads('', 6).loads).toEqual([]);
  });
  it('explains mistakes', () => {
    expect(parseLoads('P 10 at 9', 6).error).toBe('"P 10 at 9": x = 9 is not on a beam 6 m long.');
    expect(parseLoads('UDL 5 from 4 to 2', 6).error).toMatch(/from a smaller x to a larger x/);
    expect(parseLoads('UVL 5 from 0 to 2', 6).error).toMatch(/write a varying load as/);
    expect(parseLoads('hello', 6).error).toMatch(/is not a load/);
    expect(parseLoads('P 10', 6).error).toMatch(/write a point load as/);
    expect(parseLoads('P 0 at 2', 6).error).toMatch(/the load is 0/);
    expect(parseLoads(Array(13).fill('P 1 at 1').join('\n'), 6).error).toBe('Use at most 12 loads.');
  });
  it('checks the beam', () => {
    expect(checkBeam(simple(6, []))).toBeNull();
    expect(checkBeam(simple(0, []))).toMatch(/length/);
    expect(checkBeam(simple(6, [], 4, 2))).toBe('Support B must be to the right of support A.');
    expect(checkBeam(simple(6, [], 0, 8))).toBe('The supports must be on the beam, between 0 and 6 m.');
    expect(checkBeam({ length: 4, kind: 'fixed-left', a: NaN, b: NaN, loads: [] })).toBeNull();
  });
  it('describes loads and formats numbers', () => {
    expect(describeLoad({ type: 'dist', w1: 0, w2: 6, from: 0, to: 3 })).toBe('Varying load 0 to 6 kN/m from x = 0 to 3 m');
    expect(describeLoad({ type: 'point', p: -4, x: 1 })).toBe('Upward point load 4 kN at x = 1 m');
    expect([fmtBeam(13.33333), fmtBeam(-0.0001), fmtBeam(-2.5), fmtBeam(40)]).toEqual(['13.333', '0', '−2.5', '40']);
  });
});

describe('beam: simply supported', () => {
  it('one point load: Pab/L', () => {
    const r = analyseBeam(simple(6, loadsOf('P 10 at 2', 6)));
    near(r.reactions[0]!.value, 20 / 3);
    near(r.reactions[1]!.value, 10 / 3);
    expect(r.steps).toEqual([
      'Total downward load W = 10 kN.',
      'Moments about A (x = 0 m), clockwise positive: R_B × 6 = 10 × 2 = 20 kN·m.',
      'R_B = 20 / 6 = 3.333 kN.',
      'Vertical forces: R_A = W − R_B = 10 − 3.333 = 6.667 kN.',
    ]);
    near(r.maxSagging!.value, (10 * 2 * 4) / 6);
    near(r.maxSagging!.x, 2);
    expect(r.maxHogging).toBeNull();
    expect(r.zeroShear).toEqual([2]);
    expect(r.contraflexure).toEqual([]);
    const s = r.sections.find((x) => x.x === 2)!;
    near(s.vLeft, 20 / 3);
    near(s.vRight, -10 / 3);
    near(r.maxShear.value, 20 / 3);
  });
  it('full uniform load: wL/2 and wL²/8 at midspan', () => {
    const r = analyseBeam(simple(8, loadsOf('UDL 5', 8)));
    near(r.reactions[0]!.value, 20);
    near(r.reactions[1]!.value, 20);
    near(r.maxSagging!.value, 40);
    near(r.maxSagging!.x, 4);
    expect(r.zeroShear).toEqual([4]);
    expect(r.steps[0]).toBe('Uniform load 5 kN/m from x = 0 to 8 m: resultant 40 kN acting at x = 4 m.');
  });
  it('triangular load: wL/6, wL/3 and wL²/(9√3) at L/√3', () => {
    const r = analyseBeam(simple(6, loadsOf('UVL 0 to 12 from 0 to 6', 6)));
    near(r.reactions[0]!.value, 12);
    near(r.reactions[1]!.value, 24);
    near(r.maxSagging!.x, 6 / Math.sqrt(3));
    near(r.maxSagging!.value, (12 * 36) / (9 * Math.sqrt(3)));
  });
  it('a couple at midspan: reactions ∓M/L and a jump of M', () => {
    const r = analyseBeam(simple(4, loadsOf('M 12 at 2', 4)));
    near(r.reactions[0]!.value, -3);
    near(r.reactions[1]!.value, 3);
    expect(r.steps[3]).toMatch(/It acts downward/);
    const s = r.sections.find((x) => x.x === 2)!;
    near(s.mLeft, -6);
    near(s.mRight, 6);
    near(r.maxSagging!.value, 6);
    near(r.maxHogging!.value, -6);
    expect(r.contraflexure).toEqual([]);
  });
  it('overhang: hogging over the support and a point of contraflexure', () => {
    const r = analyseBeam(simple(10, loadsOf('UDL 4 from 0 to 10; P 6 at 10', 10), 0, 8));
    near(r.reactions[0]!.value, 13.5);
    near(r.reactions[1]!.value, 32.5);
    near(r.maxHogging!.value, -(6 * 2 + 4 * 2 * 1));
    near(r.maxHogging!.x, 8);
    near(r.maxSagging!.x, 13.5 / 4);
    near(r.maxSagging!.value, 13.5 * 3.375 - 2 * 3.375 ** 2);
    expect(r.contraflexure).toEqual([6.75]);
    expect(r.zeroShear).toEqual([3.375, 8]);
  });
  it('an unloaded overhang has no shear, moment or false crossings', () => {
    const r = analyseBeam(simple(10, loadsOf('P 8 at 3', 10), 0, 6));
    expect(r.zeroShear).toEqual([3]);
    expect(r.contraflexure).toEqual([]);
    const end = r.sections.find((x) => x.x === 6)!;
    near(end.vRight, 0);
    near(end.mRight, 0);
  });
  it('shear and moment close at the right end for mixed loads', () => {
    const r = analyseBeam(simple(9, loadsOf('P 7 at 1.5; UDL 3 from 2 to 7; UVL 2 to 5 from 4 to 9; M 6 at 5; P -2 at 8', 9), 1, 8));
    const last = r.sections[r.sections.length - 1]!;
    near(last.vLeft, 0);
    near(last.mLeft, 0);
    // dM/dx = V along the sampled curve (away from jumps).
    for (let i = 1; i + 1 < r.samples.length; i++) {
      const p = r.samples[i]!;
      const q = r.samples[i + 1]!;
      const dx = q.x - p.x;
      if (dx > 1e-6) expect((q.m - p.m) / dx).toBeCloseTo((p.v + q.v) / 2, 0);
    }
  });
});

describe('beam: cantilever', () => {
  it('fixed at the left with an end load and a uniform load', () => {
    const r = analyseBeam({ length: 4, kind: 'fixed-left', a: 0, b: 0, loads: loadsOf('P 5 at 4; UDL 2', 4) });
    near(r.reactions[0]!.value, 13);
    near(r.reactions[1]!.value, -36);
    expect(r.reactions[1]!.text).toBe('36 kN·m fixing moment (hogging)');
    near(r.maxHogging!.value, -36);
    near(r.maxHogging!.x, 0);
    near(r.maxShear.value, 13);
    expect(r.maxSagging).toBeNull();
    const last = r.sections[r.sections.length - 1]!;
    near(last.mLeft, 0);
    near(last.vLeft, 5);
  });
  it('fixed at the right mirrors it', () => {
    const r = analyseBeam({ length: 4, kind: 'fixed-right', a: 0, b: 0, loads: loadsOf('P 5 at 0; UDL 2', 4) });
    near(r.reactions[0]!.value, 13);
    near(r.reactions[1]!.value, -36);
    near(r.maxHogging!.x, 4);
    near(r.maxShear.value, -13);
    expect(r.steps[3]).toBe('Moments about the fixed end (x = 4 m), clockwise positive: 5 × −4 + 8 × −2 = −36 kN·m.');
  });
  it('no loads: everything is zero', () => {
    const r = analyseBeam(simple(5, []));
    expect(r.maxSagging).toBeNull();
    expect(r.maxShear.value).toBe(0);
    expect(r.zeroShear).toEqual([]);
  });
});
