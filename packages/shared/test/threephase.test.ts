import { describe, expect, it } from 'vitest';
import { parseThreePhase, showAc, showPower, solveThreePhase } from '../src/threephase';

describe('balanced three-phase loads', () => {
  it('star: 400 V line, 8 + j6 Ω per phase', () => {
    const r = solveThreePhase({ connection: 'star', vl: 400, r: 8, x: 6 });
    expect(r.z).toBe(10);
    expect(r.vph).toBeCloseTo(230.94, 2);
    expect(r.iph).toBeCloseTo(23.094, 3);
    expect(r.il).toBeCloseTo(23.094, 3);
    expect(r.pf).toBeCloseTo(0.8, 12);
    expect(r.nature).toBe('lagging');
    expect(r.p).toBeCloseTo(12800, 6);
    expect(r.q).toBeCloseTo(9600, 6);
    expect(r.s).toBeCloseTo(16000, 6);
    expect(r.lines.map((l) => l.text)).toEqual([
      'Impedance of each phase: |Z| = √(R² + X²) = √(8² + 6²) = 10 Ω, angle 36.87°',
      'Phase voltage: Vph = VL/√3 = 400/√3 = 230.94 V',
      'Phase current: Iph = Vph/|Z| = 230.94/10 = 23.094 A',
      'Line current: IL = Iph = 23.094 A (each line feeds one phase)',
      'Power factor: cos φ = R/|Z| = 8/10 = 0.8 lagging',
      'Real power: P = √3 × VL × IL × cos φ = √3 × 400 × 23.094 × 0.8 = 12.8 kW',
      'Reactive power: Q = √3 × VL × IL × sin φ = √3 × 400 × 23.094 × 0.6 = 9.6 kVAR (absorbed by the inductive load)',
      'Apparent power: S = √3 × VL × IL = √3 × 400 × 23.094 = 16 kVA',
      'Check: P = 3 × Iph² × R = 3 × 23.094² × 8 = 12.8 kW',
    ]);
    expect(r.other.line).toBe('Connected in delta instead, the same impedances would draw a line current of 69.282 A and 38.4 kW: three times as much.');
  });

  it('delta: the same impedances take three times the power', () => {
    const r = solveThreePhase({ connection: 'delta', vl: 400, r: 8, x: 6 });
    expect(r.vph).toBe(400);
    expect(r.iph).toBeCloseTo(40, 10);
    expect(r.il).toBeCloseTo(69.282, 3);
    expect(r.p).toBeCloseTo(38400, 6);
    expect(r.lines[1]!.text).toBe('Phase voltage: Vph = VL = 400 V (each impedance is connected across two lines)');
    expect(r.lines[3]!.text).toBe('Line current: IL = √3 × Iph = √3 × 40 = 69.282 A');
    expect(r.other.line).toBe('Connected in star instead, the same impedances would draw a line current of 23.094 A and 12.8 kW: one third as much.');
  });

  it('resistive and capacitive loads', () => {
    const res = solveThreePhase({ connection: 'star', vl: 415, r: 20, x: 0 });
    expect(res.nature).toBe('unity');
    expect(res.q).toBe(0);
    expect(res.lines[0]!.text).toBe('Impedance of each phase: Z = R = 20 Ω (purely resistive, angle 0°)');
    expect(res.lines[4]!.text).toBe('Power factor: cos φ = R/|Z| = 1 (unity)');
    expect(res.lines[6]!.text).toBe('Reactive power: Q = 0, because the load has no reactance');
    expect(res.p).toBeCloseTo((415 * 415) / 20, 6);
    const cap = solveThreePhase({ connection: 'delta', vl: 230, r: 12, x: -16 });
    expect(cap.nature).toBe('leading');
    expect(cap.pf).toBeCloseTo(0.6, 12);
    expect(cap.q).toBeLessThan(0);
    expect(cap.lines[0]!.text).toContain('√(12² + 16²) = 20 Ω, angle −53.13°');
    expect(cap.lines[6]!.text).toContain('(supplied by the capacitive load)');
    const pure = solveThreePhase({ connection: 'star', vl: 400, r: 0, x: 10 });
    expect(pure.p).toBeCloseTo(0, 9);
    expect(pure.pf).toBe(0);
  });

  it('formatting and reading mistakes', () => {
    expect(showAc(-53.1301)).toBe('−53.13');
    expect(showPower(999.5, 'W')).toBe('999.5 W');
    expect(showPower(12800, 'W')).toBe('12.8 kW');
    expect(parseThreePhase('400', '8', '6')).toEqual({ vl: 400, r: 8, x: 6 });
    expect(parseThreePhase('400', '8', '')).toEqual({ vl: 400, r: 8, x: 0 });
    expect(parseThreePhase('400', '12', '−16')).toEqual({ vl: 400, r: 12, x: -16 });
    expect(parseThreePhase('0', '8', '6').error).toContain('line voltage');
    expect(parseThreePhase('volts', '8', '6').error).toContain('line voltage');
    expect(parseThreePhase('400', '-8', '6').error).toContain('resistance');
    expect(parseThreePhase('400', '8', 'j6').error).toContain('reactance');
    expect(parseThreePhase('400', '0', '0').error).toBe('The impedance cannot be zero: give a resistance, a reactance or both.');
    expect(parseThreePhase('2000000', '8', '6').error).toContain('at most 1,000,000 V');
  });

  it('random loads: the power triangle closes, both power formulas agree, and delta takes three times star', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const vl = 100 + rnd() * 900;
      const r = rnd() * 50;
      const x = (rnd() - 0.5) * 100;
      if (r === 0 && x === 0) continue;
      const star = solveThreePhase({ connection: 'star', vl, r, x });
      const delta = solveThreePhase({ connection: 'delta', vl, r, x });
      for (const c of [star, delta]) {
        expect(Math.hypot(c.p, c.q) / c.s).toBeCloseTo(1, 12);
        expect(c.p).toBeCloseTo(3 * c.iph * c.iph * r, 6);
        expect(c.q).toBeCloseTo(3 * c.iph * c.iph * x, 6);
        expect(c.s).toBeCloseTo(3 * c.vph * c.iph, 6);
        expect(c.pf).toBeGreaterThanOrEqual(0);
        expect(c.pf).toBeLessThanOrEqual(1);
      }
      expect(delta.p).toBeCloseTo(3 * star.p, 5);
      expect(delta.il).toBeCloseTo(3 * star.il, 8);
      expect(star.other.p).toBeCloseTo(delta.p, 6);
      expect(delta.other.il).toBeCloseTo(star.il, 8);
    }
  });
});
