import { describe, expect, it } from 'vitest';
import { parseMissKinds, solveMissKinds } from '../src/misskinds';

const base = { refs: '0 8 0 8 0 8', size: '8', ways: '1' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseMissKinds({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveMissKinds(p.values);
};
const error = (f: Partial<typeof base>) => parseMissKinds({ ...base, ...f }).error;

/** A cache done with time stamps instead of ordered lists. */
function stamped(refs: number[], size: number, ways: number): boolean[] {
  const sets = size / ways;
  const lines: { block: number; used: number }[] = [];
  return refs.map((block, t) => {
    const line = lines.find((l) => l.block === block);
    if (line) {
      line.used = t;
      return true;
    }
    const same = lines.filter((l) => l.block % sets === block % sets);
    if (same.length === ways) lines.splice(lines.indexOf(same.reduce((a, b) => (a.used < b.used ? a : b))), 1);
    lines.push({ block, used: t });
    return false;
  });
}

describe('Three kinds of cache miss', () => {
  it('two blocks that fight for one set', () => {
    const r = run();
    expect(r.count).toEqual({ hit: 0, compulsory: 2, capacity: 0, conflict: 4 });
    expect(r.answer).toBe('6 misses in 6 references: 2 compulsory, 0 capacity and 4 conflict. More ways would help.');
    expect(run({ ways: '2' }).answer).toBe('2 misses in 6 references: 2 compulsory, 0 capacity and 0 conflict. Only first uses miss.');
  });

  it('the textbook direct-mapped, two-way and fully associative caches of four blocks: 0 8 0 6 8', () => {
    // Patterson and Hennessy: 5, 4 and 3 misses.
    const refs = '0 8 0 6 8';
    expect(run({ refs, size: '4' }).table.map((t) => t.misses)).toEqual([5, 4, 3]);
  });

  it('a loop one block too long misses every time with LRU, but not when direct mapped', () => {
    const refs = '0 1 2 3 4 0 1 2 3 4 0 1 2 3 4';
    const full = run({ refs, size: '4', ways: '4' });
    expect(full.count).toEqual({ hit: 0, compulsory: 5, capacity: 10, conflict: 0 });
    expect(full.answer).toContain('A larger cache would help.');
    const direct = run({ refs, size: '4', ways: '1' });
    expect(direct.count).toEqual({ hit: 6, compulsory: 5, capacity: 4, conflict: 0 });
    expect(direct.lucky).toBe(6);
    expect(direct.lines[6]).toBe('6 hits here would miss in the fully associative cache. There LRU threw out a block that was needed again. That cache has 15 misses in all.');
  });

  it('against a cache with time stamps and against stack distances, on 1,500 random runs', () => {
    let s = 3;
    const rand = (n: number) => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return Math.floor((s / 2147483648) * n);
    };
    for (let t = 0; t < 1500; t++) {
      const size = 2 ** rand(5);
      const ways = 2 ** rand(Math.log2(size) + 1);
      const refs = Array.from({ length: 1 + rand(40) }, () => rand(3 + rand(30)));
      const r = run({ refs: refs.join(' '), size: String(size), ways: String(ways) });
      const here = stamped(refs, size, ways);
      refs.forEach((b, i) => {
        const last = refs.lastIndexOf(b, i - 1);
        const first = i === 0 || last < 0;
        // A fully associative LRU cache holds a block while fewer than `size` others were used since.
        const held = !first && new Set(refs.slice(last + 1, i)).size < size;
        expect(r.kinds[i]).toBe(here[i] ? 'hit' : first ? 'compulsory' : held ? 'conflict' : 'capacity');
      });
      expect(r.count.compulsory).toBe(new Set(refs).size);
      expect(r.table.at(-1)!.misses).toBe(stamped(refs, size, size).filter((h) => !h).length);
      if (ways === size) expect(r.count.conflict + r.lucky).toBe(0);
      // Compulsory + capacity + conflict − lucky hits = misses of the fully associative cache + conflict.
      expect(refs.length - r.count.hit + r.lucky - r.count.conflict).toBe(r.table.at(-1)!.misses);
    }
  });

  it('words for a single miss, for no gain, and for one set', () => {
    expect(run({ refs: '5', size: '1' }).answer).toBe('1 miss in 1 reference: 1 compulsory, 0 capacity and 0 conflict. Only first uses miss.');
    expect(run({ size: '8', ways: '8' }).lines[0]).toBe('One set of 8 blocks: a block may lie anywhere (fully associative), so there are no conflict misses.');
    expect(run({ ways: '2' }).lines[0]).toBe('8 blocks ÷ 2 in a set = 4 sets. Block b goes to set b mod 4.');
  });

  it('mistakes', () => {
    expect(error({ refs: '' })).toBe('Give 1 to 40 block numbers from 0 to 999, such as 0, 8, 0.');
    expect(error({ refs: '1 -2' })).toBe('Give 1 to 40 block numbers from 0 to 999, such as 0, 8, 0.');
    expect(error({ size: '6' })).toBe('The cache must hold 1, 2, 4, 8 or 16 blocks.');
    expect(error({ ways: '16' })).toBe('The blocks in a set must be 1, 2, 4, 8 or 16, and no more than the 8 of the cache.');
    expect(error({ ways: '3' })).toBe('The blocks in a set must be 1, 2, 4, 8 or 16, and no more than the 8 of the cache.');
  });
});
