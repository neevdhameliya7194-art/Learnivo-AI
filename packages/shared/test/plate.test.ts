import { describe, expect, it } from 'vitest';
import { parsePlateGrid, plateNote, solvePlateGrid } from '../src/plate';

const base = { top: '100', right: '0', bottom: '0', left: '0', n: '4', w: '1', start: '0' };
const run = (f: Partial<typeof base>) => {
  const p = parsePlateGrid({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solvePlateGrid(p.values);
};
const error = (f: Partial<typeof base>) => parsePlateGrid({ ...base, ...f }).error;

/** The same grid as a plain system of equations, by Gaussian elimination. */
function direct(top: number, right: number, bottom: number, left: number, n: number): number[] {
  const m = n - 1;
  const N = m * m;
  const A = Array.from({ length: N }, () => Array<number>(N + 1).fill(0));
  for (let i = 0; i < m; i++)
    for (let j = 0; j < m; j++) {
      const row = A[i * m + j]!;
      row[i * m + j] = 4;
      for (const [a, b, side] of [[i - 1, j, top], [i + 1, j, bottom], [i, j - 1, left], [i, j + 1, right]] as const)
        if (a < 0 || b < 0 || a >= m || b >= m) row[N]! += side;
        else row[a * m + b] = -1;
    }
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      if (i === k) continue;
      const q = A[i]![k]! / A[k]![k]!;
      for (let j = k; j <= N; j++) A[i]![j]! -= q * A[k]![j]!;
    }
  return A.map((row, i) => row[N]! / row[i]!);
}

describe('Laplace equation on a plate', () => {
  it('textbook 4 × 4 mesh with one hot side', () => {
    const u = run({}).frames.at(-1)!;
    // Known values: 42.857, 52.679, 18.75, 25, 7.143, 9.821.
    [[42.857, 52.679, 42.857], [18.75, 25, 18.75], [7.143, 9.821, 7.143]].forEach((row, i) => row.forEach((v, j) => expect(u[i]![j]!).toBeCloseTo(v, 2)));
  });

  it('two sweeps by hand on a 3 × 3 mesh', () => {
    const r = run({ n: '3' });
    expect(r.frames[1]).toEqual([[25, 31.25], [6.25, 9.375]]);
    // (100 + 6.25 + 0 + 31.25)/4 = 34.375
    expect(r.frames[2]![0]![0]).toBe(34.375);
    expect(plateNote(r, 2)).toBe('Sweep 2. Top left point: (100 + 6.25 + 0 + 31.25) ÷ 4 = 34.38. The largest change anywhere was 9.375.');
    expect(plateNote(r, 0)).toBe('Every inner point starts at the guess, 0. The sides never change.');
    expect(plateNote(r, r.sweeps)).toContain('That is below 0.0001, so stop.');
    expect(plateNote(run({ n: '2', w: '1.5' }), 1)).toBe('Sweep 1. Top left point: the average is (100 + 0 + 0 + 0) ÷ 4 = 25, and the point goes 1.5 times the way from 0, to 37.5. The largest change anywhere was 37.5.');
  });

  it('agrees with elimination for random sides, sizes, factors and guesses, and stays between the sides', () => {
    let seed = 11;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    for (let t = 0; t < 60; t++) {
      const n = 2 + Math.floor(rnd(0, 7));
      const [top, right, bottom, left] = [rnd(-200, 200), rnd(-200, 200), rnd(-200, 200), rnd(-200, 200)];
      const r = solvePlateGrid({ top, right, bottom, left, n, w: rnd(0.8, 1.7), start: rnd(-100, 100) });
      const u = r.frames.at(-1)!.flat();
      direct(top, right, bottom, left, n).forEach((v, i) => expect(Math.abs(u[i]! - v)).toBeLessThan(0.005));
      expect(Math.max(...u)).toBeLessThanOrEqual(Math.max(top, right, bottom, left) + 0.005);
      expect(Math.min(...u)).toBeGreaterThanOrEqual(Math.min(top, right, bottom, left) - 0.005);
      if (n % 2 === 0) expect(Math.abs(r.frames.at(-1)![n / 2 - 1]![n / 2 - 1]! - (top + right + bottom + left) / 4)).toBeLessThan(0.005);
      expect(r.change.at(-1)!).toBeLessThan(0.0001);
    }
  });

  it('a fine grid approaches the Fourier series of the true plate', () => {
    const exact = (x: number, y: number) => {
      let s = 0;
      for (let k = 1; k < 60; k += 2) s += ((400 / (k * Math.PI)) * Math.sin(k * Math.PI * x) * Math.sinh(k * Math.PI * y)) / Math.sinh(k * Math.PI);
      return s;
    };
    const u = run({ n: '10' }).frames.at(-1)!;
    // Points half way across, at heights 0.5, 0.3 and 0.7 of the side.
    expect(Math.abs(u[4]![4]! - exact(0.5, 0.5))).toBeLessThan(0.02);
    expect(Math.abs(u[6]![4]! - exact(0.5, 0.3))).toBeLessThan(0.15);
    expect(Math.abs(u[2]![4]! - exact(0.5, 0.7))).toBeLessThan(0.3);
  });

  it('over-relaxation: the theoretical factor is much faster on a larger grid', () => {
    const r = run({ n: '10' });
    expect(r.best).toBeCloseTo(1.5279, 4);
    expect(r.sweeps).toBe(r.sweepsPlain);
    expect(r.sweepsBest * 2).toBeLessThan(r.sweepsPlain);
    expect(run({ n: '10', w: '1.95' }).sweeps).toBeGreaterThan(r.sweepsBest);
  });

  it('one point, and a plate that starts at the answer', () => {
    expect(run({ n: '2' }).answer).toBe('The plate settles after 2 sweeps. The centre is at 25 and the inner points run from 25 to 25.');
    expect(run({ n: '2' }).lines[3]).toBe('With one unknown point there is nothing to speed up.');
    expect(run({ top: '7', right: '7', bottom: '7', left: '7', start: '7' }).sweeps).toBe(1);
  });

  it('mistakes', () => {
    expect(error({ top: '' })).toBe('Each side needs a temperature from −1000 to 1000.');
    expect(error({ n: '2.5' })).toBe('The number of squares along a side must be a whole number from 2 to 10.');
    expect(error({ w: '2' })).toBe('The relaxation factor must be 0.1 to 1.95. Use 1 for plain Gauss–Seidel. At 2 and above it never settles.');
    expect(error({ start: 'x' })).toBe('The starting guess must be from −1000 to 1000.');
  });
});
