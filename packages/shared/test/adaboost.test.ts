import { describe, expect, it } from 'vitest';
import { adaStump, adaStumpText, bestStump, parseAdaboost, solveAdaboost, type AdaPoint } from '../src/adaboost';

const run = (...a: Parameters<typeof parseAdaboost>) => {
  const p = parseAdaboost(...a);
  if (!p.values) throw new Error(p.error);
  return solveAdaboost(p.values);
};

describe('AdaBoost with decision stumps', () => {
  it('works the first two rounds by hand: 1+ 2+ 3− 4− 5+', () => {
    const r = run('1+ 2+ 3− 4− 5+', '2');
    const [a, b] = r.rounds;
    expect(a!.theta).toBe(2.5);
    expect(a!.sign).toBe(-1);
    expect(adaStumpText(a!.theta, a!.sign)).toBe('x > 2.5 → −, else +');
    expect(a!.error).toBeCloseTo(0.2, 12);
    expect(a!.alpha).toBeCloseTo(0.5 * Math.log(4), 12);
    expect(a!.wrong).toEqual([4]);
    expect(a!.after.map((v) => Number(v.toFixed(6)))).toEqual([0.125, 0.125, 0.125, 0.125, 0.5]);
    // Round 2: two stumps tie at ε = ¼; the smaller θ wins.
    expect(b!.theta).toBe(0.5);
    expect(b!.sign).toBe(1);
    expect(b!.error).toBeCloseTo(0.25, 12);
    expect(b!.alpha).toBeCloseTo(0.5 * Math.log(3), 12);
    expect(b!.ensembleWrong).toBe(1);
    expect(r.answer).toBe('After 2 rounds the boosted classifier gets 4 of 5 training points right (training error 0.2); the bound ∏2√(ε(1 − ε)) is 0.6928.');
  });

  it('a perfect stump ends boosting at once', () => {
    const r = run('1− 2− 3+ 4+', '5');
    expect(r.rounds).toHaveLength(1);
    expect(r.rounds[0]!.error).toBe(0);
    expect(r.stopped).toBe("Round 1's stump makes no mistakes (ε = 0, α would be infinite), so boosting stops: that stump is the classifier.");
    expect(r.answer).toBe('After 1 round the boosted classifier gets 4 of 4 training points right (training error 0); the bound ∏2√(ε(1 − ε)) is 0.');
  });

  it('random data: the update leaves half the weight on mistakes, the best stump is optimal, and the bound holds', () => {
    let seed = 17;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 150; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      const xs = [...new Set(Array.from({ length: n }, () => Math.floor(rnd() * 40)))];
      const points: AdaPoint[] = xs.map((x) => ({ x, y: rnd() < 0.5 ? 1 : -1 }));
      if (points.every((p) => p.y === points[0]!.y)) continue;
      const r = solveAdaboost({ points, rounds: 6 });
      for (const row of r.rounds) {
        expect(row.weights.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 9);
        // Brute force over every half-integer threshold and both signs.
        let min = Infinity;
        for (let th = -1.5; th <= 41; th += 0.5)
          for (const s of [1, -1] as const) min = Math.min(min, points.reduce((e, p, i) => e + (adaStump(th, s, p.x) !== p.y ? row.weights[i]! : 0), 0));
        expect(row.error).toBeCloseTo(min, 9);
        if (row.error > 0) {
          expect(row.wrong.reduce((s, i) => s + row.after[i]!, 0)).toBeCloseTo(0.5, 9);
          expect(bestStump(points, row.after).error).toBeLessThanOrEqual(0.5 + 1e-9);
        }
      }
      const last = r.rounds.at(-1);
      if (last) expect(last.ensembleWrong / points.length).toBeLessThanOrEqual(r.bound + 1e-9);
    }
  });

  it('clear mistakes', () => {
    expect(parseAdaboost('1+', '2').error).toBe('Type at least two points such as 1+ 2+ 3− 4+, a value then + or −.');
    expect(parseAdaboost('1+ 2x', '2').error).toBe('"2x" is not a point. Write the value then its label, such as 2.5+ or 4−.');
    expect(parseAdaboost('1+ 1−', '2').error).toBe('Each value can appear only once.');
    expect(parseAdaboost('1+ 2+', '2').error).toBe('Give both + and − points, or there is nothing to learn.');
    expect(parseAdaboost('1+ 2−', '11').error).toBe('Rounds is a whole number from 1 to 10.');
    expect(parseAdaboost('1+ 5000−', '1').error).toBe('Keep values between −1000 and 1000.');
    expect(parseAdaboost(Array.from({ length: 17 }, (_, i) => `${i}+`).join(' '), '1').error).toBe('Use at most 16 points.');
    expect(parseAdaboost('−1.5+ 2-', '1').values?.points).toEqual([
      { x: -1.5, y: 1 },
      { x: 2, y: -1 },
    ]);
  });
});
