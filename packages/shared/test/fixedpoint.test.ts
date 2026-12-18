import { describe, expect, it } from 'vitest';
import { parseExpr } from '../src/mathlab';
import { fixedPt6, iterateFixedPoint, parseFixedPoint, solveFixedPoint } from '../src/fixedpoint';

const run = (...a: Parameters<typeof parseFixedPoint>) => {
  const p = parseFixedPoint(...a);
  if (!p.values) throw new Error(p.error);
  return solveFixedPoint(p.values);
};

/** A small seeded generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Fixed-point iteration', () => {
  it('x = cos x from 1: the Dottie number 0.7391, spiralling in', () => {
    const r = run('cos(x)', '1', '0.0001', '30');
    expect(r.outcome).toBe('converged');
    expect(r.last).toBeCloseTo(0.739085, 4);
    expect(r.iterations).toBe(23);
    expect(r.dgLast).toBeCloseTo(-Math.sin(r.last), 12);
    expect(r.answer).toBe('x = g(x) converges to x* = 0.7391 after 23 iterations; g′(x*) = −0.6736, so each error is about 0.6736 times the last.');
    expect(r.lines[2]).toBe('x₁ = g(1) = 0.540302, x₂ = g(x₁) = 0.857553.');
    expect(r.lines[5]).toContain('the cobweb spirals in');
    // Late ratios of successive changes approach |g′(x*)|.
    expect(r.rows[r.rows.length - 1]!.ratio).toBeCloseTo(Math.sin(r.last), 2);
  });

  it('x³ − 2x − 5 = 0 as x = (2x + 5)^(1/3): the textbook root 2.0946 in 5 steps, a staircase', () => {
    const r = run('(2x + 5)^(1/3)', '2', '0.0001', '30');
    expect(r.outcome).toBe('converged');
    expect(r.last ** 3 - 2 * r.last - 5).toBeCloseTo(0, 3);
    expect(r.iterations).toBe(5);
    expect(r.answer).toBe('x = g(x) converges to x* = 2.095 after 5 iterations; g′(x*) = 0.152, so each error is about 0.152 times the last.');
    expect(r.lines[5]).toContain('the cobweb is a staircase');
    expect(r.aitken).toBeCloseTo(2.0946, 3);
  });

  it('the same equation as x = (x³ − 5)/2 diverges: |g′| = 6 at the start', () => {
    const r = run('(x^3 − 5)/2', '2', '0.0001', '30');
    expect(r.outcome).toBe('diverged');
    expect(r.dgStart).toBe(6);
    expect(r.answer).toBe('Diverges: after 6 iterations x = −717900000. g′(x₀) = 6; rearrange so that |g′(x)| < 1 near the root.');
  });

  it('the logistic map 3.3x(1 − x) settles into the 2-cycle given by the formula', () => {
    const k = 3.3;
    const r = run('3.3x(1 − x)', '0.2', '0.0001', '50');
    expect(r.outcome).toBe('cycle');
    const d = Math.sqrt((k + 1) * (k - 3));
    expect(r.cycle![0]).toBeCloseTo((k + 1 - d) / (2 * k), 4);
    expect(r.cycle![1]).toBeCloseTo((k + 1 + d) / (2 * k), 4);
    expect(r.answer).toBe('Does not converge: after 50 iterations the iterates jump between 0.4794 and 0.8236 (a 2-cycle). g′ is too steep at the fixed point.');
  });

  it('x/2 + 1/x (Newton for √2) has g′(x*) = 0 and converges faster than linearly', () => {
    const r = run('x/2 + 1/x', '1', '0.0001', '30');
    expect(r.last).toBeCloseTo(Math.SQRT2, 10);
    expect(r.iterations).toBe(4);
    expect(r.answer).toBe('x = g(x) converges to x* = 1.414 after 4 iterations; g′(x*) = 0, so the error shrinks faster than linearly.');
  });

  it('linear g(x) = c + kx: the fixed point c/(1 − k), every ratio |k|, converging exactly when |k| < 1', () => {
    const r = rng(7);
    for (let t = 0; t < 60; t++) {
      const k = Math.round((r() * 3 - 1.5) * 100) / 100;
      const c = Math.round((r() * 10 - 5) * 10) / 10;
      if (Math.abs(Math.abs(k) - 1) < 0.08) continue;
      const g = parseExpr(`${c} + ${k}*x`).expr!;
      const out = iterateFixedPoint(g, c / (1 - k) + 1, 1e-8, 50);
      for (const row of out.rows) if (row.ratio !== undefined) expect(row.ratio).toBeCloseTo(Math.abs(k), 6);
      if (Math.abs(k) < 0.6) {
        expect(out.outcome).toBe('converged');
        expect(out.rows.at(-1)!.gx).toBeCloseTo(c / (1 - k), 6);
      } else if (Math.abs(k) > 1) expect(['diverged', 'slow']).toContain(out.outcome);
    }
  });

  it('random contractions a·cos(x) + b agree with a root found by bisection of x − g(x)', () => {
    const r = rng(11);
    for (let t = 0; t < 40; t++) {
      const a = Math.round((r() * 1.2 - 0.6) * 100) / 100;
      const b = Math.round((r() * 6 - 3) * 100) / 100;
      const res = run(`${a}*cos(x) + ${b}`, String(Math.round(r() * 8 - 4)), '0.0000001', '50');
      expect(res.outcome).toBe('converged');
      // |g′| ≤ |a| < 1 everywhere, so x − g(x) is increasing with one root; bisect it.
      const h = (x: number) => x - (a * Math.cos(x) + b);
      let lo = -10;
      let hi = 10;
      for (let i = 0; i < 200; i++) {
        const m = (lo + hi) / 2;
        if (h(m) < 0) lo = m;
        else hi = m;
      }
      expect(res.last).toBeCloseTo(lo, 5);
    }
  });

  it('stops when g is undefined, when the limit is reached, and builds a cobweb on y = x', () => {
    const u = run('sqrt(x − 3)', '1', '0.0001', '30');
    expect(u.outcome).toBe('undefined');
    expect(u.answer).toBe('Stops at once: g(x) is undefined at x₀ = 1. Try another x₀ or another rearrangement.');
    expect(u.lines[1]).toBe('g′(x₀) is undefined.');
    const later = run('sqrt(4 − x)', '−5', '0.0001', '30');
    expect(later.outcome).toBe('converged');
    const slow = run('cos(x)', '1', '0.0001', '5');
    expect(slow.outcome).toBe('slow');
    expect(slow.answer).toMatch(/^Not converged after 5 iterations: x = .*, and the last change .* is still above 0.0001.$/);
    const cw = run('cos(x)', '1', '0.0001', '30').cobweb;
    expect(cw[0]).toEqual({ x: 1, y: 1 });
    expect(cw[1]!.y).toBeCloseTo(Math.cos(1), 12);
    expect(cw[2]!.x).toBe(cw[2]!.y);
    expect(cw.length).toBe(41);
    expect(fixedPt6(-0.123456789)).toBe('−0.123457');
    expect(fixedPt6(NaN)).toBe('undefined');
  });

  it('gives a friendly message for every mistake', () => {
    expect(parseFixedPoint('', '1', '0.001', '20').error).toBe('Enter g(x), the right-hand side of x = g(x), such as cos(x).');
    expect(parseFixedPoint('cos(', '1', '0.001', '20').error).toBe('The expression ends too early.');
    expect(parseFixedPoint('cos(x)', '', '0.001', '20').error).toBe('Enter x₀, the starting value, as a number.');
    expect(parseFixedPoint('cos(x)', '5000', '0.001', '20').error).toBe('Keep x₀ between −1000 and 1000.');
    expect(parseFixedPoint('cos(x)', '1', 'a', '20').error).toBe('Enter the tolerance, as a number.');
    expect(parseFixedPoint('cos(x)', '1', '0', '20').error).toBe('Keep the tolerance between 0.0000000001 and 1.');
    expect(parseFixedPoint('cos(x)', '1', '0.001', '').error).toBe('Enter the most iterations, as a number.');
    expect(parseFixedPoint('cos(x)', '1', '0.001', '2.5').error).toBe('The most iterations must be a whole number from 1 to 50.');
    expect(parseFixedPoint('cos(x)', '1', '0.001', '51').error).toBe('The most iterations must be a whole number from 1 to 50.');
    expect(parseFixedPoint('cos(x)', '−1', '0.001', '20').values!.x0).toBe(-1);
  });
});
