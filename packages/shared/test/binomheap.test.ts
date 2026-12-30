import { describe, expect, it } from 'vitest';
import { BINOM_EXAMPLES, binomBuild, binomLink, binomName, binomSize, binomUnion, parseBinomHeap, solveBinomHeap, type BinomForest, type BinomOp, type BinomTree } from '../src/binomheap';

const run = (op: BinomOp, a: string, b = '') => {
  const v = parseBinomHeap(op, a, b);
  if (!v.values) throw new Error(v.error);
  return solveBinomHeap(v.values);
};
const ones = (n: number) => n.toString(2).replace(/0/g, '').length;
const keysOf = (t: BinomTree): number[] => [t.key, ...t.kids.flatMap(keysOf)];
const all = (f: BinomForest) => f.flatMap((t) => (t ? keysOf(t) : [])).sort((x, y) => x - y);
/** Checks the shape (children of degrees k−1 … 0) and the heap order all the way down. */
const sound = (t: BinomTree, k: number): boolean => t.kids.length === k && t.kids.every((c, i) => c.key >= t.key && sound(c, k - 1 - i));
const soundForest = (f: BinomForest) => f.every((t, k) => t === null || sound(t, k));

let seed = 11;
const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const list = (n: number) => Array.from({ length: n }, () => rnd(100));

describe('Binomial heap', () => {
  it('joins 7 and 3 keys like 111 + 11 in binary', () => {
    const r = run('union', BINOM_EXAMPLES[0]!.a, BINOM_EXAMPLES[0]!.b);
    expect(r.answer).toBe('10 keys: 10 = 1010 in binary, so the heap is B₃ and B₁. Minimum 3.');
    expect(r.steps.map((s) => s.note)).toEqual([
      'Two B₀. Link the pair: 6 < 17, so 17 goes under 6. Carry the new B₁.',
      'Three B₁: the carried one (root 6) stays. Link the other two: 3 < 9, so 9 goes under 3. Carry the new B₂.',
      'Two B₂. Link the pair: 3 < 5, so 5 goes under 3. Carry the new B₃.',
      'Only one B₃ (root 3), so it goes straight into the result.',
    ]);
    expect(r.links).toBe(3);
  });

  it('a join keeps every key, the tree shapes and the heap order on random heaps', () => {
    for (let i = 0; i < 300; i++) {
      const [a, b] = [list(1 + rnd(12)), list(1 + rnd(12))];
      const r = solveBinomHeap({ op: 'union', a, b });
      expect(soundForest(r.left) && soundForest(r.right) && soundForest(r.heap)).toBe(true);
      expect(all(r.heap)).toEqual([...a, ...b].sort((x, y) => x - y));
      expect(binomSize(r.heap)).toBe(a.length + b.length);
      expect(r.min).toBe(Math.min(...a, ...b));
      // Each link removes one tree, so the count follows from the binary digits.
      expect(r.links).toBe(ones(a.length) + ones(b.length) - ones(a.length + b.length));
    }
  });

  it('taking out the minimum again and again sorts the keys', () => {
    for (let i = 0; i < 60; i++) {
      const a = list(12);
      let heap = binomBuild(a);
      const out: number[] = [];
      while (binomSize(heap)) {
        const at = heap.reduce((m, t, k) => (t && (m < 0 || t.key < heap[m]!.key) ? k : m), -1);
        out.push(heap[at]!.key);
        heap = binomUnion(heap.map((t, k) => (k === at ? null : t)), heap[at]!.kids.slice().reverse()).heap;
        expect(soundForest(heap)).toBe(true);
      }
      expect(out).toEqual(a.slice().sort((x, y) => x - y));
    }
  });

  it('take out the minimum: the children of the removed root join the rest', () => {
    const r = run('extract', BINOM_EXAMPLES[2]!.a);
    expect(r).toMatchObject({ removed: 1, removedDegree: 3, links: 3, size: 10, min: 4 });
    expect(r.right.map((t) => t!.kids.length)).toEqual([0, 1, 2]);
    expect(r.answer).toBe('Removed 1. 10 keys: 10 = 1010 in binary, so the heap is B₃ and B₁. Minimum 4.');
    const two = run('extract', '5 5');
    expect(two.answer).toBe('Removed 5. 1 key: 1 = 1 in binary, so the heap is B₀. Minimum 5.');
  });

  it('empty columns, ties and names', () => {
    expect(run('union', '14 2 19 7', '11 4').steps[0]!.note).toBe('No B₀ anywhere, so this column stays empty.');
    expect(run('union', '5', '5').steps[0]!.note).toBe('Two B₀. Link the pair: both roots are 5, so either may win. Carry the new B₁.');
    expect(binomName(12)).toBe('B₁₂');
    expect(binomLink({ key: 4, kids: [] }, { key: 2, kids: [] })).toEqual({ key: 2, kids: [{ key: 4, kids: [] }] });
  });

  it('clear mistakes', () => {
    expect(parseBinomHeap('union', '', '1').error).toBe('Heap A needs at least one key.');
    expect(parseBinomHeap('union', '1', ' ').error).toBe('Heap B needs at least one key.');
    expect(parseBinomHeap('union', '1 2 3 4 5 6 7 8 9 10 11 12 13', '1').error).toBe('Heap A: use at most 12 keys.');
    expect(parseBinomHeap('union', '1 x', '1').error).toBe('“x” is not a whole number from 0 to 99.');
    expect(parseBinomHeap('union', '1', '100').error).toBe('“100” is not a whole number from 0 to 99.');
    expect(parseBinomHeap('extract', '', '').error).toBe('The heap needs at least one key.');
    expect(parseBinomHeap('extract', '4', '').error).toBe('Give at least 2 keys, so that something is left.');
  });
});
