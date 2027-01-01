import { describe, expect, it } from 'vitest';
import { PLRU_EXAMPLES, PLRU_WAYS, parsePlru, plruPath, plruTouch, plruVictim, solvePlru, type PlruWays } from '../src/plru';

const run = (ways: PlruWays, text: string) => {
  const p = parsePlru(ways, text);
  if (!p.values) throw new Error(p.error);
  return solvePlru(p.values);
};

describe('Tree pseudo-LRU', () => {
  it('four ways: bits after each access, by hand', () => {
    // Bits are root, left pair, right pair.
    const r = run(4, 'A B C D A E');
    expect(r.rows.map((x) => x.bits.join(''))).toEqual(['110', '100', '001', '000', '110', '011']);
    // After A B C D A true LRU would replace B, but the tree points at C.
    expect(r.rows[4]!.next).toBe(2);
    expect(r.rows[5]).toMatchObject({ evicted: 'C', lruEvicted: 'B', oldest: 'B' });
    expect(r.wrong).toBe(1);
  });

  it('two ways is exactly true LRU', () => {
    let seed = 9;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 60; t++) {
      const r = run(2, Array.from({ length: 30 }, () => 'ABCD'[rnd(4)]).join(' '));
      expect(r.rows.map((x) => x.hit)).toEqual(r.rows.map((x) => x.lruHit));
      expect(r.wrong).toBe(0);
    }
  });

  it('matches a recursive model, and never replaces the block just used', () => {
    // Each half remembers which side was used last; the victim is found on the other side.
    type Tree = { last: number; kids: [Tree, Tree] } | null;
    const make = (n: number): Tree => (n === 1 ? null : { last: 1, kids: [make(n / 2), make(n / 2)] });
    const touch = (t: Tree, way: number, n: number): void => {
      if (!t) return;
      const side = way >= n / 2 ? 1 : 0;
      t.last = side;
      touch(t.kids[side]!, way % (n / 2), n / 2);
    };
    const victim = (t: Tree, n: number): number => (t ? (1 - t.last) * (n / 2) + victim(t.kids[1 - t.last]!, n / 2) : 0);
    let seed = 4;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (const ways of PLRU_WAYS)
      for (let t = 0; t < 50; t++) {
        const blocks = Array.from({ length: 40 }, () => String(rnd(ways + 3)));
        const r = run(ways, blocks.join(' '));
        const tree = make(ways);
        const slots: (string | null)[] = Array<string | null>(ways).fill(null);
        const lru: string[] = [];
        for (const [i, b] of blocks.entries()) {
          let way = slots.indexOf(b);
          expect(r.rows[i]!.hit).toBe(way >= 0);
          if (way < 0) way = slots.includes(null) ? slots.indexOf(null) : victim(tree, ways);
          slots[way] = b;
          touch(tree, way, ways);
          expect(r.rows[i]!.slots).toEqual(slots);
          if (ways > 1) expect(r.rows[i]!.next).not.toBe(way);
          const at = lru.indexOf(b);
          expect(r.rows[i]!.lruHit).toBe(at >= 0);
          if (at >= 0) lru.splice(at, 1);
          else if (lru.length === ways) lru.shift();
          lru.push(b);
        }
      }
  });

  it('a loop one block too long: LRU always misses, the tree does better', () => {
    const r = run(4, PLRU_EXAMPLES[1]!.blocks);
    expect(r.lruHits).toBe(0);
    expect(r.hits).toBeGreaterThan(0);
    expect(r.answer).toContain('fewer than true LRU');
  });

  it('bits to store and helpers', () => {
    expect(PLRU_WAYS.map((w) => [run(w, 'A').plruBits, run(w, 'A').lruBits])).toEqual([[1, 1], [3, 5], [7, 16]]);
    expect(plruPath(5, 8)).toEqual([0, 2, 5]);
    expect(plruVictim([0, 0, 0], 4)).toBe(0);
    expect(plruTouch([0, 0, 0], 3, 4)).toEqual([0, 0, 0]);
    expect(run(4, 'A').answer).toBe('Tree pseudo-LRU has 1 miss in 1 access, the same as true LRU.');
  });

  it('clear mistakes', () => {
    expect(parsePlru(4, ' ').error).toBe('Type the blocks in the order they are used, such as A B C D A E.');
    expect(parsePlru(4, 'A B?').error).toBe('"B?" is not a block name. Use up to 3 letters or digits.');
    expect(parsePlru(4, 'A '.repeat(41)).error).toBe('Use at most 40 accesses.');
  });
});
