import { describe, expect, it } from 'vitest';
import { gbPredict, gbStump, parseGb, showGb, solveGb } from '../src/gradboost';

const run = (points: string, rate = '1', rounds = '1') => {
  const p = parseGb({ points, rate, rounds });
  if (!p.values) throw new Error(p.error);
  return solveGb(p.values);
};

describe('Gradient boosting with stumps', () => {
  it('two rounds by hand', () => {
    const r = run('1 2, 2 4, 3 9, 4 9', '0.5', '2');
    expect(r.base).toBe(6);
    expect(r.rounds[0]!.residual).toEqual([-4, -2, 3, 3]);
    expect(r.rounds[0]!.stump).toMatchObject({ split: 2.5, left: -3, right: 3, sse: 2 });
    expect(r.rounds[0]!.pred).toEqual([4.5, 4.5, 7.5, 7.5]);
    // Residuals −2.5, −0.5, 1.5, 1.5: the same split wins again.
    expect(r.rounds[1]!.stump).toMatchObject({ split: 2.5, left: -1.5, right: 1.5 });
    expect(r.rounds[1]!.pred).toEqual([3.75, 3.75, 8.25, 8.25]);
    expect(r.rounds[1]!.mse).toBeCloseTo((1.75 ** 2 + 0.25 ** 2 + 2 * 0.75 ** 2) / 4, 12);
    expect(gbPredict(r, 0, 2)).toBe(3.75);
    expect(gbPredict(r, 99, 1)).toBe(7.5);
  });

  it('stumps match brute force over thresholds, and the training error never grows', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 300; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      const pts = Array.from({ length: n }, () => [Math.floor(rnd() * 12), Math.floor(rnd() * 41) - 20]);
      if (new Set(pts.map((p) => p[0])).size < 2) continue;
      const rate = 0.05 + Math.floor(rnd() * 19) / 20;
      const r = run(pts.map((p) => p.join(' ')).join(', '), rate.toFixed(2), '12');
      let before = r.baseMse;
      for (const [k, round] of r.rounds.entries()) {
        let least = Infinity;
        for (let cut = 0.5; cut < 12; cut++) {
          const sides = [round.residual.filter((_, i) => r.input.x[i]! < cut), round.residual.filter((_, i) => r.input.x[i]! >= cut)];
          if (sides.some((s) => !s.length)) continue;
          least = Math.min(least, sides.reduce((s, v) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return s + v.reduce((a, b) => a + (b - m) ** 2, 0); }, 0));
        }
        expect(round.stump.sse).toBeCloseTo(least, 6);
        expect(round.mse).toBeLessThanOrEqual(before + 1e-9);
        before = round.mse;
        // Residuals always add up to 0, because leaves are means.
        expect(round.residual.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 8);
        r.input.x.forEach((x, i) => expect(gbPredict(r, x, k + 1)).toBeCloseTo(round.pred[i]!, 9));
      }
    }
  });

  it('takes the leftmost of equal splits and keeps equal x together', () => {
    expect(gbStump([1, 2, 3], [1, 0, 1]).split).toBe(1.5);
    expect(gbStump([1, 1, 2], [5, -5, 0]).split).toBe(1.5);
    expect(showGb(-0.25)).toBe('−0.25');
  });

  it('clear mistakes', () => {
    const e = (points: string, rate = '0.5', rounds = '3') => parseGb({ points, rate, rounds }).error;
    expect(e('1 2, 3')).toBe('"3" is not a point. Type x and y, such as 2 5.5, and a comma between points.');
    expect(e('1 2, 2 3')).toBe('Use 3 to 12 points.');
    expect(e('1 2, 1 3, 1 4')).toBe('At least two points need different x values, or there is nothing to split.');
    expect(e('1 2, 2 3, 3 99999')).toBe('Coordinates must be between −10000 and 10000.');
    expect(e('1 2, 2 3, 3 4', '1.5')).toBe('The learning rate must be 0.01 to 1.');
    expect(e('1 2, 2 3, 3 4', '1', '31')).toBe('The number of trees must be 1 to 30.');
  });
});
