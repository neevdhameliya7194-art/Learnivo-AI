import { describe, expect, it } from 'vitest';
import { VICTIM_EXAMPLES, parseVictim, solveVictim, type VictimFields } from '../src/victimcache';

const base = VICTIM_EXAMPLES[0]!.fields;
const run = (t: Partial<VictimFields>) => {
  const p = parseVictim({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveVictim(p.values);
};

describe('victim cache', () => {
  it('two blocks that share a line need memory only once each', () => {
    const r = run({});
    expect(r.rows.map((x) => x.kind)).toEqual(['miss', 'miss', 'victim', 'victim', 'miss', 'victim', 'victim', 'victim']);
    expect(r.answer).toBe('3 trips to memory in 8 accesses. Without the victim cache there would be 8.');
    expect(r.time).toBeCloseTo(1 + (5 + 3 * 20) / 8, 12);
    expect(r.plainTime).toBe(21);
    expect(r.rows[2]!.note).toBe('Block 0 belongs in line 0 mod 4 = 0. Block 4 is there, but the victim cache still has 0. The two swap places, with no trip to memory.');
  });

  it('three blocks on one line need two places in the buffer', () => {
    const f = VICTIM_EXAMPLES[1]!.fields;
    expect(run(f).misses).toBe(9);
    expect(run({ ...f, entries: '2' }).misses).toBe(3);
    expect(run(f).answer).toBe('9 trips to memory in 9 accesses. The victim cache saves none here.');
  });

  it('random runs agree with a model that only looks at the past', () => {
    let seed = 11;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let t = 0; t < 400; t++) {
      const [lines, entries] = [[2, 4, 8][rnd(3)]!, rnd(5)];
      const refs = Array.from({ length: 24 }, () => rnd(18));
      const r = solveVictim({ lines, entries, penalty: 20, refs });
      // Time at which each block was last pushed out of its line, from the references alone.
      const outAt = new Map<number, number>();
      const got = new Map<number, number>();
      refs.forEach((b, i) => {
        const now = got.get(b % lines);
        const inBuffer = [...outAt.entries()].sort((p, q) => q[1] - p[1]).slice(0, entries).map((p) => p[0]);
        const kind = now === b ? 'hit' : inBuffer.includes(b) ? 'victim' : 'miss';
        expect(r.rows[i]!.kind).toBe(kind);
        if (now !== b) {
          // Anything older than the buffer can hold is gone for good.
          for (const k of [...outAt.keys()]) if (!inBuffer.includes(k)) outAt.delete(k);
          outAt.delete(b);
          if (now !== undefined) outAt.set(now, i);
          got.set(b % lines, b);
        }
        const row = r.rows[i]!;
        const kept = row.main.filter((x) => x !== null);
        expect(new Set([...kept, ...row.buffer]).size).toBe(kept.length + row.buffer.length);
      });
      expect(r.hits + r.victimHits + r.misses).toBe(24);
      expect(r.plainMisses).toBe(solveVictim({ lines, entries: 0, penalty: 20, refs }).misses);
    }
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<VictimFields>) => parseVictim({ ...base, ...t }).error;
    expect(bad({ lines: '3' })).toBe('The main cache has 2, 4 or 8 lines.');
    expect(bad({ entries: '5' })).toBe('The victim cache holds 0 to 4 blocks.');
    expect(bad({ penalty: '1' })).toBe('The miss penalty is a whole number from 2 to 500 cycles.');
    expect(bad({ refs: ' ' })).toBe('Type the block numbers the program uses, such as 0 4 0 4.');
    expect(bad({ refs: '1 '.repeat(25) })).toBe('Use at most 24 accesses.');
    expect(bad({ refs: '1 x' })).toBe('"x" is not a block number from 0 to 999.');
  });
});
