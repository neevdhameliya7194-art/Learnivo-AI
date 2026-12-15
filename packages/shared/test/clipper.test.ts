import { describe, expect, it } from 'vitest';
import { CLIPPER_KINDS, clipperOut, fmtClipper, parseClipper, solveClipper, type ClipperKind } from '../src/clipper';

const run = (...a: Parameters<typeof parseClipper>) => {
  const p = parseClipper(...a);
  if (!p.values) throw new Error(p.error);
  return solveClipper(p.values);
};

describe('Diode clippers and clampers', () => {
  it('a silicon diode clips a 10 V sine at 0.7 V (textbook)', () => {
    const r = run('above', '10', '0.7', '0', '');
    expect(r.upper).toBeCloseTo(0.7, 12);
    expect([r.min, r.max]).toEqual([-10, 0.7]);
    expect(r.answer).toBe('vout swings from −10 V to 0.7 V (10.7 V peak to peak); a diode conducts for 47.77% of each cycle.');
    expect(r.steps[1]).toBe('The top is cut while Vm·sin ωt > 0.7: from ωt = 4.014° to 176°.');
  });

  it('an ideal diode at 0 V is a half-wave rectifier: average −Vm/π, conducting half the cycle', () => {
    const r = run('above', '5', '0', '0', '');
    expect(r.avg).toBeCloseTo(-5 / Math.PI, 12);
    expect(r.conducting).toBeCloseTo(0.5, 12);
    expect(run('below', '5', '0', '0', '').avg).toBeCloseTo(5 / Math.PI, 12);
  });

  it('biased and two-level clippers', () => {
    const below = run('below', '10', '0.7', '-3', '');
    expect([below.min, below.max]).toEqual([-3.7, 10]);
    expect(below.answer).toBe('vout swings from −3.7 V to 10 V (13.7 V peak to peak); a diode conducts for 37.94% of each cycle.');
    const both = run('both', '12', '0.7', '5', '-3');
    expect([both.lower, both.upper]).toEqual([-3.7, 5.7]);
    expect(both.pp).toBeCloseTo(9.4, 12);
    // A positive lower level cuts through 0°.
    expect(run('below', '10', '0.7', '3', '').steps[1]).toBe('The bottom is cut while Vm·sin ωt < 2.3: from ωt = 166.7° through 360° (0°) to 13.3°.');
  });

  it('a level beyond the peak never clips', () => {
    const r = run('above', '5', '0.7', '6', '');
    expect(r.conducting).toBe(0);
    expect(r.pp).toBe(10);
    expect(r.avg).toBe(0);
    expect(r.steps[0]).toBe('Upper clipping level = Vref + Vγ = 6 + 0.7 = 6.7 V, not below the 5 V peak, so the top is never cut.');
  });

  it('clampers shift the wave and keep its peak-to-peak value', () => {
    const pos = run('posclamp', '10', '0.7', '0', '');
    expect(pos.shift).toBeCloseTo(9.3, 12);
    expect(pos.min).toBeCloseTo(-0.7, 12);
    expect(pos.answer).toBe('vout swings from −0.7 V to 19.3 V (20 V peak to peak, unchanged); the whole wave is shifted up by 9.3 V.');
    const neg = run('negclamp', '10', '0.7', '2', '');
    expect(neg.max).toBeCloseTo(2.7, 12);
    expect(neg.answer).toBe('vout swings from −17.3 V to 2.7 V (20 V peak to peak, unchanged); the whole wave is shifted down by 7.3 V.');
    expect(pos.conducting).toBeNull();
  });

  it('exact averages and conduction match a fine numerical sweep on random circuits', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 120; t++) {
      const kind: ClipperKind = CLIPPER_KINDS[Math.floor(rnd() * 5)]!;
      const vm = 1 + rnd() * 20;
      const vd = [0, 0.3, 0.7][Math.floor(rnd() * 3)]!;
      const v1 = (rnd() - 0.4) * 25;
      const v2 = v1 - 1 - rnd() * 20;
      const p = parseClipper(kind, String(vm), String(vd), String(v1), String(v2));
      if (!p.values) continue;
      const r = solveClipper(p.values);
      const N = 20000;
      let sum = 0;
      let cut = 0;
      for (let k = 0; k < N; k++) {
        const vin = vm * Math.sin(((k + 0.5) / N) * 2 * Math.PI);
        const out = clipperOut(p.values, vin);
        sum += out;
        if (Math.abs(out - vin) > 1e-12) cut++;
      }
      expect(r.avg).toBeCloseTo(sum / N, 3);
      if (r.conducting !== null) expect(r.conducting).toBeCloseTo(cut / N, 3);
      // The plotted samples obey the same rule, and the output stays within its stated range.
      for (const [, vin, out] of r.samples) {
        expect(out).toBeCloseTo(clipperOut(p.values, vin), 12);
        expect(out).toBeGreaterThanOrEqual(r.min - 1e-9);
        expect(out).toBeLessThanOrEqual(r.max + 1e-9);
      }
      if (r.shift !== null) expect(r.pp).toBeCloseTo(2 * vm, 9);
    }
  });

  it('formats to four significant figures with a real minus sign', () => {
    expect(fmtClipper(-2.84090064)).toBe('−2.841');
    expect(fmtClipper(1e-12)).toBe('0');
  });

  it('clear mistakes', () => {
    expect(parseClipper('above', '0', '0.7', '0', '').error).toBe('Type the peak input voltage Vm, a number from 0.1 to 100 V.');
    expect(parseClipper('above', 'ten', '0.7', '0', '').error).toBe('Type the peak input voltage Vm, a number from 0.1 to 100 V.');
    expect(parseClipper('above', '10', '1.5', '0', '').error).toBe('The diode drop Vγ must be between 0 and 1 V (0 for an ideal diode, 0.7 for silicon).');
    expect(parseClipper('above', '10', '0.7', 'x', '').error).toBe('Type the bias battery in volts, between −100 and 100 (0 for none).');
    expect(parseClipper('both', '10', '0.7', '5', '200').error).toBe('Type the lower battery V2 in volts, between −100 and 100.');
    expect(parseClipper('both', '10', '0.7', '1', '3').error).toBe('The lower clipping level V2 − Vγ must be below the upper level V1 + Vγ.');
    expect(parseClipper('above', '10', '0.7', '', '').values!.vref).toBe(0);
    expect(parseClipper('below', '10', '0.7', '−3', '').values!.vref).toBe(-3);
  });
});
