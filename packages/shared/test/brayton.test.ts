import { describe, expect, it } from 'vitest';
import { parseBrayton, solveBrayton } from '../src/brayton';

const run = (...a: Parameters<typeof parseBrayton>) => {
  const p = parseBrayton(...a);
  if (!p.values) throw new Error(p.error);
  return solveBrayton(p.values);
};

describe('Brayton cycle', () => {
  it('the ideal cycle: efficiency 1 − rp^(−(γ−1)/γ), independent of temperatures', () => {
    const r = run('300', '1300', '10', '100', '100');
    expect(r.eta).toBeCloseTo(1 - Math.pow(10, -0.4 / 1.4), 12);
    expect(r.t2).toBeCloseTo(300 * Math.pow(10, 0.4 / 1.4), 9);
    expect(r.wnet).toBeCloseTo(r.wt - r.wc, 12);
    expect(run('290', '1100', '10', '100', '100').eta).toBeCloseTo(r.eta, 12);
  });

  it('the best pressure ratio for net work is (T3/T1)^(γ/(2(γ−1))) for the ideal cycle', () => {
    const r = run('300', '1200', '8', '100', '100');
    expect(r.bestRp).toBeCloseTo(Math.pow(4, 1.4 / 0.8), 0);
    const r2 = run('300', '1200', String(r.bestRp), '100', '100');
    expect(r2.wnet).toBeCloseTo(r.bestWnet, 9);
    // At the best ratio T2 = T4 (to the 0.1 step of the search).
    expect(Math.abs(r2.t2 - r2.t4)).toBeLessThan(5);
  });

  it('losses lower the efficiency and can stop the cycle', () => {
    const ideal = run('300', '1300', '10', '100', '100');
    const real = run('300', '1300', '10', '85', '90');
    expect(real.eta).toBeLessThan(ideal.eta);
    expect(real.backWork).toBeGreaterThan(ideal.backWork);
    const bad = run('300', '700', '30', '60', '60');
    expect(bad.wnet).toBeLessThan(0);
    expect(bad.answer).toContain('this cycle cannot run');
    expect(bad.lines[5]).toBe('No useful efficiency: the net work is not positive (an ideal cycle would give 62.16%)');
  });

  it('clear mistakes', () => {
    expect(parseBrayton('', '1300', '10', '100', '100').error).toBe('Enter the inlet temperature T1 (K) as a number.');
    expect(parseBrayton('300', '1300', '1', '100', '100').error).toBe('Keep the pressure ratio between 1.5 and 40.');
    expect(parseBrayton('300', '1300', '10', '120', '100').error).toBe('Keep the compressor efficiency (%) between 50 and 100.');
  });
});
