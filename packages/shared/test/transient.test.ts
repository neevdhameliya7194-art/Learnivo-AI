import { describe, expect, it } from 'vitest';
import { parseTransient, showAmps, showMs, solveTransient } from '../src/transient';

const run = (...a: Parameters<typeof parseTransient>) => {
  const p = parseTransient(...a);
  if (!p.values) throw new Error(p.error);
  return solveTransient(p.values);
};

describe('RC and RL transients', () => {
  it('an RC circuit charging: one time constant reaches 63.2%', () => {
    const r = run('rc', 'rise', '10', '1000', '100', '100');
    expect(r.tauMs).toBeCloseTo(100, 10);
    expect(r.answer).toBe('v_C at 100 ms = 6.321 V');
    expect(r.percent).toBeCloseTo(63.21, 2);
    expect(showAmps(r.other)).toBe('3.679 mA');
    expect(r.lines[0]).toBe('τ = R × C = 1000 Ω × 100 µF = 100 ms');
    expect(r.lines[5]).toBe('Energy stored = ½CV² = 1.998 mJ');
    expect(r.table.map((row) => Math.round(row.percent * 10) / 10)).toEqual([0, 63.2, 86.5, 95, 98.2, 99.3]);
  });

  it('an RC circuit discharging: the current flows the other way', () => {
    const r = run('rc', 'decay', '5', '10000', '10', '200');
    expect(r.answer).toBe('v_C at 200 ms = 0.6767 V');
    expect(r.other).toBeLessThan(0);
    expect(r.lines[4]).toBe('Current i = −(V/R) e^(−t/τ) = −67.67 µA (flowing out of the capacitor)');
    expect(r.table.map((row) => Math.round(row.percent * 10) / 10)).toEqual([100, 36.8, 13.5, 5, 1.8, 0.7]);
  });

  it('an RL circuit building up current, and letting it go', () => {
    const r = run('rl', 'rise', '12', '100', '500', '10');
    expect(r.tauMs).toBeCloseTo(5, 10);
    expect(r.lines[0]).toBe('τ = L ÷ R = 500 mH ÷ 100 Ω = 5 ms');
    expect(r.lines[1]).toBe('Final current = V ÷ R = 12 V ÷ 100 Ω = 120 mA');
    expect(r.answer).toBe('i_L at 10 ms = 103.8 mA');
    expect(r.other).toBeCloseTo(12 * Math.exp(-2), 10);
    const d = run('rl', 'decay', '12', '100', '500', '5');
    expect(d.answer).toBe('i_L at 5 ms = 44.15 mA');
    expect(d.other).toBeLessThan(0);
  });

  it('values stay between 0 and the final value, rising and falling monotonically', () => {
    let prevRise = -1;
    let prevDecay = Infinity;
    for (let t = 0; t <= 1000; t += 25) {
      const up = run('rc', 'rise', '9', '2200', '47', String(t)).value;
      const down = run('rc', 'decay', '9', '2200', '47', String(t)).value;
      expect(up).toBeGreaterThanOrEqual(prevRise);
      expect(down).toBeLessThanOrEqual(prevDecay);
      expect(up).toBeLessThanOrEqual(9);
      expect(up + down).toBeCloseTo(9, 10);
      prevRise = up;
      prevDecay = down;
    }
  });

  it('readable units and clear mistakes', () => {
    expect(showMs(0.5)).toBe('500 µs');
    expect(showMs(2500)).toBe('2.5 s');
    expect(parseTransient('rc', 'rise', '', '1', '1', '1').error).toBe('Enter the voltage (V).');
    expect(parseTransient('rc', 'rise', '5', '0', '1', '1').error).toBe('The resistance (Ω) must be more than 0.');
    expect(parseTransient('rl', 'rise', '5', '10', 'abc', '1').error).toBe('The inductance (mH) "abc" is not a number. Use digits, such as 4.7.');
    expect(parseTransient('rc', 'rise', '5', '10', '1', '0').values?.ms).toBe(0);
  });
});
