import { describe, expect, it } from 'vitest';
import { amHz, amWatts, parseAmMod, solveAmMod } from '../src/ammod';

const run = (...a: Parameters<typeof parseAmMod>) => {
  const p = parseAmMod(...a);
  if (!p.values) throw new Error(p.error);
  return solveAmMod(p.values);
};

describe('Amplitude modulation', () => {
  it('textbook: Ac = 100 V, μ = 0.5, R = 50 Ω gives Pc = 100 W and Pt = 112.5 W', () => {
    const r = run('amps', '100', '50', '1000', '5', '50');
    expect(r.mu).toBe(0.5);
    expect(r.pc).toBeCloseTo(100, 10);
    expect(r.pt).toBeCloseTo(112.5, 10);
    expect(r.pSide).toBeCloseTo(6.25, 10);
    expect(r.efficiency).toBeCloseTo(1 / 9, 12);
    expect(r.vmax).toBe(150);
    expect(r.vmin).toBe(50);
    expect(r.lsb).toBe(995_000);
    expect(r.usb).toBe(1_005_000);
    expect(r.bandwidth).toBe(10_000);
    expect(r.answer).toBe('μ = 0.5 (50% modulation): side frequencies at 995 kHz and 1.005 MHz of 25 V each, bandwidth 10 kHz; total power 112.5 W, of which 12.5 W (11.11%) is in the sidebands.');
  });

  it('full modulation puts one third of the power in the sidebands and raises the current by √1.5', () => {
    const r = run('amps', '10', '10', '500', '1', '1');
    expect(r.efficiency).toBeCloseTo(1 / 3, 12);
    expect(r.currentRatio).toBeCloseTo(Math.sqrt(1.5), 12);
    expect(r.vmin).toBe(0);
    expect(r.over).toBe(false);
  });

  it('reads μ from the envelope: Vmax 15 V and Vmin 5 V give μ = 0.5 and Ac = 10 V', () => {
    const r = run('envelope', '15', '5', '100', '2', '10');
    expect(r.mu).toBe(0.5);
    expect(r.input.ac).toBe(10);
    expect(r.input.am).toBe(5);
    expect(r.vmax).toBe(15);
    expect(r.vmin).toBe(5);
  });

  it('flags overmodulation when Am > Ac', () => {
    const r = run('amps', '10', '15', '1000', '5', '50');
    expect(r.over).toBe(true);
    expect(r.answer).toContain('150% modulation, overmodulated');
    expect(r.vmin).toBe(-5);
  });

  it('the powers match a numerical mean of s(t)²/R over one message period', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 20; t++) {
      const ac = 1 + rnd() * 20;
      const am = rnd() * ac * 1.2;
      const fm = 1;
      const k = 5 + Math.floor(rnd() * 20); // fc = k·fm keeps the period exact
      const R = 1 + rnd() * 100;
      const res = solveAmMod({ mode: 'amps', ac, am, fc: k * fm, fm, r: R });
      const N = 20000;
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const tt = i / N;
        const s = ac * (1 + (am / ac) * Math.cos(2 * Math.PI * fm * tt)) * Math.cos(2 * Math.PI * k * fm * tt);
        sum += (s * s) / R;
      }
      expect(sum / N).toBeCloseTo(res.pt, 6);
      expect(res.pc + 2 * res.pSide).toBeCloseTo(res.pt, 10);
      expect(res.efficiency).toBeCloseTo((2 * res.pSide) / res.pt, 12);
    }
  });

  it('formats frequencies and powers', () => {
    expect(amHz(500)).toBe('500 Hz');
    expect(amHz(2_500_000)).toBe('2.5 MHz');
    expect(amHz(3e9)).toBe('3 GHz');
    expect(amWatts(0.25)).toBe('250 mW');
    expect(amWatts(1500)).toBe('1.5 kW');
  });

  it('clear mistakes', () => {
    expect(parseAmMod('amps', '0', '1', '100', '1', '50').error).toBe('The carrier amplitude Ac is a number of volts above 0 and up to 100000.');
    expect(parseAmMod('amps', '10', '-1', '100', '1', '50').error).toBe('The message amplitude Am is a number of volts from 0 to 100000.');
    expect(parseAmMod('envelope', 'x', '1', '100', '1', '50').error).toBe('Vmax, the peak of the envelope, is a number of volts above 0 and up to 100000.');
    expect(parseAmMod('envelope', '10', '-2', '100', '1', '50').error).toBe('Vmin, the trough of the envelope, is a number of volts, 0 or more.');
    expect(parseAmMod('envelope', '10', '12', '100', '1', '50').error).toBe('Vmin cannot be larger than Vmax.');
    expect(parseAmMod('amps', '10', '5', '0', '1', '50').error).toBe('The carrier frequency fc is a number of kHz above 0.');
    expect(parseAmMod('amps', '10', '5', '100', '', '50').error).toBe('The message frequency fm is a number of kHz above 0.');
    expect(parseAmMod('amps', '10', '5', '100', '100', '50').error).toBe('The carrier frequency must be higher than the message frequency (usually far higher).');
    expect(parseAmMod('amps', '10', '5', '100', '1', '0').error).toBe('The load resistance R is a number of ohms above 0 and up to 1000000.');
  });
});
