import { describe, expect, it } from 'vitest';
import { mixtureDensity, mixtureShares, parseMixture, solveMixture } from '../src/mixture';

const base = { data: '1, 1.5, 2, 2.5, 6, 6.5, 7, 7.5, 8', means: '3, 5', spread: '1', rounds: '30' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseMixture({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveMixture(p.values);
};
const error = (f: Partial<typeof base>) => parseMixture({ ...base, ...f }).error;

/** Repeatable random numbers from 0 to 1. */
function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

describe('Gaussian mixture by EM', () => {
  it('two groups far apart: the plain mean, spread and share of each', () => {
    const r = run();
    const [a, b] = r.frames.at(-1)!.groups;
    // With shares of almost exactly 0 and 1, EM gives each group its own average.
    expect(a!.mean).toBeCloseTo(1.75, 2);
    expect(b!.mean).toBeCloseTo(7, 2);
    expect(a!.sd).toBeCloseTo(Math.sqrt(0.3125), 2);
    expect(b!.sd).toBeCloseTo(Math.sqrt(0.5), 2);
    expect(a!.weight).toBeCloseTo(4 / 9, 2);
    expect(r.settled).toBe(true);
  });

  it('one round by hand: centres 0 and 4, spread 2', () => {
    // Equal weights and spreads: the share of group 1 is 1 / (1 + e^((x² − (x − 4)²) / 8)) = 1 / (1 + e^(x − 2)).
    const data = [0, 1, 2, 5];
    const r = run({ data: data.join(' '), means: '0 4', spread: '2', rounds: '1' });
    const p = data.map((x) => 1 / (1 + Math.exp(x - 2)));
    r.frames[0]!.shares.forEach((s, i) => expect(s[0]).toBeCloseTo(p[i]!, 12));
    const n = p.reduce((x, y) => x + y);
    const mean = p.reduce((s, q, i) => s + q * data[i]!, 0) / n;
    expect(r.frames[1]!.groups[0]!.mean).toBeCloseTo(mean, 12);
    expect(r.frames[1]!.groups[0]!.weight).toBeCloseTo(n / 4, 12);
    expect(r.frames[1]!.groups[0]!.sd).toBeCloseTo(Math.sqrt(p.reduce((s, q, i) => s + q * data[i]! ** 2, 0) / n - mean ** 2), 10);
  });

  it('the log-likelihood never falls, and the end is a peak: 200 random sets', () => {
    const u = rng(11);
    for (let t = 0; t < 200; t++) {
      const k = t % 2 ? 2 : 3;
      const data = Array.from({ length: 6 + Math.floor(u() * 20) }, () => Math.round((Math.floor(u() * k) * 5 + (u() + u() + u()) * 2) * 100) / 100);
      const r = run({ data: data.join(' '), means: k === 2 ? '1 6' : '1 6 12', spread: '2', rounds: '50' });
      for (const [i, f] of r.frames.entries()) {
        for (const s of f.shares) expect(s.reduce((a, b) => a + b)).toBeCloseTo(1, 10);
        expect(f.groups.reduce((a, g) => a + g.weight, 0)).toBeCloseTo(1, 10);
        // The log-likelihood again, from the densities themselves.
        const direct = data.reduce((a, x) => a + Math.log(f.groups.reduce((b, g) => b + (g.weight / (g.sd * Math.sqrt(2 * Math.PI))) * Math.exp(-((x - g.mean) ** 2) / (2 * g.sd ** 2)), 0)), 0);
        expect(f.logLik).toBeCloseTo(direct, 8);
        if (i && !f.groups.some((g) => g.sd === r.floor)) expect(f.logLik).toBeGreaterThanOrEqual(r.frames[i - 1]!.logLik - 1e-9);
      }
      if (!r.settled || r.floored) continue;
      // Moving any centre or spread a little makes the fit no better.
      const end = r.frames.at(-1)!;
      for (let g = 0; g < k; g++)
        for (const key of ['mean', 'sd'] as const)
          for (const d of [-0.05, 0.05]) {
            const moved = end.groups.map((x, i) => (i === g ? { ...x, [key]: x[key] + d } : x));
            if (moved[g]!.sd > r.floor) expect(mixtureShares(data, moved).logLik).toBeLessThan(end.logLik + 1e-4);
          }
    }
  });

  it('each curve has an area equal to its weight', () => {
    const g = { weight: 0.3, mean: 2, sd: 0.7 };
    let area = 0;
    for (let x = -8; x < 12; x += 0.001) area += mixtureDensity(x + 0.0005, g) * 0.001;
    expect(area).toBeCloseTo(0.3, 6);
  });

  it('a group that shrinks onto one point is held, and the text says so', () => {
    const r = run({ data: '1 2 3 4 5 100', means: '3 100', spread: '5' });
    expect(r.floored).toBe(true);
    expect(r.frames.at(-1)!.groups[1]!.sd).toBeCloseTo(0.99, 10);
    expect(r.lines.at(-1)).toBe('One group shrank onto too few points. Its spread is held at 0.99, a hundredth of the range.');
    // Far-away points do not break the arithmetic.
    expect(r.frames.every((f) => f.shares.flat().every(Number.isFinite) && Number.isFinite(f.logLik))).toBe(true);
  });

  it('mistakes', () => {
    expect(error({ data: '1 2 3' })).toBe('Give 4 to 30 numbers from −1000 to 1000, such as 1, 1.5, 6.');
    expect(error({ data: '1 2 3 x' })).toBe('Give 4 to 30 numbers from −1000 to 1000, such as 1, 1.5, 6.');
    expect(error({ data: '2 2 2 2' })).toBe('All the numbers are the same, so there are no groups to find.');
    expect(error({ means: '3' })).toBe('Give 2 or 3 starting centres from −1000 to 1000.');
    expect(error({ means: '3 3' })).toBe('The starting centres must differ. Equal groups would stay equal for ever.');
    expect(error({ spread: '0' })).toBe('The starting spread must be from 0.07 to 1000.');
    expect(error({ rounds: '51' })).toBe('Run 1 to 50 rounds (a whole number).');
    expect(error({ rounds: '2.5' })).toBe('Run 1 to 50 rounds (a whole number).');
  });
});
