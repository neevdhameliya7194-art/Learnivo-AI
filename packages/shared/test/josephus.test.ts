import { describe, expect, it } from 'vitest';
import { josephusSurvivor, parseJosephus, solveJosephus } from '../src/josephus';

const run = (...a: Parameters<typeof parseJosephus>) => {
  const p = parseJosephus(...a);
  if (!p.values) throw new Error(p.error);
  return solveJosephus(p.values);
};

/** Independent check: a boolean ring walked one seat at a time. */
function ring(n: number, k: number) {
  const alive = new Array<boolean>(n).fill(true);
  const order: number[] = [];
  let i = -1;
  for (let left = n; left > 1; left--) {
    let count = 0;
    while (count < k) {
      i = (i + 1) % n;
      if (alive[i]) count++;
    }
    alive[i] = false;
    order.push(i + 1);
  }
  return { order, survivor: alive.indexOf(true) + 1 };
}

describe('Josephus problem', () => {
  it('solves the textbook n = 7, k = 3', () => {
    const r = run('7', '3');
    expect(r.order).toEqual([3, 6, 2, 7, 5, 1]);
    expect(r.survivor).toBe(4);
    expect(r.steps[0]).toEqual({ out: 3, left: [1, 2, 4, 5, 6, 7], next: 4 });
    expect(r.steps[3]!.next).toBe(1);
    expect(r.answer).toBe('With n = 7 and every 3rd person out, the order is 3, 6, 2, 7, 5, 1, and person 4 survives. The recurrence J(m) = (J(m − 1) + 3) mod m agrees: J(7) + 1 = 4.');
  });

  it('gives the legend: 41 people, every 3rd, survivor 31', () => {
    expect(run('41', '3').survivor).toBe(31);
    expect(run('41', '3').order[40 - 1]).toBe(16);
  });

  it('uses the closed form 2L + 1 for k = 2', () => {
    const r = run('10', '2');
    expect(r.order).toEqual([2, 4, 6, 8, 10, 3, 7, 1, 9]);
    expect(r.answer).toBe('With n = 10 and every 2nd person out, the order is 2, 4, 6, 8, 10, 3, 7, 1, 9, and person 5 survives. Closed form: n = 2^3 + 2, so the survivor is 2·2 + 1 = 5.');
    for (let n = 1; n <= 60; n++) {
      const s = solveJosephus({ n, k: 2 });
      expect(2 * s.closed!.L + 1).toBe(s.survivor);
      expect(s.closed!.L).toBeLessThan(2 ** s.closed!.p);
    }
    expect(run('16', '2').survivor).toBe(1);
  });

  it('matches a seat-by-seat ring and the recurrence for every small n and k', () => {
    for (let n = 1; n <= 30; n++)
      for (let k = 1; k <= 12; k++) {
        const r = solveJosephus({ n, k });
        const b = ring(n, k);
        expect(r.order).toEqual(b.order);
        expect(r.survivor).toBe(b.survivor);
        expect(josephusSurvivor(n, k)).toBe(b.survivor);
        expect(r.table[n - 1]).toBe(b.survivor);
        expect(new Set([...r.order, r.survivor]).size).toBe(n);
      }
  });

  it('handles k = 1, k larger than n and a single person', () => {
    expect(run('5', '1').order).toEqual([1, 2, 3, 4]);
    expect(run('5', '1').answer).toContain('every person in turn out');
    expect(run('3', '11').answer).toContain('every 11th person');
    expect(run('4', '22').answer).toContain('every 22nd person');
    expect(run('1', '3').answer).toBe('With one person there is nobody to remove: person 1 survives.');
    expect(run('1', '3').steps).toEqual([]);
  });

  it('explains every mistake', () => {
    expect(parseJosephus('0', '3').error).toBe('The number of people n is a whole number from 1 to 60.');
    expect(parseJosephus('61', '3').error).toBe('The number of people n is a whole number from 1 to 60.');
    expect(parseJosephus('2.5', '3').error).toBe('The number of people n is a whole number from 1 to 60.');
    expect(parseJosephus('7', '0').error).toBe('The step k is a whole number from 1 to 100.');
    expect(parseJosephus('7', 'abc').error).toBe('The step k is a whole number from 1 to 100.');
    expect(parseJosephus('7', '101').error).toBe('The step k is a whole number from 1 to 100.');
  });
});
