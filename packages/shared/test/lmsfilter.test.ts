import { describe, expect, it } from 'vitest';
import { parseLms, solveLms, symmetricEigenvalues } from '../src/lmsfilter';

const run = (system: string, xs: string, mu: string, steps: string) => {
  const p = parseLms({ system, xs, mu, steps });
  if (!p.values) throw new Error(p.error);
  return solveLms(p.values);
};

describe('LMS adaptive filter', () => {
  it('two steps by hand', () => {
    const r = run('0.5 0.25', '1 2', '0.1', '2');
    // n=0: d = 0.5, y = 0, e = 0.5, w = (0.05, 0). n=1: d = 1.25, y = 0.1, e = 1.15, w = (0.28, 0.115)
    expect(r.steps[0]!.after[0]).toBeCloseTo(0.05, 12);
    expect(r.steps[1]!.e).toBeCloseTo(1.15, 12);
    expect(r.steps[1]!.after[0]).toBeCloseTo(0.28, 12);
    expect(r.steps[1]!.after[1]).toBeCloseTo(0.115, 12);
  });

  it('one tap: the error shrinks by 1 − μx² each step, and runs away above 2/x²', () => {
    const r = run('3', '2', '0.1', '6');
    r.steps.forEach((s, k) => expect(3 - s.after[0]!).toBeCloseTo(3 * 0.6 ** (k + 1), 10));
    expect(r.limit).toBeCloseTo(0.5, 12);
    expect(run('3', '2', '0.4', '40').state).toBe('found');
    expect(run('3', '2', '0.6', '20').state).toBe('diverging');
  });

  it('a constant input shows only the sum of the taps', () => {
    const r = run('0.8 -0.4', '1', '0.2', '60');
    expect(r.state).toBe('blind');
    expect(r.steps.at(-1)!.after[0]! + r.steps.at(-1)!.after[1]!).toBeCloseTo(0.4, 6);
    expect(r.smallest).toBeCloseTo(0, 9);
  });

  it('eigenvalues against the closed form for 2 × 2, and trace and determinant for 3 × 3', () => {
    expect(symmetricEigenvalues([[2, 1], [1, 2]]).map((v) => Number(v.toFixed(9)))).toEqual([3, 1]);
    let seed = 4;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * 4 - 2;
    for (let t = 0; t < 200; t++) {
      const [a, b, c, d, e, f] = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
      const v = symmetricEigenvalues([[a, b, c], [b, d, e], [c, e, f]]);
      expect(v[0]! + v[1]! + v[2]!).toBeCloseTo(a + d + f, 9);
      expect(v[0]! * v[1]! * v[2]!).toBeCloseTo(a * (d * f - e * e) - b * (b * f - c * e) + c * (b * e - c * d), 8);
    }
  });

  it('the weight error never grows while μ times the power in the window is below 2 (random systems)', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 3);
      const sys = Array.from({ length: n }, () => Math.round(rnd() * 20 - 10) / 10);
      const xs = Array.from({ length: 5 + Math.floor(rnd() * 6) }, () => Math.round(rnd() * 20 - 10) / 10);
      if (xs.every((v) => v === 0)) continue;
      const r = run(sys.join(' '), xs.join(' '), '0.5', '60');
      let last = Math.hypot(...sys);
      for (const s of r.steps) {
        const now = Math.hypot(...sys.map((h, k) => h - s.after[k]!));
        // μ‖x‖² ≤ 0.5 × 3 < 2, so the distance to the true weights cannot grow.
        expect(now).toBeLessThanOrEqual(last + 1e-12);
        expect(s.e).toBeCloseTo(sys.reduce((a, h, k) => a + (h - s.before[k]!) * s.window[k]!, 0), 10);
        last = now;
      }
      expect(r.state).not.toBe('diverging');
    }
  });

  it('the long-run factor of one pass agrees with a long simulation', () => {
    let seed = 23;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let away = 0;
    for (let t = 0; t < 150; t++) {
      const n = 1 + Math.floor(rnd() * 3);
      const xs = Array.from({ length: n + 2 + Math.floor(rnd() * 5) }, () => Math.round(rnd() * 40 - 20) / 10);
      if (xs.every((v) => v === 0)) continue;
      const mu = Math.round((0.05 + rnd() * 1.4) * 100) / 100;
      const r = run(['1', '1 -1', '1 0.5 -2'][n - 1]!, xs.join(' '), String(mu), '5');
      if (Math.abs(r.pass - 1) < 0.02) continue;
      // The weight error alone, from a start that is not special.
      let v = [0.31, -0.77, 0.52].slice(0, n);
      const norm = () => Math.hypot(...v);
      const start = norm();
      let log = 0;
      for (let k = n; k < n + 400 * xs.length; k++) {
        const w = v.map((_, j) => xs[(k - j) % xs.length]!);
        const e = v.reduce((a, q, j) => a + q * w[j]!, 0);
        v = v.map((q, j) => q - mu * e * w[j]!);
        const size = norm();
        if (size > 1e100 || (size < 1e-100 && size > 0)) { log += Math.log(size); v = v.map((q) => q / size); }
      }
      const grew = norm() === 0 ? -Infinity : log + Math.log(norm() / start);
      expect(grew > 0).toBe(r.pass > 1);
      if (r.pass > 1) away++;
    }
    expect(away).toBeGreaterThan(20);
  });

  it('clear mistakes', () => {
    const ok = { system: '1', xs: '1', mu: '0.1', steps: '5' };
    expect(parseLms({ ...ok, system: '1 2 3 4' }).error).toBe('The unknown system needs 1 to 3 numbers from −10 to 10, such as 0.8 −0.4.');
    expect(parseLms({ ...ok, xs: 'a' }).error).toBe('Type 1 to 12 input samples from −10 to 10.');
    expect(parseLms({ ...ok, xs: '0 0' }).error).toBe('An input of only zeros teaches the filter nothing.');
    expect(parseLms({ ...ok, mu: '0' }).error).toBe('The step size μ must be above 0 and at most 5.');
    expect(parseLms({ ...ok, steps: '100' }).error).toBe('The number of steps must be a whole number from 1 to 60.');
  });
});
