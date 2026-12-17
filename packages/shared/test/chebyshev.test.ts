import { describe, expect, it } from 'vitest';
import { chebMax, chebPdf, chebPmf, parseCheb, solveCheb } from '../src/chebyshev';

const run = (...a: Parameters<typeof parseCheb>) => {
  const p = parseCheb(...a);
  if (!p.values) throw new Error(p.error);
  return solveCheb(p.values);
};

describe('Chebyshev and Markov inequalities', () => {
  it('normal: the 68–95–99.7 rule against 1/k²', () => {
    const r = run('normal', '0', '1', '2', '');
    expect(r.exact).toBeCloseTo(0.0455003, 6);
    expect(r.answer).toBe('P(|X − 0| ≥ 2) = 0.0455 exactly; Chebyshev’s bound is 0.25.');
    expect(r.markov).toBeNull();
    expect(r.markovAnswer).toBe('Markov’s inequality does not apply: X can be negative.');
    expect(run('normal', '50', '5', '3', '').exact).toBeCloseTo(0.0026998, 6);
  });

  it('exponential and uniform tails in closed form', () => {
    const e = run('exponential', '0.5', '', '2', '6');
    // μ = σ = 2: the lower tail X ≤ −2 is empty, the upper tail is e^(−0.5 × 6).
    expect(e.exact).toBeCloseTo(Math.exp(-3), 12);
    expect(e.markov!.bound).toBeCloseTo(1 / 3, 12);
    expect(e.markov!.exact).toBeCloseTo(Math.exp(-3), 12);
    expect(e.markovAnswer).toBe('P(X ≥ 6) = 0.04979 exactly; Markov’s bound is 0.3333.');
    const u = run('uniform', '0', '12', '1.5', '9');
    // μ = 6, σ = √12 ≈ 3.464: the tails lie beyond 6 ± 5.196.
    expect(u.exact).toBeCloseTo(2 * (6 - 1.5 * Math.sqrt(12)) / 12, 12);
    expect(u.markov!.exact).toBeCloseTo(3 / 12, 12);
    expect(run('uniform', '0', '12', '2', '9').exact).toBe(0);
  });

  it('discrete tails include the cut points and k ≤ 1 says nothing', () => {
    const b = run('binomial', '16', '0.5', '1', '12');
    // μ = 8, σ = 2: X ≤ 6 or X ≥ 10.
    let want = 0;
    for (let x = 0; x <= 16; x++) if (x <= 6 || x >= 10) want += binom(16, x) / 65536;
    expect(b.exact).toBeCloseTo(want, 12);
    expect(b.bound).toBe(1);
    expect(b.lines[2]).toBe('Chebyshev: P(|X − μ| ≥ kσ) ≤ 1/k² = 1/1 = 1, which is at least 1, so it says nothing.');
    const p = run('poisson', '4', '', '2', '10');
    // μ = 4, σ = 2: X ≤ 0 or X ≥ 8.
    let tail = Math.exp(-4);
    let pk = Math.exp(-4);
    let cum = 0;
    for (let x = 0; x < 8; x++) {
      cum += pk;
      pk *= 4 / (x + 1);
    }
    tail += 1 - cum;
    expect(p.exact).toBeCloseTo(tail, 10);
  });

  it('the bounds always hold, and the masses add up to 1', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const dists = ['normal', 'exponential', 'uniform', 'binomial', 'poisson'] as const;
    for (let t = 0; t < 400; t++) {
      const d = dists[t % 5]!;
      const p1 = d === 'binomial' ? String(1 + Math.floor(rnd() * 60)) : d === 'normal' ? String(rnd() * 20 - 10) : String(0.1 + rnd() * 20);
      const p2 = d === 'binomial' ? String(0.05 + rnd() * 0.9) : d === 'normal' ? String(0.1 + rnd() * 5) : d === 'uniform' ? String(Number(p1) + 0.1 + rnd() * 10) : '';
      const r = run(d, p1, p2, String(0.2 + rnd() * 4), String(0.1 + rnd() * 30));
      expect(r.exact).toBeLessThanOrEqual(r.bound + 1e-12);
      if (r.markov) expect(r.markov.exact).toBeLessThanOrEqual(r.markov.bound + 1e-12);
      if (r.discrete) {
        let s = 0;
        let m = 0;
        let v = 0;
        for (let x = 0; x <= chebMax(d, Number(p1)); x++) {
          const q = chebPmf(d, Number(p1), Number(p2), x);
          s += q;
          m += x * q;
        }
        for (let x = 0; x <= chebMax(d, Number(p1)); x++) v += (x - m) ** 2 * chebPmf(d, Number(p1), Number(p2), x);
        expect(s).toBeCloseTo(1, 9);
        expect(m).toBeCloseTo(r.mean, 7);
        expect(Math.sqrt(v)).toBeCloseTo(r.sd, 7);
      } else {
        // Integrate the density numerically outside the band as an independent check.
        const lo = r.mean - 12 * r.sd;
        const hi = r.mean + 12 * r.sd;
        const n = 40000;
        let s = 0;
        for (let i = 0; i < n; i++) {
          const x = lo + ((i + 0.5) * (hi - lo)) / n;
          if (x <= r.low || x >= r.high) s += (chebPdf(d, Number(p1), Number(p2), x) * (hi - lo)) / n;
        }
        expect(Math.abs(s - r.exact)).toBeLessThan(0.003);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseCheb('normal', 'x', '1', '2', '').error).toBe('The mean must be a number between −1,000,000 and 1,000,000.');
    expect(parseCheb('normal', '0', '0', '2', '').error).toBe('The standard deviation must be more than 0 (at most 1,000,000).');
    expect(parseCheb('exponential', '-1', '', '2', '1').error).toBe('The rate λ must be more than 0 and at most 1000.');
    expect(parseCheb('uniform', '0', '', '2', '1').error).toBe('Type both ends of the interval as numbers between −1,000,000 and 1,000,000.');
    expect(parseCheb('uniform', '3', '1', '2', '1').error).toBe('The upper end b must be bigger than the lower end a.');
    expect(parseCheb('binomial', '2.5', '0.5', '2', '1').error).toBe('The number of trials n must be a whole number from 1 to 1000.');
    expect(parseCheb('binomial', '10', '1', '2', '1').error).toBe('The success probability p must be between 0 and 1 (not 0 or 1).');
    expect(parseCheb('poisson', '0', '', '2', '1').error).toBe('The Poisson mean λ must be more than 0 and at most 500.');
    expect(parseCheb('poisson', '3', '', '0', '1').error).toBe('k (the number of standard deviations) must be more than 0 and at most 20.');
    expect(parseCheb('poisson', '3', '', '2', '').error).toBe('The Markov threshold a must be more than 0.');
    expect(parseCheb('uniform', '-2', '2', '1', '').values?.a).toBe(0);
  });
});

function binom(n: number, k: number) {
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
  return c;
}
