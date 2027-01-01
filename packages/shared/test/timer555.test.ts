import { describe, expect, it } from 'vitest';
import { parseTimer555, showFreq555, showTime555, solveTimer555, timer555Voltage } from '../src/timer555';

const run = (...a: Parameters<typeof parseTimer555>) => {
  const p = parseTimer555(...a);
  if (!p.values) throw new Error(p.error);
  return solveTimer555(p.values);
};

describe('555 timer', () => {
  it('astable: textbook 0.693 and 1.44 formulas', () => {
    const r = run('astable', '10', '68', '10', '9');
    // t_high = 0.693 (R1 + R2) C, t_low = 0.693 R2 C, f = 1.44 / ((R1 + 2R2) C).
    expect(r.tHigh).toBeCloseTo(0.693 * 78e3 * 10e-6, 3);
    expect(r.tLow).toBeCloseTo(0.693 * 68e3 * 10e-6, 3);
    expect(r.freq).toBeCloseTo(1.443 / (146e3 * 10e-6), 3);
    expect(r.answer).toBe('f = 0.9881 Hz: high for 540.7 ms, low for 471.3 ms, duty cycle 53.42%.');
    expect(r.lines[3]).toBe('Duty cycle = t_high / T = 53.42%, always above 50% without the diode.');
    expect(r.lines[4]).toBe('The first high time starts from 0 V, not Vcc/3: (R1 + R2) C ln 3 = 856.9 ms.');
  });

  it('a diode across R2 allows a 50% duty cycle', () => {
    const r = run('diode', '7.2', '7.2', '0.1', '5');
    expect(r.duty).toBeCloseTo(0.5, 12);
    expect(r.answer).toBe('f = 1.002 kHz: high for 499.1 µs, low for 499.1 µs, duty cycle 50%.');
  });

  it('monostable: T = RC ln 3 ≈ 1.1RC', () => {
    const r = run('mono', '100', 'ignored', '1', '12');
    expect(r.tHigh).toBeCloseTo(0.1 * Math.log(3), 12);
    expect(r.answer).toBe('Each trigger gives one high pulse of T = 1.1RC = 109.9 ms.');
    expect(r.freq).toBe(0);
  });

  it('the drawn waveform crosses the thresholds exactly where the output switches', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let k = 0; k < 100; k++) {
      const mode = (['astable', 'diode', 'mono'] as const)[k % 3]!;
      const r = run(mode, String(0.5 + rnd() * 100), String(0.5 + rnd() * 100), String(0.001 + rnd() * 10), String(5 + rnd() * 10));
      const v = r.input.vcc;
      for (const p of r.phases) {
        const end = p.target + (p.from - p.target) * Math.exp(-(p.end - p.start) / p.tau);
        if (p.high) expect(end).toBeCloseTo((2 * v) / 3, 9);
        else if (mode !== 'mono') expect(end).toBeCloseTo(v / 3, 9);
        expect(timer555Voltage(r, (p.start + p.end) / 2)).toBeGreaterThanOrEqual(0);
      }
      if (mode !== 'mono') {
        expect(r.period).toBeCloseTo(r.tHigh + r.tLow, 12);
        if (mode === 'astable') expect(r.duty).toBeGreaterThan(0.5);
        // Independent: step the RC equation numerically through one steady cycle.
        const tau = (mode === 'diode' ? r.input.r1 : r.input.r1 + r.input.r2) * r.input.c * 1e-3;
        let vc = v / 3;
        let t = 0;
        const dt = tau / 20000;
        while (vc < (2 * v) / 3) {
          vc += ((v - vc) / tau) * dt;
          t += dt;
        }
        expect(Math.abs(t - r.tHigh) / r.tHigh).toBeLessThan(1e-3);
      }
    }
  });

  it('units', () => {
    expect(showTime555(2.5e-6)).toBe('2.5 µs');
    expect(showTime555(1.5)).toBe('1.5 s');
    expect(showFreq555(2.5e6)).toBe('2.5 MHz');
  });

  it('clear mistakes', () => {
    expect(parseTimer555('astable', '0', '1', '1', '9').error).toBe('R1 must be a number from 0.1 to 10,000 kΩ.');
    expect(parseTimer555('mono', '', '1', '1', '9').error).toBe('R must be a number from 0.1 to 10,000 kΩ.');
    expect(parseTimer555('astable', '1', 'x', '1', '9').error).toBe('R2 must be a number from 0.1 to 10,000 kΩ.');
    expect(parseTimer555('diode', '1', '1', '0', '9').error).toBe('C must be a number from 0.0001 to 10,000 µF.');
    expect(parseTimer555('astable', '1', '1', '1', '20').error).toBe('The supply must be from 4.5 to 16 V, the range of a standard 555.');
    expect(parseTimer555('mono', '1', '', '1', '9').values?.r2).toBe(0);
  });
});
