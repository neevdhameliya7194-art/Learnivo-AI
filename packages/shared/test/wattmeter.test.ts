import { describe, expect, it } from 'vitest';
import { parseWattmeter, solveWattmeter, wattmeterPower, type WattmeterMode, type WattmeterNature } from '../src/wattmeter';

const load = (vl: string, il: string, pf: string, nature: WattmeterNature = 'lagging') => {
  const p = parseWattmeter('load', vl, il, pf, nature, '', '');
  if (!p.values) throw new Error(p.error);
  return solveWattmeter(p.values);
};
const readings = (vl: string, w1: string, w2: string) => {
  const p = parseWattmeter('readings', vl, '', '', 'lagging', w1, w2);
  if (!p.values) throw new Error(p.error);
  return solveWattmeter(p.values);
};
const err = (mode: WattmeterMode, vl: string, il: string, pf: string, w1: string, w2: string) => parseWattmeter(mode, vl, il, pf, 'lagging', w1, w2).error;

describe('Two-wattmeter method', () => {
  it('400 V, 10 A at 0.8 lagging (textbook)', () => {
    const r = load('400', '10', '0.8');
    expect(r.phi).toBeCloseTo(36.8699, 3);
    expect(r.w1).toBeCloseTo(3971.28, 1);
    expect(r.w2).toBeCloseTo(1571.28, 1);
    expect(r.p).toBeCloseTo(5542.56, 1);
    expect(r.q).toBeCloseTo(4156.92, 1);
    expect(r.s).toBeCloseTo(6928.2, 1);
    expect(r.nature).toBe('lagging');
    expect(r.negative).toBeNull();
    expect(r.answer).toBe('At power factor 0.8 lagging the wattmeters read W1 = 3.971 kW and W2 = 1.571 kW: P = W1 + W2 = 5.543 kW and Q = √3(W1 − W2) = 4.157 kVAR.');
    expect(r.steps[1]).toBe('W1 = VL × IL × cos(30° − φ) = 400 × 10 × cos(−6.87°) = 3.971 kW.');
    expect(r.note).toContain('higher reading is W1 (lagging load)');
  });

  it('a leading load swaps the two readings and makes Q negative', () => {
    const lag = load('400', '10', '0.8');
    const lead = load('400', '10', '0.8', 'leading');
    expect(lead.w1).toBeCloseTo(lag.w2, 9);
    expect(lead.w2).toBeCloseTo(lag.w1, 9);
    expect(lead.q).toBeCloseTo(-lag.q, 9);
    expect(lead.phi).toBeCloseTo(-36.8699, 3);
    expect(lead.note).toContain('higher reading is W2 (leading load)');
  });

  it('power factor 0.5: one meter reads exactly zero', () => {
    const r = load('415', '20', '0.5');
    expect(r.w2).toBe(0);
    expect(r.zero).toBe('W2');
    expect(r.negative).toBeNull();
    expect(r.w1).toBeCloseTo(7188.0, 0);
    expect(r.note).toBe('At power factor 0.5 (φ = 60°) W2 reads zero and the other wattmeter carries all the power.');
    expect(load('415', '20', '0.5', 'leading').zero).toBe('W1');
  });

  it('power factor below 0.5: one reading is negative', () => {
    const r = load('400', '10', '0.3');
    expect(r.w2).toBeCloseTo(-868.6, 0);
    expect(r.negative).toBe('W2');
    expect(r.answer).toContain('W2 = −868.6 W');
    expect(load('400', '10', '0.3', 'leading').negative).toBe('W1');
    // Zero power factor: equal and opposite readings, no real power.
    const z = load('400', '10', '0');
    expect(z.w1).toBeCloseTo(2000, 6);
    expect(z.w2).toBeCloseTo(-2000, 6);
    expect(z.p).toBeCloseTo(0, 6);
  });

  it('unity power factor: equal readings', () => {
    const r = load('400', '10', '1', 'leading');
    expect(r.w1).toBeCloseTo(r.w2, 9);
    expect(r.nature).toBe('unity');
    expect(r.q).toBeCloseTo(0, 9);
    expect(r.answer).toContain('power factor 1 (unity)');
  });

  it('readings back to power factor and line current', () => {
    const r = readings('400', '2000', '1000');
    expect(r.phi).toBeCloseTo(30, 9);
    expect(r.pf).toBeCloseTo(Math.sqrt(3) / 2, 9);
    expect(r.il).toBeCloseTo(5, 9);
    expect(r.answer).toBe('Readings of 2 kW and 1 kW give P = 3 kW and φ = 30°: power factor 0.866 lagging, line current 5 A.');
    const neg = readings('400', '5000', '−1000');
    expect(neg.phi).toBeCloseTo(68.948, 2);
    expect(neg.negative).toBe('W2');
    expect(neg.il).toBeCloseTo(16.0728, 3);
    const lead = readings('400', '1000', '2000');
    expect(lead.nature).toBe('leading');
    expect(readings('440', '3000', '3000').nature).toBe('unity');
    expect(readings('400', '3000', '0').zero).toBe('W2');
  });

  it('independent check: P = √3 VL IL cos φ and the round trip from readings recovers the load', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 300; i++) {
      const vl = 100 + rnd() * 900;
      const il = 1 + rnd() * 99;
      const pf = 0.05 + rnd() * 0.95;
      const nature: WattmeterNature = rnd() < 0.5 ? 'lagging' : 'leading';
      const a = solveWattmeter({ mode: 'load', vl, il, pf, nature });
      const phi = Math.acos(pf) * (nature === 'leading' ? -1 : 1);
      expect(a.p).toBeCloseTo(Math.sqrt(3) * vl * il * pf, 6);
      expect(a.q).toBeCloseTo(Math.sqrt(3) * vl * il * Math.sin(phi), 6);
      // Direct phasor check: W1 = Re(V_RB × conj(I_R)), with V_R at 0°, V_B at +120°.
      const vph = vl / Math.sqrt(3);
      const vrb = [vph - vph * Math.cos((2 * Math.PI) / 3), -vph * Math.sin((2 * Math.PI) / 3)];
      const ir = [il * Math.cos(-phi), il * Math.sin(-phi)];
      expect(a.w1).toBeCloseTo(vrb[0]! * ir[0]! + vrb[1]! * ir[1]!, 6);
      const b = solveWattmeter({ mode: 'readings', vl, w1: a.w1, w2: a.w2 });
      expect(b.pf).toBeCloseTo(pf, 9);
      expect(b.il).toBeCloseTo(il, 6);
      expect(b.nature).toBe(nature);
    }
  });

  it('formats power in W and kW', () => {
    expect(wattmeterPower(868.6, 'W')).toBe('868.6 W');
    expect(wattmeterPower(-1234.6, 'VAR')).toBe('−1.235 kVAR');
  });

  it('rejects every kind of mistake', () => {
    expect(err('load', '', '10', '0.8', '', '')).toBe('Type the line voltage in volts as a positive number, like 400.');
    expect(err('load', '-400', '10', '0.8', '', '')).toBe('Type the line voltage in volts as a positive number, like 400.');
    expect(err('load', '2000000', '10', '0.8', '', '')).toBe('Use a line voltage of at most 1,000,000 V.');
    expect(err('load', '400', '0', '0.8', '', '')).toBe('Type the line current in amperes as a positive number, like 10.');
    expect(err('load', '400', '2e7', '0.8', '', '')).toBe('Type the line current in amperes as a positive number, like 10.');
    expect(err('load', '400', '2000000', '0.8', '', '')).toBe('Use a line current of at most 1,000,000 A.');
    expect(err('load', '400', '10', '1.2', '', '')).toBe('The power factor is a number from 0 to 1, like 0.8.');
    expect(err('load', '400', '10', 'x', '', '')).toBe('The power factor is a number from 0 to 1, like 0.8.');
    expect(err('readings', '400', '', '', 'abc', '1000')).toBe('Type the reading of W1 in watts, like 2000. Use a minus sign if it reads backwards.');
    expect(err('readings', '400', '', '', '2000', '')).toBe('Type the reading of W2 in watts, like 1000. Use a minus sign if it reads backwards.');
    expect(err('readings', '400', '', '', '2000000000', '1')).toBe('Use readings of at most 1,000,000,000 W.');
    expect(err('readings', '400', '', '', '1000', '-1000')).toBe('W1 + W2 is the total power taken by the load, so it must be more than zero. One reading may be negative, but not by more than the other is positive.');
    expect(err('readings', '400', '', '', '-500', '200')).toContain('must be more than zero');
    expect(err('readings', '400', '', '', '1000', '−200')).toBeUndefined();
  });
});
