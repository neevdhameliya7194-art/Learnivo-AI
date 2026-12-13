import { describe, expect, it } from 'vitest';
import { linhashAddress, parseLinhash, solveLinhash } from '../src/linhash';

const run = (keys: string, n = '2', c = '2') => {
  const p = parseLinhash(keys, n, c);
  if (!p.values) throw new Error(p.error);
  return solveLinhash(p.values);
};

describe('Linear hashing', () => {
  it('splits bucket next on an overflow, not the bucket that overflowed', () => {
    const r = run('12, 7, 33, 18, 25');
    const s = r.steps[4]!;
    expect(s.overflowed).toBe(true);
    expect(s.bucket).toBe(1);
    expect(s.split).toBe(0);
    expect(s.events[1]).toBe('Bucket 1 is full, so 25 goes on an overflow page. An overflow triggers a split of bucket next = 0, not of bucket 1.');
    expect(s.events[2]).toBe('Bucket 0 splits with h1(k) = k mod 4: 12 stays in bucket 0 and 18 moves to the new bucket 2.');
    expect(s.state.summary).toBe('Level 0, next 1. 0: 12 · 1: 7, 33 + overflow 25 · 2: 18');
  });

  it('uses h(i+1) for a bucket below next and raises the level when a round ends', () => {
    const r = run('12, 7, 33, 18, 25, 4, 9, 21, 16, 30');
    expect(r.steps[5]!.events[0]).toBe('h0(4) = 4 mod 2 = 0, which is below next = 1: bucket 0 has already split this round, so use h1(4) = 4 mod 4 = 0.');
    expect(r.steps[6]!.events[3]).toBe('Every one of the 2 buckets of this round has split, so the level rises to 1 (now 4 buckets, hashing with mod 4) and next goes back to 0.');
    expect(r.final.summary).toBe('Level 1, next 1. 0: 16 · 1: 33, 25 + overflow 9, 21 · 2: 18, 30 · 3: 7 · 4: 12, 4');
    expect(r.answer).toBe('10 keys in 5 buckets after 3 splits; level 1, next = 1, 2 keys on overflow pages, load factor 1.');
  });

  it('works with three starting buckets and leaves duplicates out', () => {
    const r = run('3, 6, 9, 12, 15, 18, 21, 9', '3', '2');
    expect(r.skipped).toEqual([9]);
    expect(r.answer).toBe('7 keys in 7 buckets after 4 splits; level 1, next = 1, 2 keys on overflow pages, load factor 0.5.');
  });

  it('keeps every key findable on random inputs (independent address check)', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 4);
      const c = 1 + Math.floor(rnd() * 3);
      const keys = Array.from({ length: 5 + Math.floor(rnd() * 19) }, () => Math.floor(rnd() * 500));
      const r = run(keys.join(','), String(n), String(c));
      for (const s of r.steps) {
        const { level, next, buckets } = s.state;
        expect(buckets.length).toBe(n * 2 ** level + next);
        expect(next).toBeLessThan(n * 2 ** level);
        for (const b of buckets) for (const k of b.keys) expect(linhashAddress(k, n, level, next)).toBe(b.index);
      }
      const all = r.final.buckets.flatMap((b) => b.keys).sort((a, b) => a - b);
      expect(all).toEqual([...new Set(keys)].sort((a, b) => a - b));
      expect(r.splits).toBe(r.steps.filter((s) => s.overflowed).length);
      expect(r.loadFactor).toBeCloseTo(all.length / (r.final.buckets.length * c), 10);
    }
  });

  it('clear mistakes', () => {
    expect(parseLinhash('1', '0', '2').error).toBe('The starting number of buckets N must be a whole number from 1 to 8.');
    expect(parseLinhash('1', '2', '5').error).toBe('Keys per bucket must be a whole number from 1 to 4.');
    expect(parseLinhash('', '2', '2').error).toBe('Type the keys to insert, separated by commas, like 12, 7, 33, 18.');
    expect(parseLinhash(Array.from({ length: 25 }, (_, i) => i).join(','), '2', '2').error).toBe('Use at most 24 keys.');
    expect(parseLinhash('4, x', '2', '2').error).toBe('"x" is not a whole number from 0 to 9999.');
  });
});
