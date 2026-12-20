import { describe, expect, it } from 'vitest';
import { SVM_EXAMPLES, parseSvm, solveSvm } from '../src/svm';

const run = (...a: Parameters<typeof parseSvm>) => {
  const p = parseSvm(...a);
  if (!p.values) throw new Error(p.error);
  return solveSvm(p.values);
};
const ex = (i: number) => {
  const e = SVM_EXAMPLES[i]!;
  return run(e.pos, e.neg, e.test);
};

/** Independent check: sweep 20,000 directions and keep the widest gap, then refine around it. */
function sweep(pos: [number, number][], neg: [number, number][]) {
  const gap = (t: number) => {
    const u = [Math.cos(t), Math.sin(t)];
    return Math.min(...pos.map((p) => u[0]! * p[0] + u[1]! * p[1])) - Math.max(...neg.map((p) => u[0]! * p[0] + u[1]! * p[1]));
  };
  let bestT = 0;
  let best = -Infinity;
  const n = 20000;
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    const g = gap(t);
    if (g > best) [best, bestT] = [g, t];
  }
  let step = (2 * Math.PI) / n;
  for (let k = 0; k < 60; k++) {
    for (const t of [bestT - step, bestT + step]) {
      const g = gap(t);
      if (g > best) [best, bestT] = [g, t];
    }
    step /= 2;
  }
  return best;
}

let seed = 11;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

describe('hard-margin SVM', () => {
  it('textbook: boundary x = 2 with three support vectors', () => {
    const r = ex(0);
    expect(r.w[0]).toBeCloseTo(1, 12);
    expect(r.w[1]).toBeCloseTo(0, 12);
    expect(r.b).toBeCloseTo(-2, 12);
    expect(r.width).toBeCloseTo(2, 12);
    expect(r.answer).toBe('Maximum-margin line x − 2 = 0, margin width 2, with 3 support vectors: +(3, 1), +(3, −1), −(1, 0).');
    expect(r.lines[6]).toBe('New point (2.5, 4): w·x + b = 0.5, so class +1, 0.5 from the boundary (inside the margin)');
  });

  it('diagonal and tilted examples', () => {
    const d = ex(1);
    expect(d.w[0]).toBeCloseTo(1 / 3, 12);
    expect(d.b).toBeCloseTo(-5 / 3, 12);
    expect(d.width).toBeCloseTo(3 * Math.SQRT2, 12);
    expect(d.supports.length).toBe(4);
    const t = ex(2);
    expect(t.equation).toBe('−0.5x + 0.5y + 1 = 0');
    expect(t.testClass).toBe(-1);
    expect(t.testDistance).toBeCloseTo(Math.SQRT2, 12);
  });

  it('200 random separable sets: the widest gap matches a fine sweep, every point has y·f ≥ 1 and support vectors from both classes', () => {
    for (let k = 0; k < 200; k++) {
      const theta = rand() * 2 * Math.PI;
      const u = [Math.cos(theta), Math.sin(theta)];
      const make = (side: 1 | -1) =>
        Array.from({ length: 1 + Math.floor(rand() * 5) }, () => {
          const along = side * (0.5 + rand() * 4);
          const across = (rand() - 0.5) * 10;
          return [Math.round((along * u[0]! - across * u[1]!) * 4) / 4, Math.round((along * u[1]! + across * u[0]!) * 4) / 4] as [number, number];
        });
      const pos = make(1);
      const neg = make(-1);
      const p = parseSvm(pos.map((q) => q.join(', ')).join('; '), neg.map((q) => q.join(', ')).join('; '), '');
      const best = sweep(pos, neg);
      if (!p.values) {
        expect(best).toBeLessThan(1e-6);
        continue;
      }
      const r = solveSvm(p.values);
      expect(r.width).toBeCloseTo(best, 6);
      for (const row of r.rows) expect(row.margin).toBeGreaterThan(1 - 1e-7);
      expect(r.supports.some((s) => s.cls === 1)).toBe(true);
      expect(r.supports.some((s) => s.cls === -1)).toBe(true);
    }
  }, 20_000); // About 1 s alone, but over 5 s when the whole suite runs in parallel.

  it('two points: the perpendicular bisector, width = their distance', () => {
    const r = run('3, 4', '0, 0', '');
    expect(r.width).toBeCloseTo(5, 12);
    expect(r.w[0]).toBeCloseTo(0.24, 12);
    expect(r.w[1]).toBeCloseTo(0.32, 12);
    expect(r.b).toBeCloseTo(-1, 12);
    expect(r.lines.length).toBe(6);
  });

  it('every error message', () => {
    expect(parseSvm('', '0, 0', '').error).toBe('Type at least one point for class +1, as x, y; x, y.');
    expect(parseSvm('1, 1', '0, 0; 2', '').error).toBe('Class −1: “2” is not a point x, y.');
    expect(parseSvm(Array.from({ length: 13 }, (_, i) => `${i}, 5`).join('; '), '0, 0', '').error).toBe('Use at most 12 points in class +1.');
    expect(parseSvm('1, 2000', '0, 0', '').error).toBe('Keep coordinates between −1000 and 1000.');
    expect(parseSvm('1, 1', '0, 0', '1').error).toBe('Type the new point as two numbers, x, y, or leave it empty.');
    expect(parseSvm('0, 0; 1, 1', '0, 1; 1, 0', '').error).toBe('No straight line separates the two classes, so a hard-margin SVM has no answer. Move a point (a soft margin or a kernel would be needed).');
    expect(parseSvm('1, 1', '1, 1', '').error).toContain('No straight line separates');
    expect(parseSvm('1, 1', '−1, −1', '0, 0').values?.test).toEqual([0, 0]);
  });
});
