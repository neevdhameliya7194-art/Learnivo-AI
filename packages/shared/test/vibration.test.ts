import { describe, expect, it } from 'vitest';
import { parseVibration, solveVibration, vibrationAt, type VibInput } from '../src/vibration';

const run = (...a: Parameters<typeof parseVibration>) => {
  const p = parseVibration(...a);
  if (!p.values) throw new Error(p.error);
  return solveVibration(p.values);
};

/** Classical RK4 on m x″ + c x′ + k x = 0. */
function rk4(v: VibInput, tEnd: number, n = 20000) {
  let x = v.x0;
  let u = v.v0;
  const h = tEnd / n;
  const acc = (xx: number, uu: number) => (-v.c * uu - v.k * xx) / v.m;
  for (let i = 0; i < n; i++) {
    const k1x = u;
    const k1u = acc(x, u);
    const k2x = u + (h / 2) * k1u;
    const k2u = acc(x + (h / 2) * k1x, u + (h / 2) * k1u);
    const k3x = u + (h / 2) * k2u;
    const k3u = acc(x + (h / 2) * k2x, u + (h / 2) * k2u);
    const k4x = u + h * k3u;
    const k4u = acc(x + h * k3x, u + h * k3u);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    u += (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
  }
  return x;
}

describe('Free vibration of a spring–mass–damper', () => {
  it('textbook underdamped system: m = 5 kg, k = 2000 N/m, c = 20 N·s/m', () => {
    const r = run('5', '2000', '20', '10', '0');
    expect(r.wn).toBeCloseTo(20, 10);
    expect(r.cc).toBeCloseTo(200, 10);
    expect(r.zeta).toBeCloseTo(0.1, 12);
    expect(r.wd).toBeCloseTo(19.8997, 4);
    expect(r.delta).toBeCloseTo(0.63148, 5);
    expect(r.kind).toBe('underdamped');
    expect(r.answer).toBe('Underdamped (ζ = 0.1): ωn = 20 rad/s, ωd = 19.9 rad/s and the logarithmic decrement is 0.6315.');
    expect(r.steps[0]).toBe('ωn = √(k/m) = √(2000 ÷ 5) = 20 rad/s, so fn = ωn/2π = 3.183 Hz and the natural period is 0.3142 s.');
  });

  it('classifies undamped, critical and overdamped systems', () => {
    expect(run('1', '100', '0', '5', '0').answer).toBe('Undamped: it oscillates for ever at ωn = 10 rad/s (1.592 Hz) with amplitude 5 mm.');
    const crit = run('1', '100', '20', '5', '0');
    expect(crit.kind).toBe('critically damped');
    expect(crit.answer).toBe('Critically damped (ζ = 1): no oscillation; ωn = 10 rad/s and cc = 20 N·s/m.');
    expect(crit.delta).toBeNull();
    const over = run('1', '100', '50', '5', '0');
    expect(over.kind).toBe('overdamped');
    expect(over.steps[3]).toBe('ζ > 1: the roots s = ωn(−ζ ± √(ζ² − 1)) are −2.087 and −47.91 per second, both real, so the mass creeps back without oscillating.');
  });

  it('x(0) = x₀ and the slope at 0 is v₀ in every case', () => {
    for (const c of [0, 5, 20, 50]) {
      const v = { m: 1, k: 100, c, x0: 3, v0: -40 };
      expect(vibrationAt(v, 0)).toBeCloseTo(3, 10);
      const h = 1e-6;
      expect((vibrationAt(v, h) - vibrationAt(v, -h)) / (2 * h)).toBeCloseTo(-40, 3);
    }
  });

  it('matches a Runge–Kutta integration on random systems', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const m = 0.5 + rnd() * 20;
      const k = 50 + rnd() * 5000;
      const cc = 2 * Math.sqrt(k * m);
      const c = cc * [0, 0.05, 0.3, 0.9, 1, 1.5, 3][t % 7]!;
      const v = { m, k, c, x0: rnd() * 20 - 10, v0: rnd() * 400 - 200 };
      const r = solveVibration(v);
      const at = r.tEnd * 0.37;
      expect(vibrationAt(v, at)).toBeCloseTo(rk4(v, at), 4);
    }
  });

  it('successive peaks shrink by e^δ', () => {
    const r = run('2', '800', '8', '10', '0');
    const peaks: number[] = [];
    for (let i = 1; i < r.curve.length - 1; i++) {
      // Refine each sampled maximum on a fine grid around it.
      if (r.curve[i]![1] > r.curve[i - 1]![1] && r.curve[i]![1] >= r.curve[i + 1]![1]) {
        const [t0] = r.curve[i - 1]!;
        const [t1] = r.curve[i + 1]!;
        let best = -Infinity;
        for (let j = 0; j <= 2000; j++) best = Math.max(best, vibrationAt(r.input, t0 + ((t1 - t0) * j) / 2000));
        peaks.push(best);
      }
    }
    expect(peaks.length).toBeGreaterThan(2);
    for (let i = 0; i + 1 < peaks.length; i++) expect(Math.log(peaks[i]! / peaks[i + 1]!)).toBeCloseTo(r.delta!, 4);
  });

  it('clear mistakes', () => {
    expect(parseVibration('0', '100', '1', '5', '0').error).toBe('The mass must be a number above 0 and up to 100 000 kg.');
    expect(parseVibration('1', '-3', '1', '5', '0').error).toBe('The stiffness must be a number above 0 and up to 10⁹ N/m.');
    expect(parseVibration('1', '100', '−1', '5', '0').error).toBe('The damping coefficient must be 0 or more (N·s/m).');
    expect(parseVibration('1', '100', '1', 'abc', '0').error).toBe('Type the starting displacement (mm) and velocity (mm/s) as numbers.');
    expect(parseVibration('1', '100', '1', '0', '0').error).toBe('With no starting displacement and no starting velocity the mass never moves. Give it one of them.');
  });
});
