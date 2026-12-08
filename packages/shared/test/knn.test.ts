import { describe, expect, it } from 'vitest';
import { knn, parseK, parseKnnPoint, parseTraining } from '../src/knn';

const tissue = '7, 7, Bad\n7, 4, Bad\n3, 4, Good\n1, 4, Good';

describe('k-nearest neighbours', () => {
  it('the paper-tissue example: (3, 7) with k = 3 is Good', () => {
    const rows = parseTraining(tissue).rows!;
    const r = knn(rows, [3, 7], 3, 'euclidean');
    expect(r.neighbours.map((n) => Number((n.d * n.d).toFixed(6)))).toEqual([16, 25, 9, 13]);
    expect(r.neighbours.map((n) => n.rank)).toEqual([3, 4, 1, 2]);
    expect(r.nearest.map((n) => n.index)).toEqual([3, 4, 1]);
    expect(r.votes).toEqual([{ label: 'Good', count: 2 }, { label: 'Bad', count: 1 }]);
    expect(r.predicted).toBe('Good');
    expect(r.notes).toEqual([]);
    expect(r.neighbours[0]!.sum).toBe('√((7 − 3)² + (7 − 7)²)');
    const m = knn(rows, [3, 7], 3, 'manhattan');
    expect(m.neighbours.map((n) => n.d)).toEqual([4, 7, 3, 5]);
    expect(m.neighbours[1]!.sum).toBe('|7 − 3| + |4 − 7|');
    expect(m.predicted).toBe('Good');
  });
  it('k = 1 and k = all', () => {
    const rows = parseTraining(tissue).rows!;
    const one = knn(rows, [7, 6], 1, 'euclidean');
    expect(one.predicted).toBe('Bad');
    expect(one.notes).toEqual(['With k = 1 the answer is simply the class of the single nearest example, so one odd example can decide it.']);
    const all = knn(rows, [0, 0], 4, 'euclidean');
    // Two votes each: the tie goes to the class of the nearest example, (1, 4) Good.
    expect(all.predicted).toBe('Good');
    expect(all.notes).toEqual(['Bad and Good each have 2 votes. The tie goes to Good, the class of the nearest of them; choosing an odd k avoids ties with two classes.', 'With k equal to the number of examples every example votes, so the answer is just the most common class.']);
  });
  it('equal distances at the boundary are noted', () => {
    const rows = parseTraining('0 A\n2 B\n5 A').rows!;
    const r = knn(rows, [1], 1, 'euclidean');
    expect(r.nearest.map((n) => n.index)).toEqual([1]);
    expect(r.notes[0]).toBe('Examples 1 and 2 are equally far (1), and only one fits in the 1 nearest. The one typed first is used; your book may choose differently.');
  });
  it('negative coordinates are bracketed in the working', () => {
    const rows = parseTraining('-1, 2, A\n3, 4, B').rows!;
    expect(knn(rows, [-2, 0], 1, 'euclidean').neighbours[0]!.sum).toBe('√((−1 − (−2))² + (2 − 0)²)');
  });
  it('reads training examples, the point and k, and explains mistakes', () => {
    expect(parseTraining('(7, 7) bad; (3 4) Good; 1 4 good').rows).toEqual([{ x: [7, 7], label: 'bad' }, { x: [3, 4], label: 'Good' }, { x: [1, 4], label: 'Good' }]);
    expect(parseTraining('7, 7, Bad').error).toContain('at least 2 training examples');
    expect(parseTraining('7, 7, Bad\n3, 4').error).toBe('Line 2 ends with a number. End each line with the class, like Good or Bad.');
    expect(parseTraining('7, 7, Bad\n3, x, Good').error).toBe('Line 2: "x" is not a number. Only the last item on a line is the class.');
    expect(parseTraining('7, 7, Bad\n3, Good').error).toBe('Line 2 has 1 number; line 1 has 2.');
    expect(parseTraining('7, 7, Bad\n3, 4, bad').error).toBe('Every example has the same class, so there is nothing to decide.');
    expect(parseTraining('Bad\n3, Good').error).toBe('Line 1 needs at least one number and a class, like 7, 7, Bad.');
    expect(parseKnnPoint('(3, 7)', 2).point).toEqual([3, 7]);
    expect(parseKnnPoint('3', 2).error).toBe('The new point needs 2 numbers, like the training examples.');
    expect(parseKnnPoint('3, y', 2).error).toBe('"y" is not a number.');
    expect(parseKnnPoint('', 2).error).toBe('Type the new point to classify.');
    expect(parseK('3', 4).k).toBe(3);
    expect(parseK('0', 4).error).toBe('k must be at least 1.');
    expect(parseK('5', 4).error).toBe('k cannot be more than the 4 training examples.');
    expect(parseK('2.5', 4).error).toBe('k must be a whole number, like 3.');
  });
  it('random data: the chosen ones are never farther than any left out, and votes add up to k', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      const rows = Array.from({ length: n }, (_, i) => ({ x: [Math.floor(rnd() * 20), Math.floor(rnd() * 20)], label: i === 0 ? 'A' : i === 1 ? 'B' : rnd() < 0.5 ? 'A' : rnd() < 0.5 ? 'B' : 'C' }));
      const k = 1 + Math.floor(rnd() * n);
      const r = knn(rows, [Math.floor(rnd() * 20), Math.floor(rnd() * 20)], k, t % 2 ? 'euclidean' : 'manhattan');
      expect(r.nearest).toHaveLength(k);
      expect(r.votes.reduce((s, v) => s + v.count, 0)).toBe(k);
      const farthestIn = Math.max(...r.nearest.map((x) => x.d));
      for (const x of r.neighbours.filter((y) => !y.chosen)) expect(x.d).toBeGreaterThanOrEqual(farthestIn - 1e-9);
      expect(r.votes.find((v) => v.label === r.predicted)!.count).toBe(r.votes[0]!.count);
      expect([...r.neighbours.map((x) => x.rank)].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    }
  });
});
