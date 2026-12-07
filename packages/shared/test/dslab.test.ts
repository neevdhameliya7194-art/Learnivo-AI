import { describe, expect, it } from 'vitest';
import { buildHeap, checkHash, hashInsert, heapExtract, heapInsert, heapLayout, isHeap, parseKeys, primeBelow } from '../src/dslab';

describe('hashing', () => {
  // The standard exercise: keys into a table of size 10 with h(k) = k mod 10.
  const keys = [4371, 1323, 6173, 4199, 4344, 9679, 1989];
  it('separate chaining', () => {
    const r = hashInsert(keys, 10, 'chaining');
    expect(r.table).toEqual([[], [4371], [], [1323, 6173], [4344], [], [], [], [], [4199, 9679, 1989]]);
    expect(r).toMatchObject({ totalCollisions: 3, placed: 7, failed: [], loadFactor: 0.7 });
    expect(r.avgProbes).toBeCloseTo((1 + 1 + 2 + 1 + 1 + 2 + 3) / 7, 12);
    expect(r.steps[2]!.note).toBe('6173 mod 10 = 3. Slot 3 already holds 1 key: a collision, so 6173 joins the chain.');
  });
  it('linear probing', () => {
    const r = hashInsert(keys, 10, 'linear');
    expect(r.table.map((t) => t[0] ?? null)).toEqual([9679, 4371, 1989, 1323, 6173, 4344, null, null, null, 4199]);
    expect(r.steps[6]).toMatchObject({ key: 1989, home: 9, probes: [9, 0, 1, 2], slot: 2, collisions: 3 });
    expect(r.steps[6]!.note).toBe('1989 mod 10 = 9. Slots 9, 0, 1 are taken (3 collisions), so it goes to slot 2.');
    expect(r.totalCollisions).toBe(1 + 1 + 1 + 3);
  });
  it('quadratic probing', () => {
    const r = hashInsert(keys, 10, 'quadratic');
    expect(r.table.map((t) => t[0] ?? null)).toEqual([9679, 4371, null, 1323, 6173, 4344, null, null, 1989, 4199]);
    expect(r.steps[6]!.probes).toEqual([9, 0, 3, 8]);
    expect(r.notes[0]).toMatch(/10 is not prime/);
  });
  it('double hashing with R = 7', () => {
    const r = hashInsert(keys, 10, 'double');
    expect(r.r).toBe(7);
    // 6173: home 3 taken, h₂ = 7 − (6173 mod 7) = 7 − 6 = 1 → slot 4.
    expect(r.steps[2]).toMatchObject({ probes: [3, 4], slot: 4 });
    expect(r.steps[2]!.note).toBe('6173 mod 10 = 3. h₂ = 7 − (6173 mod 7) = 1. Slot 3 is taken (1 collision), so it goes to slot 4.');
    // 4344: home 4 taken, h₂ = 7 − 4 = 3 → slot 7.
    expect(r.steps[4]).toMatchObject({ probes: [4, 7], slot: 7 });
    // Every placed key can be found again along its own probe sequence.
    for (const s of r.steps) if (s.slot !== null) expect(r.table[s.slot]).toEqual([s.key]);
  });
  it('a full table and a probe sequence that cannot reach a free slot', () => {
    const full = hashInsert([0, 1, 2, 3], 3, 'linear');
    expect(full.failed).toEqual([3]);
    expect(full.steps[3]!.note).toBe('3 mod 3 = 0. Tried 0, 1, 2: the table is full. 3 is not inserted.');
    // Quadratic probing in a table of 8: 0, 1, 4, 1, 0, 1, 4, 1 only ever reaches 3 slots.
    const stuck = hashInsert([0, 8, 16, 24], 8, 'quadratic');
    expect(stuck.failed).toEqual([24]);
    expect(stuck.steps[3]!.note).toMatch(/no free slot was reached in 8 probes, although the table is not full/);
  });
  it('helpers', () => {
    expect([primeBelow(10), primeBelow(11), primeBelow(13), primeBelow(2)]).toEqual([7, 7, 11, 1]);
    expect(checkHash(10)).toBeNull();
    expect(checkHash(1)).toMatch(/from 2 to 31/);
    expect(parseKeys('12, 7 3', 24).keys).toEqual([12, 7, 3]);
    expect(parseKeys('', 24).error).toBe('Type the keys, separated by spaces or commas.');
    expect(parseKeys('3 -4', 24).error).toMatch(/from 0 to/);
    expect(parseKeys('3 x', 24).error).toBe('"x" is not a whole number.');
    expect(parseKeys('1 2 3', 2, 'values').error).toBe('Use at most 2 values.');
  });
});

describe('binary heaps', () => {
  it('builds a max-heap bottom-up (CLRS figure 6.3)', () => {
    const r = buildHeap([4, 1, 3, 2, 16, 9, 10, 14, 8, 7], 'max');
    expect(r.heap).toEqual([16, 14, 10, 8, 7, 9, 3, 2, 4, 1]);
    expect(r.swaps).toBe(7);
    expect(r.steps[1]!.text).toBe('16 at index 4 is already at least as large as its children: no swap.');
    expect(r.steps[2]!.text).toBe('2 at index 3 is smaller than its larger child 14 at index 7: swap.');
  });
  it('builds a min-heap', () => {
    const r = buildHeap([9, 4, 7, 1, 8, 2], 'min');
    expect(r.heap).toEqual([1, 4, 2, 9, 8, 7]);
    expect(isHeap(r.heap, 'min')).toBe(true);
  });
  it('insert sifts up and extract sifts down', () => {
    const ins = heapInsert([16, 14, 10, 8, 7, 9, 3, 2, 4, 1], 15, 'max');
    expect(ins.heap).toEqual([16, 15, 10, 8, 14, 9, 3, 2, 4, 1, 7]);
    expect(ins.steps.map((s) => s.text)).toEqual(['Put 15 in the next free place, index 10.', '15 is larger than its parent 7 at index 4: swap.', '15 is larger than its parent 14 at index 1: swap.', '15 stops at index 1: its parent 16 is not smaller.']);
    const ext = heapExtract([16, 14, 10, 8, 7, 9, 3, 2, 4, 1], 'max');
    expect(ext.removed).toBe(16);
    expect(ext.heap).toEqual([14, 8, 10, 4, 7, 9, 3, 2, 1]);
    expect(heapInsert([5], 9, 'max').steps.at(-1)!.text).toBe('9 is now the root.');
    expect(heapExtract([5], 'max')).toMatchObject({ heap: [], removed: 5 });
    expect(heapExtract([], 'max')).toEqual({ heap: [], removed: null, steps: [] });
  });
  it('stays a heap and sorts when emptied, for many inputs', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 60; t++) {
      const kind = t % 2 ? 'max' : 'min';
      const values = Array.from({ length: 1 + Math.floor(rnd() * 15) }, () => Math.floor(rnd() * 50));
      let h = buildHeap(values, kind).heap;
      expect(isHeap(h, kind)).toBe(true);
      h = heapInsert(h, Math.floor(rnd() * 50), kind).heap;
      expect(isHeap(h, kind)).toBe(true);
      const out: number[] = [];
      while (h.length) {
        const e = heapExtract(h, kind);
        out.push(e.removed!);
        h = e.heap;
        expect(isHeap(h, kind)).toBe(true);
      }
      expect(out).toEqual([...out].sort((a, b) => (kind === 'max' ? b - a : a - b)));
    }
  });
  it('lays the tree out by level', () => {
    expect(heapLayout(4)).toEqual([
      { index: 0, x: 0.5, level: 0, parent: null },
      { index: 1, x: 0.25, level: 1, parent: 0 },
      { index: 2, x: 0.75, level: 1, parent: 0 },
      { index: 3, x: 0.125, level: 2, parent: 1 },
    ]);
  });
});

import { checkPractice, practiceQuestion } from '../src/labPractice';

describe('hashing and heap practice', () => {
  it('asks for a slot that the engine confirms, and always starts with a collision', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const q = practiceQuestion('hash', seed);
      expect(q.value).toBeGreaterThanOrEqual(0);
      expect(q.working[4]).toMatch(/taken|joins/);
      expect(checkPractice(q, q.answer).correct).toBe(true);
      expect(checkPractice(q, String(q.value! + 1)).correct).toBe(false);
    }
  });
  it('accepts the heap array with any separators', () => {
    const q = practiceQuestion('heap', 3);
    expect(checkPractice(q, q.answer.split(' ').join(', ')).correct).toBe(true);
    expect(checkPractice(q, q.answer.split(' ').reverse().join(' ')).correct).toBe(false);
  });
});
