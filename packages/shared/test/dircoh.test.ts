import { describe, expect, it } from 'vitest';
import { parseDirCoh, solveDirCoh, type DirOp } from '../src/dircoh';

const run = (n: string, t: string) => {
  const p = parseDirCoh(n, t);
  if (!p.values) throw new Error(p.error);
  return solveDirCoh(p.values);
};

describe('directory coherence', () => {
  it('three readers, then a writer', () => {
    const r = run('4', '1RA 2RA 3RA 2WA 1RA');
    expect(r.steps.map((s) => [s.kind, s.messages.length, s.state, s.sharers])).toEqual([
      ['read miss', 2, 'Shared', [1]],
      ['read miss', 2, 'Shared', [1, 2]],
      ['read miss', 2, 'Shared', [1, 2, 3]],
      ['upgrade', 6, 'Exclusive', [2]],
      ['read miss', 4, 'Shared', [1, 2]],
    ]);
    expect(r.steps[3]!.note).toBe('P2 writes A, upgrade: the directory invalidates P1, P3 only, and P2 becomes the owner. 6 messages; A is Exclusive {P2}.');
    expect(r.answer).toBe('16 messages and 2 invalidations. The directory disturbs other caches 3 times; a snooping bus would do so 15 times.');
  });

  it('a write to a block another cache owns, and hits', () => {
    const r = run('2', '1WA 1WA 1RA 2WA');
    expect(r.steps.map((s) => s.kind)).toEqual(['write miss', 'write hit', 'read hit', 'write miss']);
    expect(r.steps[3]!.messages.map((m) => [m.from, m.to, m.text])).toEqual([
      [2, 0, 'write miss'],
      [0, 1, 'fetch and invalidate'],
      [1, 0, 'data'],
      [0, 2, 'data'],
    ]);
    expect([r.hits, r.messages, r.invalidations]).toEqual([2, 6, 1]);
  });

  it('a sole sharer upgrades with two messages', () => {
    const r = run('4', '1RA 1WA');
    expect(r.steps[1]!.messages.map((m) => m.text)).toEqual(['upgrade', 'permission']);
  });

  it('agrees with separate MSI caches on 300 random traces', () => {
    let seed = 9;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let k = 0; k < 300; k++) {
      const procs = 2 + rnd(7);
      const ops: DirOp[] = Array.from({ length: 1 + rnd(16) }, () => ({ p: 1 + rnd(procs), write: rnd(2) === 0, block: 'ABC'[rnd(3)]! }));
      const r = solveDirCoh({ procs, ops });
      // Each cache on its own keeps M, S or I per block and reacts to bus events.
      const cache = Array.from({ length: procs + 1 }, () => ({}) as Record<string, 'M' | 'S' | undefined>);
      let msgs = 0;
      ops.forEach((o, i) => {
        const mine = cache[o.p]![o.block];
        const hit = mine === 'M' || (mine === 'S' && !o.write);
        if (!hit) {
          msgs += 2;
          for (let q = 1; q <= procs; q++) {
            if (q === o.p) continue;
            const st = cache[q]![o.block];
            if (st === 'M' || (st === 'S' && o.write)) msgs += 2;
            if (st) cache[q]![o.block] = o.write ? undefined : 'S';
          }
          cache[o.p]![o.block] = o.write ? 'M' : 'S';
        }
        const holders = cache.flatMap((c, q) => (c[o.block] ? [q] : []));
        const e = r.tables[i]![o.block]!;
        expect(e.sharers).toEqual(holders);
        expect(e.state === 'Exclusive').toBe(holders.some((q) => cache[q]![o.block] === 'M'));
        expect(r.steps[i]!.kind.endsWith('hit')).toBe(hit);
      });
      expect(r.messages).toBe(msgs);
      expect(r.probes).toBeLessThanOrEqual(r.snoops);
    }
  });

  it('clear mistakes', () => {
    const e = (n: string, t: string) => parseDirCoh(n, t).error;
    expect(e('9', '1RA')).toBe('The number of processors is a whole number from 2 to 8.');
    expect(e('', '1RA')).toBe('The number of processors is a whole number from 2 to 8.');
    expect(e('4', ' ')).toBe('Type each access as processor, R or W, block, such as 1RA 2WA.');
    expect(e('4', '1RA '.repeat(17))).toBe('Use at most 16 accesses.');
    expect(e('4', '1XA')).toBe('"1XA" should look like 2WA: processor 2 writes block A.');
    expect(e('4', '5RA')).toBe('There is no processor 5; they are numbered 1 to 4.');
    expect(e('4', '1RA 1RB 1RC 1RD')).toBe('Use at most 3 different blocks.');
    expect(parseDirCoh('4', 'p2wa').values!.ops).toEqual([{ p: 2, write: true, block: 'A' }]);
  });
});
