import { describe, expect, it } from 'vitest';
import { seededRandom } from '../src/localgen';
import { isPositional, optionOrder } from '../src/shuffle';

const opts = ['FCFS', 'SJF', 'Round robin', 'Priority'];

describe('optionOrder', () => {
  it('is a permutation of every option, the same for the same seed', () => {
    for (let seed = 1; seed < 200; seed++) {
      const order = optionOrder(opts, seed);
      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      expect(optionOrder(opts, seed)).toEqual(order);
    }
  });

  it('actually varies the order across attempts, and puts the first option elsewhere fairly often', () => {
    const orders = new Set<string>();
    let firstMoved = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const order = optionOrder(opts, seed);
      orders.add(order.join(''));
      if (order[0] !== 0) firstMoved++;
    }
    expect(orders.size).toBe(24); // all 4! orders occur
    expect(firstMoved / 400).toBeGreaterThan(0.6); // about 3/4 expected
  });

  it('keeps questions whose options refer to positions in their written order', () => {
    for (const options of [
      ['Paging', 'Segmentation', 'Both A and B', 'Neither'],
      ['TCP', 'UDP', 'IP', 'All of the above'],
      ['1', '2', 'None of these', '4'],
      ['x', 'Only (b)', 'y', 'z'],
      ['p', 'q', 'A or B', 's'],
    ]) {
      expect(isPositional(options)).toBe(true);
      expect(optionOrder(options, 7)).toEqual([0, 1, 2, 3]);
    }
  });

  it('does not mistake ordinary words for positions', () => {
    expect(isPositional(['A stack', 'A queue', 'A tree', 'A graph'])).toBe(false);
    expect(isPositional(['Bandwidth', 'Latency', 'Data rate', 'Jitter'])).toBe(false);
    expect(isPositional(['Class A and B networks', 'x'])).toBe(true); // ambiguous: kept in order, the safe side
  });

  it('handles one-option and empty questions', () => {
    expect(optionOrder(['only'], 3)).toEqual([0]);
    expect(optionOrder([], 3)).toEqual([]);
  });
});

describe('seededRandom', () => {
  it('stays in [0, 1)', () => {
    const r = seededRandom(42);
    for (let i = 0; i < 1000; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
