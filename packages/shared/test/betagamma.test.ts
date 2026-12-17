import { describe, expect, it } from 'vitest';
import { gammaOf, parseBetaGamma, solveBetaGamma, type BetaGammaKind } from '../src/betagamma';

const run = (kind: BetaGammaKind, a: string, b = '') => {
  const p = parseBetaGamma(kind, a, b);
  if (!p.values) throw new Error(p.error);
  return solveBetaGamma(p.values);
};

/** Composite Simpson's rule with n (even) strips. */
function simpson(f: (t: number) => number, lo: number, hi: number, n: number): number {
  const h = (hi - lo) / n;
  let s = f(lo) + f(hi);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(lo + i * h);
  return (s * h) / 3;
}

describe('Beta and gamma functions', () => {
  it('textbook gamma values with exact forms', () => {
    expect(run('gamma', '5').answer).toBe('Γ(5) = 24.');
    expect(run('gamma', '0.5').answer).toBe('Γ(0.5) = 1.772 = √π.');
    const r = run('gamma', '4.5');
    expect(r.value).toBeCloseTo((105 / 16) * Math.sqrt(Math.PI), 10);
    expect(r.answer).toBe('Γ(4.5) = 11.63 = 105√π/16.');
    expect(r.lines[0]).toBe('Γ(x + 1) = x Γ(x), used 4 times: Γ(4.5) = 3.5 × 2.5 × 1.5 × 0.5 × Γ(0.5)');
    expect(r.lines[1]).toBe('Γ(½) = √π = 1.772');
    expect(run('gamma', '7/2').exact).toBe('15√π/8');
    const n = run('gamma', '-1.5');
    expect(n.answer).toBe('Γ(−1.5) = 2.363 = 4√π/3.');
    expect(n.lines[0]).toBe('Γ(x) = Γ(x + 1) ÷ x, used 2 times: Γ(−1.5) = Γ(0.5) ÷ [(−1.5) × (−0.5)]');
    expect(run('gamma', '-0.5').exact).toBe('−2√π');
    expect(run('gamma', '1').lines[0]).toBe('Γ(1) = 1');
    const f = run('gamma', '2.3');
    expect(f.exact).toBeNull();
    expect(f.lines[1]).toBe('Γ(0.3) = 2.992 (no closed form; from the series)');
    expect(f.value).toBeCloseTo(1.16671190, 7);
    expect(run('gamma', '20').answer).toBe('Γ(20) = 1.216 × 10^17 = 121645100408832000.');
  });

  it('textbook beta values', () => {
    const r = run('beta', '3', '4');
    expect(r.answer).toBe('B(3, 4) = 0.01667 = 1/60.');
    expect(r.lines[1]).toBe('Γ(3) = 2; Γ(4) = 6; Γ(7) = 720');
    expect(run('beta', '1/2', '1/2').lines[1]).toBe('Γ(0.5) = 1.772 = √π; Γ(0.5) = 1.772 = √π; Γ(1) = 1');
    expect(run('beta', '0.5', '0.5').answer).toBe('B(0.5, 0.5) = 3.142 = π.');
    expect(run('beta', '2.5', '1.5').exact).toBe('π/16');
    expect(run('beta', '2', '1.5').exact).toBe('4/15');
    expect(run('beta', '0.3', '2').exact).toBeNull();
    expect(run('beta', '4', '3').value).toBeCloseTo(r.value, 14);
  });

  it('textbook Wallis integrals', () => {
    expect(run('wallis', '4', '2').answer).toBe('∫₀^{π/2} sin⁴θ cos²θ dθ = π/32 = 0.09817.');
    const odd = run('wallis', '3', '2');
    expect(odd.answer).toBe('∫₀^{π/2} sin³θ cos²θ dθ = 2/15 = 0.1333.');
    expect(odd.lines[2]).toBe('= (2) × (1) ÷ (5 × 3 × 1) = 2/15');
    expect(run('wallis', '0', '0').exact).toBe('π/2');
    expect(run('wallis', '1', '0').exact).toBe('1');
    expect(run('wallis', '6', '0').exact).toBe('5π/32');
  });

  it('agrees with the defining integrals done numerically', () => {
    for (const x of [1, 1.3, 2, 2.5, 3.7, 5, 6.25]) {
      // t = u⁴ makes the integrand smooth at 0: Γ(x) = ∫ 4 u^(4x − 1) e^(−u⁴) du.
      const integral = simpson((u) => 4 * u ** (4 * x - 1) * Math.exp(-(u ** 4)), 0, 4, 40000);
      expect(run('gamma', String(x)).value / integral).toBeCloseTo(1, 7);
    }
    for (const [m, n] of [[1, 1], [2, 3], [1.5, 2.5], [3.2, 1.7], [4, 6]] as const) {
      // t = sin²φ: B(m, n) = 2 ∫₀^{π/2} sin^(2m − 1)φ cos^(2n − 1)φ dφ.
      const integral = simpson((f) => 2 * Math.sin(f) ** (2 * m - 1) * Math.cos(f) ** (2 * n - 1), 0, Math.PI / 2, 40000);
      expect(run('beta', String(m), String(n)).value / integral).toBeCloseTo(1, 7);
    }
    for (let p = 0; p <= 8; p++) {
      for (let q = 0; q <= 8; q++) {
        const integral = simpson((t) => Math.sin(t) ** p * Math.cos(t) ** q, 0, Math.PI / 2, 2000);
        const r = run('wallis', String(p), String(q));
        expect(r.value).toBeCloseTo(integral, 9);
        // The exact form evaluates to the same number.
        const [top, den] = r.exact!.split('/');
        const coef = Number((top ?? '').replace('π', '') || '1');
        expect((coef * (top!.includes('π') ? Math.PI : 1)) / Number(den ?? '1')).toBeCloseTo(integral, 9);
      }
    }
  });

  it('obeys the recurrence and the reflection formula', () => {
    for (let x = -9.75; x < 19; x += 0.37) {
      if (Math.abs(x - Math.round(x)) < 1e-9 && x <= 0) continue;
      expect(gammaOf(x + 1) / (x * gammaOf(x))).toBeCloseTo(1, 9);
      if (x > 0 && x < 1) expect(gammaOf(x) * gammaOf(1 - x) * Math.sin(Math.PI * x)).toBeCloseTo(Math.PI, 9);
    }
  });

  it('clear mistakes', () => {
    expect(parseBetaGamma('gamma', '', '').error).toBe('Enter x as a number, such as 2.5 or 5/2.');
    expect(parseBetaGamma('gamma', '-3', '').error).toBe('Γ(x) is not defined at 0 or a negative whole number (it has a pole there).');
    expect(parseBetaGamma('gamma', '0', '').error).toBe('Γ(x) is not defined at 0 or a negative whole number (it has a pole there).');
    expect(parseBetaGamma('gamma', '25', '').error).toBe('Keep x between −10 and 20.');
    expect(parseBetaGamma('beta', '0', '2').error).toBe('Keep m between 0.01 and 20.');
    expect(parseBetaGamma('beta', '2', 'n').error).toBe('Enter n as a number, such as 2.5 or 5/2.');
    expect(parseBetaGamma('wallis', '2.5', '2').error).toBe('Enter the power of sin θ as a whole number from 0 to 20.');
    expect(parseBetaGamma('wallis', '2', '21').error).toBe('Enter the power of cos θ as a whole number from 0 to 20.');
  });
});
