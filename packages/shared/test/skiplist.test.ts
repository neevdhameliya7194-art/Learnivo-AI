import { describe, expect, it } from 'vitest';
import { parseSkipList, skipNext, solveSkipList, type SkipKey } from '../src/skiplist';

const KEYS = '3:1 6:4 7:1 9:2 12:1 17:2 19:1 21:3 25:1 26:2';
const run = (keys: string, target: string, h = 2) => {
  const p = parseSkipList(keys, target, h);
  if (!p.values) throw new Error(p.error);
  return solveSkipList(p.values);
};

/** Independent check: the predecessor on each level is simply the largest key below the target with a tall enough tower. */
function bruteUpdate(keys: SkipKey[], t: number, levels: number) {
  return Array.from({ length: levels }, (_, i) => {
    const below = keys.filter((k) => k.key < t && k.height >= i + 1);
    return below.length ? below[below.length - 1]!.key : null;
  });
}

describe('Skip list search and insertion', () => {
  it('finds 19 in the textbook list with 6 comparisons', () => {
    const r = run(KEYS, '19');
    expect(r.levels).toBe(4);
    expect(r.steps.map((s) => s.note)).toEqual([
      'Level 4: 6 < 19, so move right to 6.',
      'Level 4: after 6 comes NIL (the end), so go down to level 3.',
      'Level 3: the next key is 21 ≥ 19, so go down to level 2.',
      'Level 2: 9 < 19, so move right to 9.',
      'Level 2: 17 < 19, so move right to 17.',
      'Level 2: the next key is 21 ≥ 19, so go down to level 1.',
      'Level 1: the next key is 19 = 19: found.',
    ]);
    expect(r.comparisons).toBe(6);
    expect(r.found).toBe(true);
    expect(r.linear).toBe(7);
    expect(r.pointers).toBe(18);
    expect(r.update).toEqual([17, 17, 6, 6]);
    expect(r.answer).toBe('19 found with 6 key comparisons; a scan of level 1 alone needs 7.');
    expect(r.after).toBeNull();
  });

  it('reports a missing key and where it would be linked in', () => {
    const r = run(KEYS, '20', 3);
    expect(r.found).toBe(false);
    expect(r.steps.at(-1)!.note).toBe('Level 1: the next key is 21 > 20, so 20 is not in the list.');
    expect(r.answer).toBe('20 is not in the list (7 key comparisons). Inserting it with height 3 links it in at level 1 after 19, level 2 after 17, level 3 after 6.');
    expect(r.after!.map((k) => `${k.key}:${k.height}`).join(' ')).toBe('3:1 6:4 7:1 9:2 12:1 17:2 19:1 20:3 21:3 25:1 26:2');
  });

  it('a new key taller than the list links in after the head on the new levels', () => {
    const r = run('5:1 8:2', '1', 4);
    expect(r.answer).toBe('1 is not in the list (2 key comparisons). Inserting it with height 4 links it in at level 1 after the head, level 2 after the head, level 3 after the head, level 4 after the head.');
    const end = run('5:1 8:2', '30', 1);
    expect(end.steps.at(-1)!.note).toBe('Level 1: after 8 comes NIL, so 30 is not in the list.');
    expect(end.linear).toBe(2);
  });

  it('with every height 1 it is a plain linked list, as slow as a linear scan', () => {
    const r = run('2 4 6 8 10 12 14 16', '15');
    expect(r.levels).toBe(1);
    expect(r.comparisons).toBe(8);
    expect(r.linear).toBe(8);
  });

  it('matches a brute-force predecessor search and never makes more comparisons than its path allows, on random lists', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let n = 0; n < 200; n++) {
      const set = new Set<number>();
      const size = 1 + Math.floor(rnd() * 16);
      while (set.size < size) set.add(Math.floor(rnd() * 100));
      const keys = [...set].map((key) => {
        let h = 1;
        while (h < 5 && rnd() < 0.5) h++;
        return `${key}:${h}`;
      });
      const t = Math.floor(rnd() * 100);
      const r = run(keys.join(' '), String(t));
      const ks = r.input.keys;
      expect(r.found).toBe(ks.some((k) => k.key === t));
      expect(r.update).toEqual(bruteUpdate(ks, t, r.levels));
      // Each step compares with at most one key; moves right equal the 'right' steps.
      expect(r.comparisons).toBeLessThanOrEqual(r.steps.length);
      expect(r.steps.filter((s) => s.kind === 'down').length).toBe(r.levels - 1);
      // Every 'right' move follows a real pointer on its level.
      let at: number | null = null;
      for (const s of r.steps) {
        if (s.kind === 'right') expect(skipNext(ks, at, s.level)).toBe(s.at);
        at = s.at;
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseSkipList('', '3', 2).error).toBe('Type the keys with their heights, such as 3:1 6:2 9:3.');
    expect(parseSkipList('3 x', '3', 2).error).toBe('"x" is not a key. Write a whole number from 0 to 999, with an optional height such as 12:3.');
    expect(parseSkipList('3:6', '3', 2).error).toBe('Key 3 has height 6. Heights go from 1 to 5.');
    expect(parseSkipList('3:0', '3', 2).error).toBe('Key 3 has height 0. Heights go from 1 to 5.');
    expect(parseSkipList('3 5 3:2', '3', 2).error).toBe('Key 3 appears twice. A skip list holds each key once.');
    expect(parseSkipList(Array.from({ length: 17 }, (_, i) => i).join(' '), '3', 2).error).toBe('Use at most 16 keys.');
    expect(parseSkipList('3', '-1', 2).error).toBe('The key to find is a whole number from 0 to 999.');
    expect(parseSkipList('3', '5', 6).error).toBe('The height for a new key is a whole number from 1 to 5.');
  });
});
