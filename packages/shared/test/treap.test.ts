import { describe, expect, it } from 'vitest';
import { TREAP_EXAMPLES, parseTreap, solveTreap, treapSpots, type TreapNode } from '../src/treap';

const run = (text: string) => {
  const p = parseTreap(text);
  if (!p.values) throw new Error(p.error);
  return solveTreap(p.values);
};

describe('treap', () => {
  it('keys in order do not make a chain', () => {
    const r = run(TREAP_EXAMPLES[0]!.text);
    expect(r.answer).toMatch(/^7 keys on 4 levels after \d+ rotations\. The root is 40, with the highest priority, 91\.$/);
    expect(r.plainLevels).toBe(7);
  });

  it('one insertion and one deletion, turn by turn', () => {
    const r = run('50:80 30:60 70:55 40:90');
    expect(r.frames.map((f) => f.rotation)).toEqual([null, null, null, null, 'left', 'right']);
    expect(r.frames[4]!.note).toBe('Priority 90 beats 60, so rotate left: 40 moves above 30.');
    expect(r.root!.key).toBe(40);
    const d = run('50:80 30:60 70:55 -50');
    expect(d.root).toMatchObject({ key: 30, right: { key: 70 } });
    expect(d.frames.at(-1)!.note).toBe('50 is a leaf now. Remove it.');
    expect(run('5:1 -5').answer).toBe('The tree is empty after 0 rotations.');
  });

  it('random runs end in the only tree that fits the keys and priorities', () => {
    let seed = 21;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    const build = (list: [number, number][]): TreapNode | null => {
      if (!list.length) return null;
      const [key, priority] = list.reduce((a, b) => (b[1] > a[1] ? b : a));
      return { key, priority, left: build(list.filter((x) => x[0] < key)), right: build(list.filter((x) => x[0] > key)) };
    };
    for (let t = 0; t < 500; t++) {
      const live = new Map<number, number>();
      const ops: string[] = [];
      const free = Array.from({ length: 40 }, (_, i) => i);
      while (ops.length < 14) {
        const key = rnd(30);
        if (live.has(key)) {
          live.delete(key);
          ops.push(`-${key}`);
        } else {
          const p = free.splice(rnd(free.length), 1)[0]!;
          live.set(key, p);
          ops.push(`${key}:${p}`);
        }
      }
      const r = run(ops.join(' '));
      expect(r.root).toEqual(build([...live]));
      expect(r.frames.filter((f) => f.rotation).length).toBe(r.rotations);
      // Every picture keeps the keys in order; one rotation moves nobody sideways.
      for (const f of r.frames) expect(f.spots.map((s) => s.key)).toEqual(f.spots.map((s) => s.key).sort((a, b) => a - b));
      expect(treapSpots(r.root)).toHaveLength(r.size);
    }
  });

  it('clear mistakes', () => {
    expect(parseTreap('').error).toBe('Type key:priority pairs, such as 50:80 30:60.');
    expect(parseTreap('5:1 5:2').error).toBe('The key 5 is in the tree already.');
    expect(parseTreap('5:1 6:1').error).toBe('The priority 1 is used twice. Every priority must differ.');
    expect(parseTreap('5:1 -6').error).toBe('The key 6 is not in the tree, so it cannot be deleted.');
    expect(parseTreap('5').error).toBe('"5" is not clear. Insert with key:priority (0 to 999), delete with -key.');
    expect(parseTreap(Array.from({ length: 15 }, (_, i) => `${i}:${i}`).join(' ')).error).toBe('Use at most 14 operations.');
  });
});
