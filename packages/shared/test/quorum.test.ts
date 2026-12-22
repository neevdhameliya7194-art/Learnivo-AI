import { describe, expect, it } from 'vitest';
import { parseQuorum, quorumAvailability, solveQuorum, type QuorumEvent } from '../src/quorum';

const base = { n: '3', w: '2', r: '2', p: '90', script: 'write 5, read', repair: false };
const run = (f: Partial<typeof base>) => {
  const p = parseQuorum({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveQuorum(p.values);
};
const error = (f: Partial<typeof base>) => parseQuorum({ ...base, ...f }).error;
const bits = (x: number) => [...x.toString(2)].filter((b) => b === '1').length;

describe('Quorum replication', () => {
  it('N = 3, W = R = 2: overlap of one, one failure survived, 97.2% available', () => {
    const r = run({});
    expect([r.strict, r.overlap, r.missChance]).toEqual([true, 1, 0]);
    expect(r.writeAvail).toBeCloseTo(0.972, 12);
    expect(r.answer).toBe('R + W = 4 > N = 3: reads always see the newest write. In this run, the read returned the newest value.');
    expect(r.rows[0]!.copies.map((c) => c.version)).toEqual([1, 1, 0]);
    expect(r.rows[1]!.used).toEqual([2, 3]);
  });

  it('W = R = 1 gives a stale read, and random choice misses 2 times in 3', () => {
    const r = run({ w: '1', r: '1' });
    expect(r.stale).toBe(1);
    expect(r.missChance).toBeCloseTo(2 / 3, 12);
    expect(r.rows[1]!.note).toBe('Asks copy 3 and takes the highest version, 0: 0. That is stale: the newest is 5, version 1.');
  });

  it('crashes: failed operations change nothing, a copy comes back out of date, read repair fixes it', () => {
    const r = run({ script: 'write a, down 3, write b, down 2, write c, read, up 3, read, read', repair: true });
    expect(r.rows[4]!.outcome).toBe('failed');
    expect(r.rows[4]!.copies[0]!.value).toBe('b');
    expect(r.rows[5]!.outcome).toBe('failed');
    expect(r.rows[6]!.note).toBe('Copy 3 is back with 0 (version 0), which is out of date: the newest is version 2.');
    expect(r.rows[7]!.note).toContain('Read repair brings copy 3 up to version 2.');
    expect(r.rows[8]!.copies[2]).toEqual({ value: 'b', version: 2, up: true });
    expect([r.reads, r.failed, r.stale]).toEqual([3, 2, 0]);
    expect(r.answer).toContain('2 of 3 reads returned the newest value');
    expect(run({ script: 'up 1' }).rows[0]!.note).toBe('Copy 1 is already up. Nothing changes.');
  });

  it('against listing every set of copies, for every N, W and R', () => {
    for (let n = 1; n <= 7; n++)
      for (let w = 1; w <= n; w++)
        for (let r = 1; r <= n; r++) {
          const out = solveQuorum({ n, w, r, p: 0.8, repair: false, events: [{ kind: 'read' }] });
          let [least, miss, total, up] = [n, 0, 0, 0];
          const writeSet = 2 ** w - 1;
          for (let s = 0; s < 2 ** n; s++) {
            if (bits(s) >= w) up += 0.8 ** bits(s) * 0.2 ** (n - bits(s));
            if (bits(s) !== r) continue;
            total++;
            if (!(s & writeSet)) miss++;
            least = Math.min(least, bits(s & writeSet));
          }
          expect(out.overlap).toBe(least);
          expect(out.missChance).toBeCloseTo(miss / total, 12);
          expect(out.writeAvail).toBeCloseTo(up, 12);
          expect(out.strict).toBe(miss === 0);
        }
    expect(quorumAvailability(5, 1, 1)).toBe(1);
  });

  it('with R + W > N no script of crashes and recoveries ever gives a stale read', () => {
    let seed = 11;
    const rnd = (k: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
    let answered = 0;
    for (let t = 0; t < 2000; t++) {
      const n = 1 + rnd(7);
      const w = 1 + rnd(n);
      const r = n - w + 1;
      const events: QuorumEvent[] = Array.from({ length: 20 }, () => {
        const k = (rnd(1000) >> 3) % 4;
        const node = 1 + rnd(n);
        return k === 0 ? { kind: 'write', value: String(rnd(99)) } : k === 1 ? { kind: 'read' } : { kind: k === 2 ? 'down' : 'up', node };
      });
      const out = solveQuorum({ n, w, r, p: 0.9, repair: t % 2 === 0, events });
      expect(out.stale).toBe(0);
      answered += out.rows.filter((x) => x.label === 'read' && x.outcome === 'ok').length;
    }
    expect(answered).toBeGreaterThan(1000);
  });

  it('mistakes', () => {
    expect(error({ n: '8' })).toBe('N must be a whole number from 1 to 7.');
    expect(error({ w: '4' })).toBe('W must be a whole number from 1 to N = 3.');
    expect(error({ r: '0' })).toBe('R must be a whole number from 1 to N = 3.');
    expect(error({ p: '' })).toBe('The chance that a copy is up must be 0 to 100 percent.');
    expect(error({ script: ' ' })).toBe('Type some events, such as write 5, down 3, read, up 3.');
    expect(error({ script: 'read,'.repeat(25) })).toBe('Use at most 24 events.');
    expect(error({ script: 'down 4' })).toBe('There is no copy 4. The copies are numbered 1 to 3.');
    expect(error({ script: 'crash 1' })).toBe('"crash 1" is not an event. Use write 5 (up to 4 letters or digits), read, down 2 or up 2.');
  });
});
