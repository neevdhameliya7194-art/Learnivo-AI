import { describe, expect, it } from 'vitest';
import { parseBode, solveBode } from '../src/bode';
import { parseNyquist, solveNyquist } from '../src/nyquist';

const run = (...a: Parameters<typeof parseNyquist>) => {
  const p = parseNyquist(...a);
  if (!p.values) throw new Error(p.error);
  return solveNyquist(p.values);
};

/** Right-half-plane roots of s^type·Π(1 + sT) + K = 0, found by Durand–Kerner: a route that never looks at the Nyquist plot. */
function rhpRoots(k: number, type: number, ts: number[]): number {
  let poly = [1]; // coefficients, lowest power first
  const times = (q: number[]) => {
    const out = new Array<number>(poly.length + q.length - 1).fill(0);
    poly.forEach((a, i) => q.forEach((b, j) => (out[i + j]! += a * b)));
    poly = out;
  };
  for (let i = 0; i < type; i++) times([0, 1]);
  for (const t of ts) times([1, t]);
  poly[0]! += k;
  const n = poly.length - 1;
  const lead = poly[n]!;
  const c = poly.map((x) => x / lead);
  type Z = [number, number];
  const mul = (a: Z, b: Z): Z => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a: Z, b: Z): Z => {
    const d = b[0] * b[0] + b[1] * b[1];
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  };
  const evalP = (z: Z): Z => {
    let acc: Z = [1, 0];
    for (let i = n - 1; i >= 0; i--) acc = [mul(acc, z)[0] + c[i]!, mul(acc, z)[1]];
    return acc;
  };
  let roots: Z[] = Array.from({ length: n }, (_, i) => mul([0.4, 0.9], i === 0 ? [1, 0] : roots0(i)));
  function roots0(i: number): Z {
    let z: Z = [1, 0];
    for (let j = 0; j < i; j++) z = mul(z, [0.4, 0.9]);
    return z;
  }
  for (let it = 0; it < 2000; it++) {
    roots = roots.map((z, i) => {
      let den: Z = [1, 0];
      roots.forEach((w, j) => {
        if (i !== j) den = mul(den, [z[0] - w[0], z[1] - w[1]]);
      });
      const step = div(evalP(z), den);
      return [z[0] - step[0], z[1] - step[1]] as Z;
    });
  }
  return roots.filter((z) => z[0] > 1e-7).length;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Nyquist plot and criterion', () => {
  it('textbook K/(s(1 + s)(1 + 0.5s)): crossing at −K/3, critical gain 3, ω = √2', () => {
    const r = run('1', '1', '1, 0.5');
    expect(r.wpc).toBeCloseTo(Math.SQRT2, 9);
    expect(r.magPc).toBeCloseTo(1 / 3, 9);
    expect(r.kCrit).toBeCloseTo(3, 9);
    expect(r.n).toBe(0);
    expect(r.answer).toBe('Stable: GM = 3 (9.542 dB), PM = 32.61°; −1 is not encircled.');
    expect(r.lines[0]).toBe('G(s)H(s) = 1/(s(1 + s)(1 + 0.5s)): open-loop poles: one pole at the origin, s = −1, s = −2; none in the right half-plane, so P = 0');
    const u = run('5', '1', '1, 0.5');
    expect(u.n).toBe(2);
    expect(u.answer).toBe('Unstable: 2 closed-loop poles in the right half-plane (N = 2); GM = 0.6.');
  });

  it('three equal lags: phase −180° at ω = √3 where |G| = K/8', () => {
    const r = run('4', '0', '1, 1, 1');
    expect(r.wpc).toBeCloseTo(Math.sqrt(3), 9);
    expect(r.magPc).toBeCloseTo(0.5, 9);
    expect(r.kCrit).toBeCloseTo(8, 8);
    expect(r.stable).toBe(true);
    expect(run('20', '0', '1 1 1').z).toBe(2);
  });

  it('second-order type 0 and small-gain loops are always stable with unlimited margins', () => {
    const r = run('10', '0', '2, 0.5');
    expect(r.gm).toBeNull();
    expect(r.stable).toBe(true);
    expect(r.answer).toBe('Stable: GM unlimited, PM = 45.18°; −1 is not encircled.');
    const small = run('0.5', '0', '1');
    expect(small.wgc).toBeNull();
    expect(small.answer).toBe('Stable: GM unlimited, PM unlimited; −1 is not encircled.');
  });

  it('type 2 with a lag is unstable for every K: two right-half-plane poles', () => {
    for (const k of ['0.01', '2', '100']) {
      const r = run(k, '2', '1');
      expect(r.z).toBe(2);
      expect(r.gm).toBeNull();
      expect(r.pm!).toBeLessThan(0);
    }
  });

  it('margins agree with the Bode lab, and stability with the roots of 1 + G(s)H(s) on random loops', () => {
    const r = rng(9);
    for (let i = 0; i < 150; i++) {
      const type = Math.floor(r() * 3);
      const count = (type === 2 ? 1 : 0) + Math.floor(r() * (type === 2 ? 3 : 4));
      if (type + count === 0) continue;
      const ts = Array.from({ length: count }, () => Number((0.1 + r() * 4).toFixed(2)));
      const k = Number((0.2 + r() * 30).toFixed(2));
      const out = run(String(k), String(type), ts.join(', '));
      const roots = rhpRoots(k, type, ts);
      // Skip loops that sit almost exactly on the edge of stability, where rounding decides.
      if (out.kCrit !== null && Math.abs(out.kCrit - k) / k < 1e-3) continue;
      expect(out.z).toBe(roots);
      if (count > 0) {
        const bode = solveBode(parseBode(String(k), String(type), '', ts.map((t) => String(1 / t)).join(', ')).values!);
        if (out.pm !== null && bode.pm !== null) expect(out.pm).toBeCloseTo(bode.pm, 3);
        if (out.gmDb !== null && bode.gm !== null) expect(out.gmDb).toBeCloseTo(bode.gm, 3);
      }
    }
  });

  it('the polar plot starts near K for type 0 and ends at the origin', () => {
    const r = run('4', '0', '1, 1, 1');
    expect(r.points[0]!.re).toBeCloseTo(4, 2);
    expect(Math.hypot(r.points.at(-1)!.re, r.points.at(-1)!.im)).toBeLessThan(1e-6);
  });

  it('rejects bad input with friendly messages', () => {
    const e = (...a: Parameters<typeof parseNyquist>) => parseNyquist(...a).error;
    expect(e('', '1', '1')).toBe('Enter the gain K as a number.');
    expect(e('0', '1', '1')).toBe('Keep the gain K above 0 and at most 1000000.');
    expect(e('1', '3', '1')).toBe('The type (poles at the origin) must be 0, 1 or 2.');
    expect(e('1', '0.5', '1')).toBe('The type (poles at the origin) must be 0, 1 or 2.');
    expect(e('1', '1', '1, 2, 3, 4')).toBe('Give at most three time constants.');
    expect(e('1', '1', '1, x')).toBe('“x” is not a number. Separate the time constants with commas.');
    expect(e('1', '1', '0')).toBe('Keep each time constant above 0 and at most 1000 s.');
    expect(e('1', '0', '')).toBe('With type 0 and no time constants G is just a constant K. Add a time constant.');
    expect(e('1', '2', '')).toBe('K/s² alone keeps the closed loop on the edge of stability (poles on the jω axis). Add a time constant.');
  });
});
