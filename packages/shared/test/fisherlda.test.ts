import { describe, expect, it } from 'vitest';
import { parseLda, solveLda } from '../src/fisherlda';

const A1 = '4, 1; 2, 4; 2, 3; 3, 6; 4, 4';
const B1 = '9, 10; 6, 8; 9, 5; 8, 7; 10, 8';

const run = (a: string, b: string, t = '') => {
  const p = parseLda(a, b, t);
  if (!p.values) throw new Error(p.error);
  return solveLda(p.values);
};

const ratio = (r: ReturnType<typeof solveLda>, ux: number, uy: number) => {
  const [s11, s12, s22] = r.sw;
  const d = (r.meanA[0] - r.meanB[0]) * ux + (r.meanA[1] - r.meanB[1]) * uy;
  return (d * d) / (s11 * ux * ux + 2 * s12 * ux * uy + s22 * uy * uy);
};

describe("Fisher's linear discriminant", () => {
  it('works the classic five-and-five tutorial example by hand', () => {
    const r = run(A1, B1, '5, 5');
    expect(r.meanA).toEqual([3, 3.6]);
    expect(r.meanB[0]).toBeCloseTo(8.4, 12);
    expect(r.meanB[1]).toBeCloseTo(7.6, 12);
    expect(r.sA[0]).toBeCloseTo(4, 10);
    expect(r.sA[1]).toBeCloseTo(-2, 10);
    expect(r.sA[2]).toBeCloseTo(13.2, 10);
    expect(r.sw[0]).toBeCloseTo(13.2, 10);
    expect(r.sw[1]).toBeCloseTo(-2.2, 10);
    expect(r.sw[2]).toBeCloseTo(26.4, 10);
    expect(r.det).toBeCloseTo(343.64, 8);
    // Sw w = mA − mB.
    expect(r.sw[0] * r.w[0] + r.sw[1] * r.w[1]).toBeCloseTo(-5.4, 10);
    expect(r.sw[1] * r.w[0] + r.sw[2] * r.w[1]).toBeCloseTo(-4, 10);
    expect(r.wrong).toBe(0);
    expect(r.upper).toBe('B');
    expect(r.test?.predicted).toBe('A');
    expect(r.answer).toBe('Project onto (0.9196, 0.393): a score above 7.442 means class B, below means class A; 10 of 10 training points are classified correctly. The new point (5, 5) scores 6.563, so it is class A.');
    expect(r.lines[3]).toBe('w = Sw⁻¹ (mA − mB) = (1/343.6) [[26.4, 2.2], [2.2, 13.2]] (−5.4, −4) = (−0.4405, −0.1882).');
    expect(r.lines[5]).toBe('Fisher ratio J = (mA − mB)ᵀ Sw⁻¹ (mA − mB) = 3.131: no other direction separates the projected means better relative to the spread inside each class.');
  });

  it('reports a misclassified training point and a direction past 90°', () => {
    const over = run('2, 3; 3, 4; 4, 4; 3, 2', '6, 5; 7, 7; 8, 6; 6, 7; 4, 3.5');
    expect(over.wrong).toBe(1);
    expect(over.rows.find((x) => x.cls !== x.predicted)).toMatchObject({ cls: 'B', x: 4, y: 3.5, predicted: 'A' });
    const tilt = run('1, 2; 2, 3; 3, 3; 4, 5; 5, 5', '1, 0; 2, 1; 3, 1; 3, 2; 5, 3; 6, 5');
    expect(tilt.angle).toBeCloseTo(131.7, 1);
    expect(tilt.unit[0]).toBeGreaterThan(0);
    expect(tilt.wrong).toBe(0);
    expect(tilt.J).toBeCloseTo(1.688, 3);
  });

  it('w maximises the Fisher ratio, checked against every tenth of a degree on random data', () => {
    let seed = 11;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let trial = 0; trial < 30; trial++) {
      const pts = (cx: number, cy: number, n: number) =>
        Array.from({ length: n }, () => `${(cx + rnd() * 4 - 2).toFixed(2)}, ${(cy + rnd() * 4 - 2).toFixed(2)}`).join('; ');
      const r = run(pts(0, 0, 3 + Math.floor(rnd() * 5)), pts(rnd() * 6 - 3, rnd() * 6 - 3, 3 + Math.floor(rnd() * 5)));
      let best = 0;
      for (let k = 0; k < 1800; k++) {
        const t = (k / 1800) * Math.PI;
        best = Math.max(best, ratio(r, Math.cos(t), Math.sin(t)));
      }
      const atW = ratio(r, r.unit[0], r.unit[1]);
      expect(atW).toBeGreaterThanOrEqual(best - 1e-9 * Math.max(1, best));
      expect(atW).toBeCloseTo(r.J, 8);
      expect(Math.hypot(r.unit[0], r.unit[1])).toBeCloseTo(1, 12);
      // The halfway threshold puts each projected mean on its own side.
      expect(Math.sign(r.projA - r.threshold)).toBe(-Math.sign(r.projB - r.threshold));
    }
  });

  it('a vertical direction and a test point exactly on the threshold', () => {
    const v = run('0, 0; 1, 0; 0, 1; 1, 1', '0, 4; 1, 4; 0, 5; 1, 5', '0.5, 2.5');
    expect(v.unit).toEqual([0, 1]);
    expect(v.angle).toBe(90);
    expect(v.threshold).toBeCloseTo(2.5, 12);
    expect(v.test?.predicted).toBe(v.upper);
  });

  it('accepts typed minus signs and spaces', () => {
    const r = run('−1 −1; −2 −1; −1 −2', '3 3; 4 3; 3 4');
    expect(r.meanA[0]).toBeCloseTo(-4 / 3, 12);
    expect(r.wrong).toBe(0);
  });

  it('explains every mistake', () => {
    expect(parseLda('1, 2', B1, '').error).toBe('Class A needs at least 2 points as x, y separated by semicolons, such as 1, 2; 3, 3.');
    expect(parseLda(A1, '', '').error).toBe('Class B needs at least 2 points as x, y separated by semicolons, such as 1, 2; 3, 3.');
    expect(parseLda(Array.from({ length: 21 }, (_, i) => `${i}, ${i % 3}`).join('; '), B1, '').error).toBe('Use at most 20 points in each class.');
    expect(parseLda('1, 2, 3; 4, 5', B1, '').error).toBe('Class A, point 1 ("1, 2, 3") needs exactly two numbers, x and y.');
    expect(parseLda(A1, '9, ten; 6, 8', '').error).toBe('Class B, point 1 ("9, ten") is not a pair of numbers.');
    expect(parseLda('1, 2; 2e7, 3', B1, '').error).toBe('Keep coordinates between −1,000,000 and 1,000,000.');
    expect(parseLda(A1, B1, '5').error).toBe('Type the new point as two numbers, x, y, or leave it empty.');
    expect(parseLda(A1, B1, '5, 9e9').error).toBe('Keep coordinates between −1,000,000 and 1,000,000.');
    expect(parseLda('1, 1; 3, 3', '1, 1; 3, 3', '').error).toBe('The two class means are the same point, so no direction separates them.');
    expect(parseLda('1, 1; 2, 2', '3, 3; 4, 4', '').error).toBe(
      'The within-class scatter matrix Sw is singular (every point of both classes lies on one straight line in the same direction), so it has no inverse. Add a point off that line.',
    );
    expect(parseLda('1, 1; 1, 1', '3, 3; 3, 3', '').error).toContain('singular');
    expect(parseLda(A1, B1, '   ').values?.test).toBeNull();
  });
});
