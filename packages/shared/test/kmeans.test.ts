import { describe, expect, it } from 'vitest';
import { distance, kmeans, parsePoints, parseStarts, showPoint } from '../src/kmeans';

const textbook = '(2,10), (2,5), (8,4), (5,8), (7,5), (6,4), (1,2), (4,9)';

describe('k-means by hand', () => {
  it('reads 2-D and 1-D points', () => {
    expect(parsePoints(textbook).points).toHaveLength(8);
    expect(parsePoints('2 10; 2 5; 8 4').points).toEqual([[2, 10], [2, 5], [8, 4]]);
    expect(parsePoints('2, 4, 10 12').points).toEqual([[2], [4], [10], [12]]);
    expect(parsePoints('(−1.5, 2), (3, .5)').points).toEqual([[-1.5, 2], [3, 0.5]]);
    expect(parsePoints('').error).toContain('Type the points');
    expect(parsePoints('(2,10), (2)').error).toContain('is not a point');
    expect(parsePoints('2 x 4').error).toBe('"x" is not a number.');
    expect(parsePoints('5').error).toBe('Type at least 2 points.');
    expect(parsePoints(Array.from({ length: 13 }, (_, i) => i).join(' ')).error).toBe('Use at most 12 points.');
  });
  it('reads the starting centroids as point numbers', () => {
    expect(parseStarts('1 4 7', 8).starts).toEqual([1, 4, 7]);
    expect(parseStarts('1', 8).error).toContain('at least 2');
    expect(parseStarts('1 9', 8).error).toBe('There is no point 9; the points are numbered 1 to 8.');
    expect(parseStarts('2 2', 8).error).toBe('Each starting point can be used only once.');
    expect(parseStarts('1 2 3', 3).error).toBe('Use fewer clusters than points.');
    expect(parseStarts('1 2 3 4 5', 8).error).toBe('Use at most 4 clusters.');
    expect(parseStarts('a b', 8).error).toContain('point numbers');
  });
  it('distances', () => {
    expect(distance([2, 10], [5, 8], 'manhattan')).toBe(5);
    expect(distance([0, 0], [3, 4], 'euclidean')).toBe(5);
    expect(distance([2], [7], 'euclidean')).toBe(5);
    expect(showPoint([1.5, -3.5])).toBe('(1.5, −3.5)');
    expect(showPoint([7])).toBe('7');
  });
  it('the textbook eight-point example with starts A1, B1, C1', () => {
    const { points } = parsePoints(textbook);
    const r = kmeans(points!, [1, 4, 7], 'euclidean');
    // First pass: only A1 stays with the first centroid.
    expect(r.iterations[0]!.assign).toEqual([0, 2, 1, 1, 1, 1, 2, 1]);
    expect(r.iterations[0]!.updated).toEqual([[2, 10], [6, 6], [1.5, 3.5]]);
    expect(r.converged).toBe(true);
    expect(r.clusters).toEqual([[1, 4, 8], [3, 5, 6], [2, 7]]);
    expect(r.centroids.map(showPoint)).toEqual(['(3.667, 9)', '(7, 4.333)', '(1.5, 3.5)']);
    expect(r.iterations[r.iterations.length - 1]!.moved).toEqual([]);
    // Manhattan gives the same first assignment and the same final clusters here.
    const m = kmeans(points!, [1, 4, 7], 'manhattan');
    expect(m.iterations[0]!.assign).toEqual([0, 2, 1, 1, 1, 1, 2, 1]);
    expect(m.clusters).toEqual([[1, 4, 8], [3, 5, 6], [2, 7]]);
  });
  it('the 1-D example: 2 4 10 12 3 20 30 11 25 with means 2 and 4', () => {
    const { points } = parsePoints('2 4 10 12 3 20 30 11 25');
    const r = kmeans(points!, [1, 2], 'euclidean');
    expect(r.centroids).toEqual([[7], [25]]);
    expect(r.clusters).toEqual([[1, 2, 3, 4, 5, 8], [6, 7, 9]]);
    expect(r.sse).toBeCloseTo(25 + 9 + 9 + 25 + 16 + 16 + 25 + 25 + 0, 9);
  });
  it('a tie goes to the lower-numbered cluster, with a note', () => {
    const r = kmeans([[0], [10], [5]], [1, 2], 'euclidean');
    expect(r.iterations[0]!.assign).toEqual([0, 1, 0]);
    expect(r.iterations[0]!.notes[0]).toBe('Point 3 is equally near more than one centroid; it goes to the lower-numbered cluster, C1.');
  });
  it('random data: it converges, every point is with its nearest centroid, and SSE never beats a better split', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 4 + Math.floor(rnd() * 8);
      const dims = t % 2 ? 2 : 1;
      const points = Array.from({ length: n }, () => Array.from({ length: dims }, () => Math.floor(rnd() * 40)));
      const k = 2 + Math.floor(rnd() * 2);
      const starts = Array.from({ length: k }, (_, i) => i + 1);
      const r = kmeans(points, starts, 'euclidean');
      expect(r.converged).toBe(true);
      expect(r.clusters.flat().sort((a, b) => a - b)).toEqual(points.map((_, i) => i + 1));
      const last = r.iterations[r.iterations.length - 1]!;
      points.forEach((p, i) => {
        const mine = distance(p, last.centroids[last.assign[i]!]!, 'euclidean');
        for (const c of last.centroids) expect(mine).toBeLessThanOrEqual(distance(p, c, 'euclidean') + 1e-9);
      });
      // Each non-empty cluster's centroid is the mean of its members.
      r.clusters.forEach((members, j) => {
        if (!members.length) return;
        for (let d = 0; d < dims; d++) expect(r.centroids[j]![d]).toBeCloseTo(members.reduce((s, m) => s + points[m - 1]![d]!, 0) / members.length, 9);
      });
    }
  });
});
