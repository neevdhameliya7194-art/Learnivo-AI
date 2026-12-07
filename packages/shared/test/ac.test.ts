import { describe, expect, it } from 'vitest';
import { analyseAc, checkAc, eng, parseEng, type AcInput } from '../src/ac';

const W = 2 * Math.PI * 50;
const series = (v: number, r: number | null, l: number | null, c: number | null, f = 50): AcInput => ({ kind: 'series', v, f, r, l, c });
const parallel = (v: number, r: number | null, l: number | null, c: number | null, f = 50): AcInput => ({ kind: 'parallel', v, f, r, l, c });

describe('AC: values with units', () => {
  it('reads prefixes and units', () => {
    expect(parseEng('50 mH', 'H')).toBeCloseTo(0.05, 12);
    expect(parseEng('100uF', 'F')).toBeCloseTo(1e-4, 12);
    expect(parseEng('100 µF', 'F')).toBeCloseTo(1e-4, 12);
    expect(parseEng('4.7k', 'ohm|ohms|Ω')).toBe(4700);
    expect(parseEng('4.7 kΩ', 'ohm|ohms|Ω')).toBe(4700);
    expect(parseEng('1 MΩ', 'ohm|ohms|Ω')).toBe(1e6);
    expect(parseEng('230 V', 'V')).toBe(230);
    expect(parseEng('1 kHz', 'Hz')).toBe(1000);
    expect(parseEng('0.1', 'H')).toBe(0.1);
    expect(parseEng('1e-3', 'F')).toBe(0.001);
    expect(parseEng('22 nF', 'F')).toBeCloseTo(2.2e-8, 15);
  });
  it('refuses what is not a value', () => {
    expect([parseEng('', 'H'), parseEng('big', 'H'), parseEng('5 xH', 'H'), parseEng('5 mF', 'H'), parseEng('1..2', 'V')]).toEqual([null, null, null, null, null]);
  });
  it('writes 3 significant figures with a prefix', () => {
    expect([eng(0.0452, 'A'), eng(22.98, 'A'), eng(1234, 'Ω'), eng(0, 'W'), eng(-0.5, 'V'), eng(1e-5, 'F'), eng(999.96, 'Hz'), eng(Infinity, 'Ω')]).toEqual(['45.2 mA', '23 A', '1.23 kΩ', '0 W', '−500 mV', '10 µF', '1 kHz', '∞ Ω']);
  });
});

describe('AC: series circuits', () => {
  it('R = 30 Ω with X_L = 40 Ω: the 3-4-5 circuit', () => {
    const r = analyseAc(series(100, 30, 40 / W, null));
    expect(r.xl).toBeCloseTo(40, 9);
    expect(r.z).toBeCloseTo(50, 9);
    expect(r.i).toBeCloseTo(2, 9);
    expect(r.phaseDeg).toBeCloseTo(53.1301, 3);
    expect(r.nature).toBe('inductive');
    expect(r.pfText).toBe('0.6 lagging');
    expect([r.p, r.q, r.s].map((x) => Math.round(x * 1e6) / 1e6)).toEqual([120, 160, 200]);
    expect(r.parts.map((x) => [x.label, Math.round(x.value * 1e6) / 1e6])).toEqual([['V_R', 60], ['V_L', 80]]);
    expect(r.resonance).toBeNull();
    expect(r.steps[1]).toBe('Net reactance X = X_L − X_C = 40 Ω.');
  });
  it('RLC near resonance: f₀, Q and bandwidth', () => {
    const r = analyseAc(series(230, 10, 0.1, 100e-6));
    expect(r.xl).toBeCloseTo(31.4159, 3);
    expect(r.xc).toBeCloseTo(31.831, 3);
    expect(r.nature).toBe('capacitive');
    expect(r.i).toBeCloseTo(230 / Math.hypot(10, 31.4159265 - 31.8309886), 5);
    expect(r.resonance!.f0).toBeCloseTo(50.3292, 3);
    expect(r.resonance!.qFactor).toBeCloseTo(3.16228, 4);
    expect(r.resonance!.bandwidth).toBeCloseTo(10 / (2 * Math.PI * 0.1), 6);
    expect(r.resonance!.note).toMatch(/^Below resonance X_C is larger/);
    // The element voltages add as phasors to the supply voltage.
    const [vr, vl, vc] = r.parts.map((x) => x.value) as [number, number, number];
    expect(Math.hypot(vr, vl - vc)).toBeCloseTo(230, 9);
    // At resonance V_L and V_C are Q times the supply.
    const at = analyseAc(series(230, 10, 0.1, 100e-6, r.resonance!.f0));
    expect(at.nature).toBe('resistive');
    expect(at.pfText).toBe('unity');
    expect(at.z).toBeCloseTo(10, 6);
    expect(at.parts[1]!.value / 230).toBeCloseTo(3.16228, 4);
    expect(at.resonance!.note).toMatch(/^The circuit is at resonance/);
  });
  it('pure elements', () => {
    const cap = analyseAc(series(10, null, null, 1 / (W * 5)));
    expect(cap.z).toBeCloseTo(5, 9);
    expect(cap.phaseDeg).toBeCloseTo(-90, 9);
    expect(cap.pf).toBeCloseTo(0, 9);
    expect(cap.p).toBeCloseTo(0, 9);
    expect(cap.pfText).toBe('0 leading');
    expect(analyseAc(series(10, 5, null, null))).toMatchObject({ nature: 'resistive', pfText: 'unity' });
  });
});

describe('AC: parallel circuits', () => {
  it('R = 60 Ω, X_L = 40 Ω, X_C = 80 Ω on 120 V', () => {
    const r = analyseAc(parallel(120, 60, 40 / W, 1 / (W * 80)));
    expect(r.parts.map((x) => Math.round(x.value * 1e6) / 1e6)).toEqual([2, 3, 1.5]);
    expect(r.i).toBeCloseTo(2.5, 9);
    expect(r.z).toBeCloseTo(48, 9);
    expect(r.pfText).toBe('0.8 lagging');
    expect(r.p).toBeCloseTo(240, 9);
    expect(r.q).toBeCloseTo(180, 9);
    expect(r.phasors[r.phasors.length - 1]).toMatchObject({ label: 'I', unit: 'A' });
    expect(r.phasors[r.phasors.length - 1]!.angle).toBeCloseTo(-36.8699, 3);
    expect(r.resonance!.qFactor).toBeCloseTo(60 * Math.sqrt(1 / (W * 80) / (40 / W)), 9);
    expect(r.resonance!.note).toMatch(/^Below resonance the inductor takes more current/);
  });
  it('agrees with complex arithmetic for an arbitrary circuit', () => {
    const [v, R, L, C, f] = [48, 220, 0.033, 4.7e-6, 400];
    const r = analyseAc(parallel(v, R, L, C, f));
    const w = 2 * Math.PI * f;
    // Y = 1/R + j(wC − 1/(wL))
    const g = 1 / R;
    const b = w * C - 1 / (w * L);
    expect(r.z).toBeCloseTo(1 / Math.hypot(g, b), 9);
    expect(r.pf).toBeCloseTo(g / Math.hypot(g, b), 9);
    expect(r.nature).toBe(b > 0 ? 'capacitive' : 'inductive');
  });
});

describe('AC: checks', () => {
  it('explains what is wrong', () => {
    expect(checkAc(series(230, 10, 0.1, 1e-4))).toBeNull();
    expect(checkAc(series(0, 10, null, null))).toBe('The supply voltage must be more than 0.');
    expect(checkAc(series(230, 10, null, null, 0))).toBe('The frequency must be more than 0 Hz.');
    expect(checkAc(series(230, null, null, null))).toBe('Add at least one of R, L and C.');
    expect(checkAc(series(230, -5, null, null))).toMatch(/^R must be more than 0/);
    const f0 = 1 / (2 * Math.PI * Math.sqrt(0.1 * 1e-4));
    expect(checkAc(series(230, null, 0.1, 1e-4, f0))).toMatch(/unlimited current/);
    expect(checkAc(parallel(230, null, 0.1, 1e-4, f0))).toMatch(/draws no current/);
  });
});
