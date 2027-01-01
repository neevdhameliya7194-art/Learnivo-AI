import { describe, expect, it } from 'vitest';
import { parseSlab, slabFit, solveSlab, type SlabOp, type SlabResult } from '../src/slaballoc';

const base = { object: '700', align: '8', slab: '4096', header: '64', ops: 'a7 f2 f4 a1 f6 f7 r' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseSlab({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return p.values;
};

describe('slab allocator', () => {
  it('sizes worked by hand', () => {
    // 700 → 704; (4096 − 64)/704 = 5.7 → 5; 4032 − 3520 = 512
    expect(slabFit(700, 8, 4096, 64)).toEqual({ size: 704, perSlab: 5, tail: 512, buddy: 1024 });
    expect(slabFit(1024, 64, 4096, 0)).toEqual({ size: 1024, perSlab: 4, tail: 0, buddy: 1024 });
    expect(slabFit(1025, 1, 4096, 0).buddy).toBe(2048);
  });

  it('a run worked by hand: partly used slabs first, the slot freed last first, reap', () => {
    const r = run();
    expect(r.steps.map((s) => s.slabs.map((x) => x.slots.map((v) => v ?? '.').join(' ')))).toEqual([
      ['1 2 3 4 5', '6 7 . . .'],
      ['1 . 3 4 5', '6 7 . . .'],
      ['1 . 3 . 5', '6 7 . . .'],
      ['1 . 3 8 5', '6 7 . . .'],
      ['1 . 3 8 5', '. 7 . . .'],
      ['1 . 3 8 5', '. . . . .'],
      ['1 . 3 8 5'],
    ]);
    expect(r.steps[0]!.note).toBe('Allocate 7 objects: 1 to 5 in slab 1; 6 and 7 in slab 2. No free slot was left, so slabs 1 and 2 are new.');
    expect(r.steps[3]!.note).toBe('Allocate object 8 in slab 1. No new slab is needed.');
    expect(r.steps[6]!.note).toBe('Reap: the empty slab 2 goes back to the page allocator.');
    expect(r.answer).toBe('5 objects fit in a slab; 512 bytes of it are left over. At the end 4 objects use 1 slab.');
    // Without the reap the empty slab is used again and nothing new is asked for.
    expect(run({ ops: 'a6 f6 a2' }).steps.at(-1)!.grown).toBe(2);
    expect(run({ ops: 'a6 f6 r a1' }).steps.at(-1)!.grown).toBe(3);
  });

  it('no object is lost or stored twice, and a new slab comes only when all are full (random)', () => {
    let seed = 7;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    let done = 0;
    for (let t = 0; t < 400; t++) {
      const ops: SlabOp[] = [];
      let alive: number[] = [];
      const want: number[][] = [];
      let id = 1;
      for (let k = 0; k < 15; k++) {
        const kind = int(5);
        if (kind < 2 || (kind < 4 && !alive.length)) {
          const count = 1 + int(4);
          ops.push({ kind: 'alloc', count });
          for (let i = 0; i < count; i++) alive = [...alive, id++];
        } else if (kind < 4) {
          const gone = alive[int(alive.length)]!;
          ops.push({ kind: 'free', id: gone });
          alive = alive.filter((x) => x !== gone);
        } else ops.push({ kind: 'reap' });
        want.push(alive);
      }
      const r = solveSlab({ object: 600 + int(900), align: 8, slab: 4096, header: 32, ops });
      if (typeof r === 'string') continue;
      done++;
      let before = 0;
      let old: SlabResult['steps'][number] | null = null;
      r.steps.forEach((s, k) => {
        const held = s.slabs.flatMap((x) => x.slots.filter((v) => v !== null));
        expect(held.sort((a, b) => a! - b!)).toEqual(want[k]);
        if (s.grown > before) {
          // Growing: afterwards at most one slab has free slots, and it is needed.
          const room = (old?.slabs ?? []).reduce((n, x) => n + x.slots.filter((v) => v === null).length, 0);
          expect((ops[k] as { count: number }).count).toBeGreaterThan(room);
          expect(s.grown - before).toBe(Math.ceil(((ops[k] as { count: number }).count - room) / r.perSlab));
        }
        if (ops[k]!.kind === 'reap') expect(s.slabs.every((x) => x.slots.some((v) => v !== null))).toBe(true);
        before = s.grown;
        old = s;
      });
      expect(r.perSlab * r.size + r.tail + 32).toBe(4096);
    }
    expect(done).toBeGreaterThan(300);
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseSlab({ ...base, ...o }).error;
    expect(e({ object: '0' })).toBe('The object size must be 1 to 32768 bytes.');
    expect(e({ align: '3' })).toBe('The alignment must be a power of 2 from 1 to 128.');
    expect(e({ slab: '5000' })).toBe('The slab size must be 4096, 8192, 16384 or 32768 bytes.');
    expect(e({ header: '2000' })).toBe('The header must be 0 to 1024 bytes.');
    expect(e({ object: '4090' })).toBe('Not even one object fits in a slab. Use a larger slab.');
    expect(e({ object: '32' })).toBe('126 objects would fit in one slab, too many to draw. Use larger objects (at most 16 in a slab).');
    expect(e({ ops: '' })).toBe('Type what happens, such as a5 f2 a1: allocate five, free object 2, allocate one.');
    expect(e({ ops: 'a1 '.repeat(31) })).toBe('Use at most 30 operations.');
    expect(e({ ops: 'a0' })).toBe('“a0” is not an operation. Use a3 (allocate three), f2 (free object 2) or r (reap).');
    expect(e({ ops: 'f' })).toBe('“f” is not an operation. Use a3 (allocate three), f2 (free object 2) or r (reap).');
    expect(e({ ops: 'a61' })).toBe('Allocate at most 60 objects in all.');
    expect(e({ ops: 'a2 f3' })).toBe('Object 3 is freed before it is allocated.');
    expect(e({ ops: 'a2 f1 f1' })).toBe('Object 1 is freed twice.');
    expect(e({ ops: 'a41' })).toBe('This needs more than 8 slabs. Allocate fewer objects.');
  });
});
