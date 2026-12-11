import { describe, expect, it } from 'vitest';
import { parsePID, showPID, solvePID } from '../src/pid';

const run = (...a: Parameters<typeof parsePID>) => {
  const p = parsePID(...a);
  if (!p.values) throw new Error(p.error);
  return solvePID(p.values);
};

describe('PID control of a second-order plant', () => {
  it('P only: steady-state error 1/(1 + K·Kp) and the textbook second-order overshoot', () => {
    const r = run('1', '1', '0.5', '10', '0', '0', '6');
    expect(r.poly).toEqual([0.5, 1.5, 11]);
    expect(r.ssError).toBeCloseTo(1 / 11, 12);
    expect(r.zeta).toBeCloseTo(1.5 / (2 * Math.sqrt(5.5)), 12);
    expect(r.overshoot).toBeCloseTo(100 * Math.exp((-r.zeta! * Math.PI) / Math.sqrt(1 - r.zeta! ** 2)), 2);
    expect(r.y[r.y.length - 1]).toBeCloseTo(10 / 11, 3);
    expect(r.answer).toBe('Overshoot 34.63%, settling time 2.382 s, steady-state error 0.09091');
    expect(r.lines[1]).toBe('All coefficients positive, so the loop is stable: ωn = 4.69 rad/s and ζ = 0.3198 (underdamped).');
  });

  it('derivative action adds damping and cuts the overshoot', () => {
    const p = run('1', '1', '0.5', '10', '0', '0', '6');
    const pd = run('1', '1', '0.5', '10', '0', '1', '6');
    expect(pd.zeta!).toBeGreaterThan(p.zeta!);
    expect(pd.overshoot).toBeLessThan(p.overshoot);
    expect(pd.answer).toBe('Overshoot 13.82%, settling time 1.234 s, steady-state error 0.09091');
  });

  it('integral action removes the steady-state error', () => {
    const r = run('1', '1', '0.5', '5', '4', '0.5', '10');
    expect(r.poly).toEqual([0.5, 2, 6, 4]);
    expect(r.stable).toBe(true);
    expect(r.ssError).toBe(0);
    expect(r.y[r.y.length - 1]).toBeCloseTo(1, 4);
    expect(r.answer).toBe('Overshoot 20.06%, settling time 1.985 s, steady-state error 0');
    expect(r.lines[0]).toBe('Closed loop: s·(τ1s + 1)(τ2s + 1) + K(Kd·s² + Kp·s + Ki) = 0.5s³ + 2s² + 6s + 4 = 0.');
  });

  it('Routh: too much integral gain makes the loop unstable, and the simulation agrees', () => {
    const r = run('1', '1', '0.5', '1', '10', '0', '20');
    expect(r.stable).toBe(false);
    expect(r.answer).toBe('Unstable: the output grows or oscillates without settling');
    expect(r.lines[1]).toBe('Routh: a2·a1 = 3 is not above a3·a0 = 5, so the first column changes sign and the loop is unstable.');
    expect(Math.max(...r.y.slice(-400).map(Math.abs))).toBeGreaterThan(5);
  });

  it('on random loops the Routh verdict matches the simulation, and P-only overshoot matches the formula', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let stable = 0;
    let unstable = 0;
    for (let k = 0; k < 120; k++) {
      const K = Math.round((0.5 + rnd() * 3) * 10) / 10;
      const tau1 = Math.round((0.2 + rnd() * 2) * 10) / 10;
      const tau2 = Math.round((0.2 + rnd() * 2) * 10) / 10;
      const kp = Math.round(rnd() * 20 * 10) / 10 || 1;
      const ki = k % 3 === 0 ? 0 : Math.round(rnd() * 20 * 10) / 10;
      const kd = k % 4 === 0 ? Math.round(rnd() * 3 * 10) / 10 : 0;
      const p = parsePID(String(K), String(tau1), String(tau2), String(kp), String(ki), String(kd), '200');
      if (!p.values) throw new Error(p.error);
      const r = solvePID(p.values);
      const tail = r.y.slice(-200);
      const end = tail[tail.length - 1]!;
      // Skip loops too close to the boundary to settle or diverge in 200 s.
      const p3 = r.poly;
      const margin = p3.length === 4 ? (p3[1]! * p3[2]! - p3[0]! * p3[3]!) / (p3[1]! * p3[2]!) : 1;
      if (Math.abs(margin) < 0.05) continue;
      if (r.stable) {
        stable++;
        expect(end).toBeCloseTo(r.final, 2);
        // Steps are about 0.1 rad of the fastest pole, so the measured peak is within 0.2%.
        if (ki === 0 && r.zeta! < 1) {
          const want = 100 * Math.exp((-r.zeta! * Math.PI) / Math.sqrt(1 - r.zeta! ** 2));
          expect(Math.abs(r.overshoot - want)).toBeLessThan(0.002 * want + 0.01);
        }
      } else {
        unstable++;
        expect(Math.max(...tail.map((v) => Math.abs(v - r.final)))).toBeGreaterThan(1);
      }
    }
    expect(stable).toBeGreaterThan(20);
    expect(unstable).toBeGreaterThan(5);
  });

  it('every error message', () => {
    const ok = ['1', '1', '0.5', '10', '0', '0', '6'] as const;
    const at = (i: number, v: string) => parsePID(...(ok.map((x, k) => (k === i ? v : x)) as unknown as Parameters<typeof parsePID>)).error;
    expect(at(0, '')).toBe('Type Plant gain K.');
    expect(at(0, 'abc')).toBe('Plant gain K: "abc" is not a number.');
    expect(at(0, '0')).toBe('Plant gain K must be above 0 and at most 100.');
    expect(at(1, '200')).toBe('τ1 must be above 0 and at most 100.');
    expect(at(2, '−1')).toBe('τ2 must be above 0 and at most 100.');
    expect(at(3, '-2')).toBe('Kp must be between 0 and 1000.');
    expect(at(4, '2000')).toBe('Ki must be between 0 and 1000.');
    expect(at(5, 'x')).toBe('Kd: "x" is not a number.');
    expect(at(3, '0')).toBe('Give Kp or Ki a value above 0: with neither, the controller never pushes the output towards the set point.');
    expect(at(6, '0')).toBe('Simulated time must be above 0 and at most 1000.');
    expect(parsePID('100', '0.1', '0.1', '10', '0', '1000', '1000').error).toBe('These values make one pole far too fast to simulate over this time. Lower Kd, Kp or K, raise τ1 or τ2, or shorten the simulated time.');
  });

  it('formats numbers', () => {
    expect(showPID(0.090909)).toBe('0.09091');
    expect(showPID(-2.5)).toBe('−2.5');
    expect(showPID(1234567)).toBe('1.235 × 10⁶');
  });
});
