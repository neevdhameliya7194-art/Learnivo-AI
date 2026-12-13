import { describe, expect, it } from 'vitest';
import { parseSpearman, solveSpearman, spearmanRanks, spearmanStrength } from '../src/spearman';

const run = (x: string, y: string) => {
  const p = parseSpearman(x, y);
  if (!p.values) throw new Error(p.error);
  return solveSpearman(p.values);
};

describe("Spearman's rank correlation", () => {
  it('two judges ranking ten contestants (no ties): Σd² = 200, ρ = −0.2121', () => {
    const r = run('1 6 5 10 3 2 4 9 7 8', '3 5 8 4 7 10 2 1 6 9');
    expect(r.sumD2).toBe(200);
    expect(r.ties).toEqual([]);
    expect(r.rho).toBeCloseTo(1 - (6 * 200) / 990, 12);
    expect(r.pearsonRanks).toBeCloseTo(r.rho, 12);
    expect(r.answer).toBe('ρ = 1 − 6 × (200) / (10 × (10² − 1)) = −0.2121: a very weak negative rank correlation.');
  });

  it('marks with ties: average ranks and the correction (m³ − m)/12 give ρ = 0.5455', () => {
    const r = run('68, 64, 75, 50, 64, 80, 75, 40, 55, 64', '62, 58, 68, 45, 81, 60, 68, 48, 50, 70');
    expect(r.rx).toEqual([4, 6, 2.5, 9, 6, 1, 2.5, 10, 8, 6]);
    expect(r.ry).toEqual([5, 7, 3.5, 10, 1, 6, 3.5, 9, 8, 2]);
    expect(r.sumD2).toBe(72);
    expect(r.ties.map((t) => [t.list, t.value, t.count, t.rank, t.correction])).toEqual([
      ['x', 75, 2, 2.5, 0.5],
      ['x', 64, 3, 6, 2],
      ['y', 68, 2, 3.5, 0.5],
    ]);
    expect(r.correction).toBe(3);
    expect(r.rho).toBeCloseTo(1 - (6 * 75) / 990, 12);
    expect(r.answer).toBe('ρ = 1 − 6 × (72 + 3) / (10 × (10² − 1)) = 0.5455: a moderate positive rank correlation (with the tie correction; Pearson’s r on the ranks is 0.5556).');
  });

  it('perfect agreement and perfect reversal, and a monotone change of scale keeps ρ', () => {
    expect(run('1 2 3 4 5', '10 20 30 40 50').answer).toBe('ρ = 1 − 6 × (0) / (5 × (5² − 1)) = 1: a perfect positive rank correlation.');
    expect(run('1 2 3 4 5', '9 7 5 3 1').rho).toBeCloseTo(-1, 12);
    expect(run('1 2 3 4 5', '9 7 5 3 1').strength).toBe('perfect negative');
    const a = run('3 1 4 1.5 9 2.6', '2 7 1 8 2.8 1.8');
    const b = run('3 1 4 1.5 9 2.6', '4 49 1 64 7.84 3.24'); // y squared: same order
    expect(b.rho).toBeCloseTo(a.rho, 12);
    expect(spearmanStrength(0)).toBe('no');
    expect(spearmanStrength(0.31)).toBe('weak positive');
    expect(spearmanStrength(-0.1)).toBe('very weak negative');
    expect(spearmanStrength(0.8)).toBe('strong positive');
  });

  it('agrees with Pearson on the ranks for random data without ties, and stays in [−1, 1]', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 3 + Math.floor(rnd() * 20);
      const perm = (k: number) => {
        const p = Array.from({ length: k }, (_, i) => i + 1);
        for (let i = k - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          [p[i], p[j]] = [p[j]!, p[i]!];
        }
        return p;
      };
      const r = run(perm(n).join(' '), perm(n).join(' '));
      expect(r.rho).toBeCloseTo(r.pearsonRanks, 9);
      expect(Math.abs(r.rho)).toBeLessThanOrEqual(1 + 1e-12);
      // With ties the ranks still add to n(n + 1)/2.
      const tied = run(Array.from({ length: n }, () => Math.floor(rnd() * 4)).join(' ') + ' 9', Array.from({ length: n }, () => Math.floor(rnd() * 5)).join(' ') + ' 9');
      expect(tied.rx.reduce((s, v) => s + v, 0)).toBeCloseTo(((n + 1) * (n + 2)) / 2, 9);
    }
    expect(spearmanRanks([5, 5, 5, 1]).ranks).toEqual([2, 2, 2, 4]);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseSpearman('', '1 2 3').error).toBe('Enter the first values, separated by commas or spaces.');
    expect(parseSpearman('1 2 3', ' ').error).toBe('Enter the second values, separated by commas or spaces.');
    expect(parseSpearman('1 x 3', '1 2 3').error).toBe('"x" in the first list is not a number.');
    expect(parseSpearman('1 2 3', '1 2 y').error).toBe('"y" in the second list is not a number.');
    expect(parseSpearman('1 2 3', '1 2').error).toBe('The lists must pair up: the first has 3 values and the second has 2.');
    expect(parseSpearman('1 2', '1 2').error).toBe('Enter at least 3 pairs to rank.');
    const many = Array.from({ length: 31 }, (_, i) => i).join(' ');
    expect(parseSpearman(many, many).error).toBe('Keep it to 30 pairs at most, so the table stays readable.');
    expect(parseSpearman('4 4 4', '1 2 3').error).toBe('All the first values are equal, so they cannot be ranked against each other.');
    expect(parseSpearman('1 2 3', '7 7 7').error).toBe('All the second values are equal, so they cannot be ranked against each other.');
    expect(parseSpearman('−1; 2, 3', '1 2 3').values!.x).toEqual([-1, 2, 3]);
  });
});
