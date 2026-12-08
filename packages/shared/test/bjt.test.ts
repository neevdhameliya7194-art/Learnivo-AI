import { describe, expect, it } from 'vitest';
import { BJT_BIASES, parseBjt, showBjt, showCurrent, solveBjt, type BjtInput } from '../src/bjt';

const z = { rb: 0, r1: 0, r2: 0, re: 0 };

describe('transistor biasing', () => {
  it('fixed bias: the textbook circuit', () => {
    const r = solveBjt({ ...z, bias: 'fixed', vcc: 12, beta: 50, vbe: 0.7, rb: 240, rc: 2.2 });
    expect(r.region).toBe('active');
    expect(r.answer).toBe('Q-point: IC = 2.354 mA, VCE = 6.821 V');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Base loop: IB = (VCC − VBE)/RB = (12 − 0.7)/240 = 47.08 µA',
      'IC = βIB = 50 × 47.08 µA = 2.354 mA',
      'VC = VCC − IC × RC = 12 − 2.354 × 2.2 = 6.821 V',
      'VCE = VC = 6.821 V, because the emitter is grounded',
    ]);
    expect(r.regionLine).toBe('Active region: VCE is above 0 and IC = 2.354 mA is 43.16% of IC(sat) ≈ VCC/RC = 12/2.2 = 5.455 mA. The Q-point is near the middle of the load line, which leaves room for the signal to swing both ways.');
    expect(r.loadLine).toBe('DC load line: from VCE = 12 V at IC = 0 (cut-off) to IC = VCC/RC = 5.455 mA at VCE = 0 (saturation).');
    expect(r.stiffLine).toBeUndefined();
  });

  it('emitter bias: the textbook circuit', () => {
    const r = solveBjt({ ...z, bias: 'emitter', vcc: 20, beta: 50, vbe: 0.7, rb: 430, rc: 2, re: 1 });
    expect(r.answer).toBe('Q-point: IC = 2.006 mA, VCE = 13.94 V');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Base loop: IB = (VCC − VBE)/(RB + (β + 1)RE) = (20 − 0.7)/(430 + 51 × 1) = 40.12 µA',
      'IC = βIB = 50 × 40.12 µA = 2.006 mA',
      'IE = (β + 1)IB = 51 × 40.12 µA = 2.046 mA',
      'VE = IE × RE = 2.046 × 1 = 2.046 V, and VB = VE + VBE = 2.746 V',
      'VC = VCC − IC × RC = 20 − 2.006 × 2 = 15.99 V',
      'VCE = VC − VE = 15.99 − 2.046 = 13.94 V',
    ]);
  });

  it('voltage-divider bias by the exact method: the textbook circuit', () => {
    const r = solveBjt({ ...z, bias: 'divider', vcc: 22, beta: 100, vbe: 0.7, r1: 39, r2: 3.9, rc: 10, re: 1.5 });
    expect(r.vth).toBeCloseTo(2, 10);
    expect(r.rth).toBeCloseTo(3.5455, 4);
    expect(r.ib * 1000).toBeCloseTo(8.385, 3);
    expect(r.answer).toBe('Q-point: IC = 0.8385 mA, VCE = 12.35 V');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Thevenin voltage at the base: VTH = VCC × R2/(R1 + R2) = 22 × 3.9/(39 + 3.9) = 2 V',
      'Thevenin resistance: RTH = R1 ∥ R2 = (39 × 3.9)/(39 + 3.9) = 3.545 kΩ',
      'Base loop: IB = (VTH − VBE)/(RTH + (β + 1)RE) = (2 − 0.7)/(3.545 + 101 × 1.5) = 8.385 µA',
      'IC = βIB = 100 × 8.385 µA = 0.8385 mA',
      'IE = (β + 1)IB = 101 × 8.385 µA = 0.8468 mA',
      'VE = IE × RE = 0.8468 × 1.5 = 1.27 V, and VB = VE + VBE = 1.97 V',
      'VC = VCC − IC × RC = 22 − 0.8385 × 10 = 13.62 V',
      'VCE = VC − VE = 13.62 − 1.27 = 12.35 V',
    ]);
    expect(r.stiffLine).toBe('βRE = 150 kΩ is at least 10 × R2 = 39 kΩ, so the quick method (VB ≈ VCC × R2/(R1 + R2), ignoring the base current) would give nearly the same answer.');
    const soft = solveBjt({ ...z, bias: 'divider', vcc: 18, beta: 50, vbe: 0.7, r1: 82, r2: 22, rc: 5.6, re: 1.2 });
    expect(soft.answer).toBe('Q-point: IC = 1.978 mA, VCE = 4.5 V');
    expect(soft.stiffLine).toBe('βRE = 60 kΩ is less than 10 × R2 = 220 kΩ, so the quick method that ignores the base current would be noticeably off. The exact Thevenin method is used here.');
  });

  it('saturation and cut-off', () => {
    const sat = solveBjt({ ...z, bias: 'fixed', vcc: 12, beta: 200, vbe: 0.7, rb: 100, rc: 2.2 });
    expect(sat.region).toBe('saturation');
    expect(sat.answer).toBe('Saturated: IC ≈ 5.455 mA, VCE ≈ 0 V');
    expect(sat.lines.map((l) => l.text)).toEqual([
      'Base loop: IB = (VCC − VBE)/RB = (12 − 0.7)/100 = 113 µA',
      'If the transistor were active, IC = βIB = 200 × 113 µA = 22.6 mA',
      'But the circuit cannot supply more than IC(sat) ≈ VCC/RC = 12/2.2 = 5.455 mA',
      'So the transistor is saturated: IC ≈ IC(sat), VCE ≈ 0 V, and IC = βIB no longer holds',
    ]);
    expect(sat.regionLine).toBe('Saturation: βIB = 22.6 mA is more than IC(sat) = 5.455 mA, so the transistor is fully on and acts like a closed switch.');
    const off = solveBjt({ ...z, bias: 'divider', vcc: 10, beta: 100, vbe: 0.7, r1: 100, r2: 5, rc: 2, re: 1 });
    expect(off.region).toBe('cutoff');
    expect(off.answer).toBe('Cut-off: IC = 0, VCE = 10 V');
    expect(off.lines[2]!.text).toBe('VTH = 0.4762 V is not more than VBE = 0.7 V, so the base-emitter junction is not forward biased: IB = 0');
    expect(off.regionLine).toBe('Cut-off: the transistor is off and acts like an open switch.');
  });

  it('reading the fields', () => {
    const f = { vcc: '12', beta: '50', vbe: '0.7', rb: '240', r1: '39', r2: '3.9', rc: '2.2', re: '1' };
    expect(parseBjt('fixed', f).values).toEqual({ bias: 'fixed', vcc: 12, beta: 50, vbe: 0.7, rb: 240, r1: 0, r2: 0, rc: 2.2, re: 0 });
    expect(parseBjt('divider', f).values).toEqual({ bias: 'divider', vcc: 12, beta: 50, vbe: 0.7, rb: 0, r1: 39, r2: 3.9, rc: 2.2, re: 1 });
    expect(parseBjt('fixed', { ...f, rb: '' }).error).toBe('Type RB in kΩ.');
    expect(parseBjt('fixed', { ...f, rb: 'x' }).error).toBe('RB: "x" is not a number.');
    expect(parseBjt('fixed', { ...f, rc: '0' }).error).toBe('RC must be more than 0.');
    expect(parseBjt('fixed', { ...f, beta: '0.5' }).error).toBe('β must be at least 1.');
    expect(parseBjt('fixed', { ...f, vbe: '-1' }).error).toBe('VBE cannot be negative. Use about 0.7 V for silicon.');
    expect(parseBjt('fixed', { ...f, vbe: '5' }).error).toBe('VBE is too large: use 2 V or less.');
    expect(parseBjt('fixed', { ...f, vcc: '500' }).error).toBe('VCC is too large: use 100 V or less.');
    // A field the chosen circuit does not use is not read.
    expect(parseBjt('fixed', { ...f, re: 'junk' }).error).toBeUndefined();
    expect(parseBjt('emitter', { ...f, re: 'junk' }).error).toBe('RE: "junk" is not a number.');
    expect(parseBjt('fixed', { ...f, vbe: '0' }).values!.vbe).toBe(0);
    expect(BJT_BIASES.map((b) => b.id)).toEqual(['fixed', 'emitter', 'divider']);
    expect([showBjt(0), showBjt(-1.23456), showBjt(12345.6), showCurrent(0.04708), showCurrent(2.5), showCurrent(0)]).toEqual(['0', '−1.235', '12350', '47.08 µA', '2.5 mA', '0 mA']);
  });

  it('random circuits: Kirchhoff holds in the active region and every answer lies on the load line', () => {
    let seed = 31;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const counts = { active: 0, saturation: 0, cutoff: 0 };
    for (let t = 0; t < 600; t++) {
      const bias = (['fixed', 'emitter', 'divider'] as const)[t % 3]!;
      const input: BjtInput = {
        bias,
        vcc: 5 + Math.floor(rnd() * 20),
        beta: 30 + Math.floor(rnd() * 270),
        vbe: 0.7,
        rb: 50 + Math.floor(rnd() * 950),
        r1: 10 + Math.floor(rnd() * 190),
        r2: 1 + Math.floor(rnd() * 40),
        rc: 0.5 + Math.floor(rnd() * 100) / 10,
        re: 0.1 + Math.floor(rnd() * 30) / 10,
      };
      const r = solveBjt(input);
      counts[r.region]++;
      const re = bias === 'fixed' ? 0 : input.re;
      expect(r.vce).toBeGreaterThanOrEqual(0);
      expect(r.vce).toBeLessThanOrEqual(input.vcc + 1e-9);
      expect(r.ic).toBeLessThanOrEqual(r.icSat + 1e-9);
      if (r.region === 'active') {
        expect(r.ie).toBeCloseTo(r.ib + r.ic, 9);
        expect(r.ic).toBeCloseTo(input.beta * r.ib, 9);
        // Collector loop and base loop.
        expect(r.ic * input.rc + r.vce + r.ie * re).toBeCloseTo(input.vcc, 9);
        if (bias === 'divider') {
          // Node equation at the base: current down R1 = current down R2 + base current.
          expect((input.vcc - r.vb) / input.r1).toBeCloseTo(r.vb / input.r2 + r.ib, 9);
        } else expect(r.ib * input.rb + input.vbe + r.ie * re).toBeCloseTo(input.vcc, 9);
        expect(r.vb - r.ve).toBeCloseTo(input.vbe, 9);
        expect(r.vc - r.ve).toBeCloseTo(r.vce, 9);
      } else if (r.region === 'saturation') {
        expect(input.beta * r.ib).toBeGreaterThan(r.icSat - 1e-9);
        expect(r.vce).toBe(0);
      } else expect(r.ic).toBe(0);
    }
    expect(counts.active).toBeGreaterThan(100);
    expect(counts.saturation).toBeGreaterThan(20);
  });
});
