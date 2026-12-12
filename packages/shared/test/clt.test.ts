import { describe, expect, it } from 'vitest';
import { parseClt, solveClt } from '../src/clt';

const run = (v: string, w: string, n: string, c: string) => {
  const p = parseClt(v, w, n, c);
  if (!p.values) throw new Error(p.error);
  return solveClt(p.values);
};

/** Brute force: enumerate every ordered sample. */
function brute(values: number[], probs: number[], n: number, c: number) {
  let total = 0;
  const rec = (k: number, sum: number, p: number) => {
    if (k === n) {
      if (sum <= n * c + 1e-9) total += p;
      return;
    }
    values.forEach((v, i) => rec(k + 1, sum + v, p * probs[i]!));
  };
  rec(0, 0, 1);
  return total;
}

const choose = (n: number, k: number) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};

describe('Central limit theorem', () => {
  it('fair die: μ = 3.5, σ² = 35/12, two dice P(X̄ ≤ 3) = 15/36', () => {
    const r = run('1 2 3 4 5 6', '', '2', '3');
    expect(r.mu).toBeCloseTo(3.5, 12);
    expect(r.sigma ** 2).toBeCloseTo(35 / 12, 12);
    expect(r.gamma).toBeCloseTo(0, 12);
    expect(r.steps[1]!.exact).toBeCloseTo(15 / 36, 12);
    expect(r.steps[1]!.xs.length).toBe(11);
  });

  it('a fair coin gives the binomial distribution', () => {
    const r = run('0 1', '1 1', '20', '0.6');
    let cdf = 0;
    for (let k = 0; k <= 12; k++) cdf += choose(20, k) / 2 ** 20;
    expect(r.steps[19]!.exact).toBeCloseTo(cdf, 12);
    // Continuity correction: Φ((12.5 − 10)/√5).
    expect(r.step).toBe(1);
    expect(r.steps[19]!.corrected).toBeCloseTo(0.8682, 3);
  });

  it('matches brute-force enumeration and keeps mean μ and variance σ²/n', () => {
    const values = [-2, 0, 3, 7];
    const w = [1, 4, 2, 3];
    const probs = w.map((x) => x / 10);
    const r = run(values.join(' '), w.join(' '), '5', '1.4');
    for (const s of r.steps) {
      expect(s.ps.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      const m = s.xs.reduce((a, x, i) => a + x * s.ps[i]!, 0);
      const v = s.xs.reduce((a, x, i) => a + (x - m) ** 2 * s.ps[i]!, 0);
      expect(m).toBeCloseTo(r.mu, 10);
      expect(v).toBeCloseTo(r.sigma ** 2 / s.k, 10);
      expect(s.exact).toBeCloseTo(brute(values, probs, s.k, 1.4), 12);
    }
    expect(r.step).toBe(1);
  });

  it('the normal approximation improves and skewness falls as n grows', () => {
    const r = run('0 10', '9 1', '30', '1.5');
    const e1 = Math.abs(r.steps[0]!.normal - r.steps[0]!.exact);
    const e30 = Math.abs(r.steps[29]!.normal - r.steps[29]!.exact);
    expect(e30).toBeLessThan(e1);
    expect(r.steps[29]!.skew).toBeCloseTo(r.gamma / Math.sqrt(30), 12);
    expect(r.step).toBe(10);
    // Lattice step 10: sums are multiples of 10.
    expect(r.steps[2]!.xs.every((x) => Math.abs(x * 3 - Math.round(x * 3 / 10) * 10) < 1e-9)).toBe(true);
  });

  it('writes the answer sentence', () => {
    const r = run('1 2 3 4 5 6', '', '4', '3');
    expect(r.answer).toMatch(/^For n = 4 the sample mean has mean 3\.5 and standard error 0\.8539; P\(X̄ ≤ 3\) = 0\.\d+ exactly and ≈ 0\.\d+ by the normal curve\.$/);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseClt('5', '', '2', '1').error).toBe('Type at least two population values, such as 1 2 3 4 5 6.');
    expect(parseClt('1 2 3 4 5 6 7 8 9 10 11', '', '2', '1').error).toBe('Use at most 10 values.');
    expect(parseClt('1 2.5', '', '2', '1').error).toBe('The values must be whole numbers, such as 0 1 2 or −3 5.');
    expect(parseClt('1 60', '', '2', '1').error).toBe('Keep each value between −50 and 50.');
    expect(parseClt('1 1 2', '', '2', '1').error).toBe('Each value may appear only once; give it a bigger weight instead.');
    expect(parseClt('1 2 3', '1 1', '2', '1').error).toBe('Give one weight for each of the 3 values (or leave the weights empty for equal chances).');
    expect(parseClt('1 2', '1 -1', '2', '1').error).toBe('Weights must be numbers of 0 or more.');
    expect(parseClt('1 2', '0 0', '2', '1').error).toBe('At least one weight must be more than 0.');
    expect(parseClt('1 2', '0 3', '2', '1').error).toBe('Give at least two different values a weight above 0, or there is nothing random to average.');
    expect(parseClt('1 2', '', '31', '1').error).toBe('The sample size n must be a whole number from 1 to 30.');
    expect(parseClt('1 2', '', '2.5', '1').error).toBe('The sample size n must be a whole number from 1 to 30.');
    expect(parseClt('1 2', '', '2', 'x').error).toBe('Type the threshold c for P(X̄ ≤ c) as a number.');
  });
});
