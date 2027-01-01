import { describe, expect, it } from 'vitest';
import { parseGc, solveGc, type GcMode } from '../src/gccollect';

const run = (o: string, r: string, m: GcMode) => {
  const p = parseGc(o, r, m);
  if (!p.values) throw new Error(p.error);
  return solveGc(p.values);
};
const HEAP = 'A 2: B D; B 1: E; C 3: F; D 2: B; E 1; F 2: C; G 1: E';

describe('Garbage collection', () => {
  it('mark–sweep keeps what the roots reach and leaves holes', () => {
    const r = run(HEAP, 'A', 'mark');
    expect(r.reachable).toEqual(['A', 'B', 'D', 'E']);
    expect(r.garbage).toEqual(['C', 'F', 'G']);
    expect(r.holes).toEqual([{ name: '', start: 3, size: 3 }, { name: '', start: 9, size: 3 }]);
    expect(r.answer).toBe('Reachable: A, B, D, E (6 words). Garbage: C, F, G (6 words). Mark–sweep leaves 2 separate holes; the largest has 3 words.');
  });

  it('Cheney copies breadth first and leaves one block', () => {
    const r = run(HEAP, 'A', 'copy');
    expect(r.steps.at(-1)!.to.map((b) => [b.name, b.start])).toEqual([['A', 0], ['B', 2], ['D', 3], ['E', 5]]);
    expect(r.holes).toEqual([{ name: '', start: 6, size: 6 }]);
  });

  it('reference counting frees G but not the circle C, F', () => {
    const r = run(HEAP, 'A', 'count');
    expect(r.leaked).toEqual(['C', 'F']);
    expect(r.steps[1]!.note).toBe('Nothing points to G: free its 1 word. Its pointers go too: E = 1.');
    expect(r.answer).toBe('Reachable: A, B, D, E (6 words). Garbage: C, F, G (6 words). Reference counting never frees C, F (5 words).');
    expect(run('A: B; B; C: D; D: B', 'A', 'count').leaked).toEqual([]);
    expect(run('A; B: B', 'A', 'count').steps.at(-1)!.note).toContain('B cannot be reached, but it still points to itself. Lost: 1 word.');
  });

  it('agrees with a plain closure on random heaps, in all three modes', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const n = 1 + Math.floor(rnd() * 10);
      const names = 'ABCDEFGHIJ'.slice(0, n).split('');
      const refs = names.map(() => names.filter(() => rnd() < 1.4 / n));
      const roots = names.filter(() => rnd() < 0.25);
      const text = names.map((x, i) => `${x} ${1 + Math.floor(rnd() * 9)}: ${refs[i]!.join(' ')}`).join('; ');
      // Reachability by repeated widening (no stack, no order).
      const reach = new Set(roots);
      for (let k = 0; k < n; k++) names.forEach((x, i) => reach.has(x) && refs[i]!.forEach((y) => reach.add(y)));
      // What counting leaves: garbage on a circle of garbage, or reached from one.
      const dead = names.filter((x) => !reach.has(x));
      const paths = new Map(dead.map((x) => [x, new Set(refs[names.indexOf(x)]!)]));
      for (let k = 0; k < n; k++) for (const s of paths.values()) for (const y of [...s]) refs[names.indexOf(y)]!.forEach((z) => s.add(z));
      const circle = dead.filter((x) => paths.get(x)!.has(x));
      const stuck = dead.filter((x) => circle.includes(x) || circle.some((y) => paths.get(y)!.has(x)));
      for (const mode of ['mark', 'copy', 'count'] as const) {
        const r = run(text, roots.join(' '), mode);
        expect(r.reachable).toEqual(names.filter((x) => reach.has(x)));
        expect(r.leaked).toEqual(stuck);
        expect(r.liveWords + r.garbageWords).toBe(r.total);
        const free = r.holes.reduce((s, h) => s + h.size, 0);
        const lost = mode === 'count' ? r.input.objects.filter((o) => stuck.includes(o.name)).reduce((s, o) => s + o.size, 0) : 0;
        expect(free).toBe(r.garbageWords - lost);
        for (const s of r.steps) {
          expect(s.heap.reduce((a, b) => a + b.size, 0)).toBe(r.total);
          s.heap.reduce((a, b) => (expect(b.start).toBe(a), a + b.size), 0);
          s.to.reduce((a, b) => (expect(b.start).toBe(a), a + b.size), 0);
        }
        if (mode === 'copy') expect([...r.steps.at(-1)!.to.map((b) => b.name)].sort()).toEqual(r.reachable);
      }
    }
  });

  it('no roots and no garbage', () => {
    expect(run('A 2; B 1', '', 'mark').answer).toBe('Nothing is reachable. Garbage: A, B (3 words). Mark–sweep frees it as one block.');
    expect(run('A 2: B; B 1', 'A', 'copy').answer).toBe('Reachable: A, B (3 words). There is no garbage.');
  });

  it('clear mistakes', () => {
    const e = (o: string, r = 'A') => parseGc(o, r, 'mark').error;
    expect(e('A 2: B; 7')).toBe('"7" is not an object. Write its letter, its size, a colon and what it points to, such as A 2: B C.');
    expect(e('A 12')).toBe('A must have a size of 1 to 9 words.');
    expect(e('A; A')).toBe('A is described twice.');
    expect(e('A: B B; B')).toBe('A points to B twice. Write it once.');
    expect(e('')).toBe('Type at least one object, such as A 2: B C.');
    expect(e('ABCDEFGHIJK'.split('').join(';'))).toBe('Use at most 10 objects.');
    expect(e('A: X')).toBe('A points to X, but there is no object X.');
    expect(e('A', 'Q')).toBe('The root Q is not one of the objects.');
  });
});
