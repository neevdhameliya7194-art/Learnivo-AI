import { describe, expect, it } from 'vitest';
import { fmtRuin, parseRuin, solveRuin } from '../src/ruin';

const run = (...a: Parameters<typeof parseRuin>) => {
  const p = parseRuin(...a);
  if (!p.values) throw new Error(p.error);
  return solveRuin(p.values);
};

/** Independent check: solve x(k) = p·x(k+1) + q·x(k−1) + c with x(0) = a, x(N) = b by the tridiagonal (Thomas) method. */
function firstStep(N: number, p: number, c: number, a: number, b: number): number[] {
  const q = 1 - p;
  const n = N - 1;
  // Row k (1…N−1): −q·x(k−1) + x(k) − p·x(k+1) = c
  const lower = Array<number>(n).fill(-q);
  const diag = Array<number>(n).fill(1);
  const upper = Array<number>(n).fill(-p);
  const rhs = Array<number>(n).fill(c);
  rhs[0]! += q * a;
  rhs[n - 1]! += p * b;
  for (let i = 1; i < n; i++) {
    const m = lower[i]! / diag[i - 1]!;
    diag[i]! -= m * upper[i - 1]!;
    rhs[i]! -= m * rhs[i - 1]!;
  }
  const x = Array<number>(n).fill(0);
  x[n - 1] = rhs[n - 1]! / diag[n - 1]!;
  for (let i = n - 2; i >= 0; i--) x[i] = (rhs[i]! - upper[i]! * x[i + 1]!) / diag[i]!;
  return [a, ...x, b];
}

describe("Gambler's ruin", () => {
  it('a fair game: P(win) = i/N and the length is i(N − i)', () => {
    const r = run('3', '10', '0.5');
    expect(r.fair).toBe(true);
    expect(r.win).toBeCloseTo(0.3, 12);
    expect(r.rounds).toBeCloseTo(21, 9);
    expect(r.expectedEnd).toBeCloseTo(3, 9);
    expect(r.answer).toBe('Starting with 3 and betting 1 a round at p = 0.5 (a fair game), you reach 10 with probability 0.3 and are ruined with probability 0.7; the game lasts 21 rounds on average and ends with 3 on average.');
    expect(r.working).toBe('p = q = 0.5, so P(win) = i/N = 3/10 = 0.3 and the expected length is i·(N − i) = 3·7 = 21 rounds.');
  });

  it('textbook values: p = 0.45, start 10, target 20', () => {
    const r = run('10', '20', '0.45');
    // r = 11/9; (1 − r^10)/(1 − r^20) = 1/(1 + r^10)
    const ratio = 11 / 9;
    expect(r.win).toBeCloseTo(1 / (1 + ratio ** 10), 12);
    expect(fmtRuin(r.win)).toBe('0.1185');
    expect(r.answer).toContain('(a game that favours the house)');
    expect(r.working).toBe('r = q/p = 0.55/0.45 = 1.222; P(win) = (1 − r^10)/(1 − r^20) = 0.1185; expected rounds = i/(q − p) − (N/(q − p))·P(win) = 76.3.');
  });

  it('roulette as a fraction, 18/38', () => {
    const r = run('5', '10', '18/38');
    expect(r.input.p).toBeCloseTo(18 / 38, 15);
    const ratio = 20 / 18;
    expect(r.win).toBeCloseTo((1 - ratio ** 5) / (1 - ratio ** 10), 12);
  });

  it('agrees with solving the first-step equations directly, for many games', () => {
    for (const N of [2, 3, 7, 20, 60, 100]) {
      for (const p of [0.05, 0.3, 0.49, 0.5, 0.51, 0.7, 0.95]) {
        const wins = firstStep(N, p, 0, 0, 1);
        const rounds = firstStep(N, p, 1, 0, 0);
        const out = solveRuin({ start: 1, target: N, p });
        for (const pt of out.points) {
          expect(pt.win).toBeCloseTo(wins[pt.k]!, 8);
          expect(Math.abs(pt.rounds - rounds[pt.k]!)).toBeLessThanOrEqual(1e-7 * Math.max(1, rounds[pt.k]!));
        }
      }
    }
  });

  it('is monotone in the start and in p, with complementary ruin and win', () => {
    const r = run('4', '12', '0.4');
    for (let k = 1; k < r.points.length; k++) expect(r.points[k]!.win).toBeGreaterThan(r.points[k - 1]!.win);
    expect(r.win + r.ruin).toBeCloseTo(1, 15);
    expect(run('4', '12', '0.45').win).toBeGreaterThan(r.win);
    expect(r.points[0]).toEqual({ k: 0, win: 0, rounds: 0 });
    expect(r.points[12]).toEqual({ k: 12, win: 1, rounds: 0 });
  });

  it('stays finite for extreme odds', () => {
    const a = run('1', '100', '0.01');
    expect(Number.isFinite(a.win)).toBe(true);
    expect(a.win).toBeGreaterThanOrEqual(0);
    expect(a.win).toBeLessThan(1e-50);
    expect(a.rounds).toBeCloseTo(1 / 0.98, 6);
    expect(run('99', '100', '0.01').win).toBeCloseTo(1 / 99, 6);
    const b = run('1', '100', '0.99');
    expect(b.win).toBeCloseTo(1 - 1 / 99, 9);
  });

  it('clear mistakes', () => {
    expect(parseRuin('3', '1', '0.5').error).toBe('The target N is a whole number from 2 to 100.');
    expect(parseRuin('3', '101', '0.5').error).toBe('The target N is a whole number from 2 to 100.');
    expect(parseRuin('10', '10', '0.5').error).toBe('The starting money is a whole number from 1 to 9 (between ruin at 0 and the target 10).');
    expect(parseRuin('0', '10', '0.5').error).toBe('The starting money is a whole number from 1 to 9 (between ruin at 0 and the target 10).');
    expect(parseRuin('3', '10', '1').error).toBe('The chance of winning a round is a number between 0 and 1, such as 0.45 or 18/38.');
    expect(parseRuin('3', '10', 'half').error).toBe('The chance of winning a round is a number between 0 and 1, such as 0.45 or 18/38.');
    expect(parseRuin('3', '10', '1/0').error).toBe('The chance of winning a round is a number between 0 and 1, such as 0.45 or 18/38.');
    expect(parseRuin('3', '10', '.45').values?.p).toBe(0.45);
  });
});
