import { describe, expect, it } from 'vitest';
import { RECTIFIERS, parseRectifier, showRect, solveRectifier } from '../src/rectifier';

describe('rectifiers', () => {
  it('half-wave from a 12 V secondary with ideal diodes', () => {
    const r = solveRectifier({ kind: 'half', vrms: 12, load: 100, frequency: 50, drop: 0 });
    expect(r.answer).toBe('Vdc = 5.402 V, Idc = 54.02 mA, ripple factor 1.211');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Peak secondary voltage: Vm = √2 × Vrms = 1.414 × 12 = 16.97 V',
      'Ideal diodes drop nothing, so the peak load voltage is Vp = Vm = 16.97 V',
      'Average (DC) load voltage: Vdc = Vp/π = 0.3183 × 16.97 = 5.402 V',
      'RMS load voltage: Vrms = Vp/2 = 8.485 V',
      'DC load current: Idc = Vdc/RL = 5.402/100 = 54.02 mA',
      'DC power in the load: Pdc = Vdc × Idc = 291.8 mW',
      'Ripple factor: γ = √((Vrms/Vdc)² − 1) = √((8.485/5.402)² − 1) = 1.211',
      'Rectification efficiency: η = Pdc/Pac = (Vdc/Vrms)² = 40.53%',
      'Peak inverse voltage: each diode must stand PIV = Vm = 16.97 V when it is off',
      'Ripple frequency: one pulse per cycle, so it is the supply frequency, 50 Hz',
    ]);
  });

  it('centre-tap and bridge: twice the DC, a different PIV', () => {
    const c = solveRectifier({ kind: 'centre', vrms: 12, load: 100, frequency: 50, drop: 0 });
    expect(c.answer).toBe('Vdc = 10.8 V, Idc = 108 mA, ripple factor 0.4834');
    expect(c.lines[7]!.text).toBe('Rectification efficiency: η = Pdc/Pac = (Vdc/Vrms)² = 81.06%');
    expect(c.lines[8]!.text).toBe('Peak inverse voltage: the diode that is off sees both halves of the secondary, so each diode must stand PIV = 2Vm = 33.94 V');
    expect(c.lines[9]!.text).toBe('Ripple frequency: both half-cycles reach the load, so it is 2 × 50 = 100 Hz');
    const b = solveRectifier({ kind: 'bridge', vrms: 230, load: 10, frequency: 60, drop: 0 });
    expect(b.lines[2]!.text).toBe('Average (DC) load voltage: Vdc = 2Vp/π = 0.6366 × 325.3 = 207.1 V');
    expect(b.lines[4]!.text).toBe('DC load current: Idc = Vdc/RL = 207.1/10 = 20.71 A');
    expect(b.lines[5]!.text).toBe('DC power in the load: Pdc = Vdc × Idc = 4288 W');
    expect(b.lines[8]!.text).toBe('Peak inverse voltage: each diode must stand PIV = Vm = 325.3 V when it is off');
    expect(b.rippleFrequency).toBe(120);
  });

  it('the 0.7 V approximation: one drop, or two in a bridge', () => {
    expect(solveRectifier({ kind: 'half', vrms: 12, load: 100, frequency: 50, drop: 0.7 }).lines[1]!.text).toBe('Peak load voltage: Vp = Vm − 0.7 = 16.97 − 0.7 = 16.27 V');
    expect(solveRectifier({ kind: 'centre', vrms: 12, load: 100, frequency: 50, drop: 0.7 }).answer).toBe('Vdc = 10.36 V, Idc = 103.6 mA, ripple factor 0.4834');
    const b = solveRectifier({ kind: 'bridge', vrms: 12, load: 100, frequency: 50, drop: 0.7 });
    expect(b.lines[1]!.text).toBe('Peak load voltage: Vp = Vm − 2 × 0.7 = 16.97 − 1.4 = 15.57 V (two diodes conduct in series)');
    expect(b.answer).toBe('Vdc = 9.913 V, Idc = 99.13 mA, ripple factor 0.4834');
  });

  it('reading the fields', () => {
    expect(parseRectifier('half', '12', '100', '50', 0).values).toEqual({ kind: 'half', vrms: 12, load: 100, frequency: 50, drop: 0 });
    expect(parseRectifier('half', '', '100', '50', 0).error).toBe('Type the secondary voltage in volts RMS.');
    expect(parseRectifier('half', '12', 'x', '50', 0).error).toBe('Load resistance: "x" is not a positive number.');
    expect(parseRectifier('half', '12', '0', '50', 0).error).toBe('Load resistance must be more than 0.');
    expect(parseRectifier('half', '12', '100', '', 0).error).toBe('Type the supply frequency in Hz.');
    expect(parseRectifier('half', '-5', '100', '50', 0).error).toBe('Secondary voltage: "-5" is not a positive number.');
    expect(parseRectifier('half', '200000', '100', '50', 0).error).toBe('Secondary voltage is too large: use 100,000 or less.');
    expect(parseRectifier('bridge', '0.9', '100', '50', 0.7).error).toBe('The peak voltage 1.273 V is not more than the diode drop of 1.4 V, so the diodes never conduct. Use a higher voltage.');
    expect(parseRectifier('bridge', '0.9', '100', '50', 0).values).toBeDefined();
    expect(RECTIFIERS.map((x) => x.id)).toEqual(['half', 'centre', 'bridge']);
    expect([showRect(0), showRect(1234.56), showRect(0.48343)]).toEqual(['0', '1235', '0.4834']);
  });

  it('random supplies: the averages match the waveform added up point by point', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const steps = 20000;
    for (let t = 0; t < 60; t++) {
      const kind = (['half', 'centre', 'bridge'] as const)[t % 3]!;
      const vrms = 5 + Math.floor(rnd() * 300);
      const load = 10 + Math.floor(rnd() * 5000);
      const r = solveRectifier({ kind, vrms, load, frequency: 50, drop: 0 });
      let sum = 0;
      let squares = 0;
      for (let i = 0; i < steps; i++) {
        const s = r.vm * Math.sin((2 * Math.PI * (i + 0.5)) / steps);
        const v = kind === 'half' ? Math.max(0, s) : Math.abs(s);
        sum += v;
        squares += v * v;
      }
      const mean = sum / steps;
      const rms = Math.sqrt(squares / steps);
      expect(Math.abs(r.vdc - mean) / mean).toBeLessThan(1e-6);
      expect(Math.abs(r.vrmsOut - rms) / rms).toBeLessThan(1e-6);
      // Ripple: the RMS of what is left after the average is taken away.
      expect(r.ripple).toBeCloseTo(Math.sqrt(rms * rms - mean * mean) / mean, 5);
      expect(r.idc * load).toBeCloseTo(r.vdc, 9);
      expect(r.efficiency).toBeCloseTo(kind === 'half' ? 400 / Math.PI ** 2 : 800 / Math.PI ** 2, 9);
      expect(r.piv).toBeCloseTo(kind === 'centre' ? 2 * r.vm : r.vm, 9);
    }
  });
});
