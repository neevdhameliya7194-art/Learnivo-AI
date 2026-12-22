import { describe, expect, it } from 'vitest';
import { mergeLsmRuns, parseLsm, solveLsm, type LsmOp, type LsmPolicy } from '../src/lsmtree';

const base = { ops: 'put a 1', memory: '2', ratio: '2', policy: 'tiering' as LsmPolicy };
const run = (f: Partial<typeof base>) => {
  const p = parseLsm({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveLsm(p.values);
};
const error = (f: Partial<typeof base>) => parseLsm({ ...base, ...f }).error;
const eight = 'put a 1; put b 2; put c 3; put d 4; put e 5; put f 6; put g 7; put h 8';

describe('LSM tree', () => {
  it('tiering, eight keys, M = 2, T = 2: worked by hand', () => {
    const r = run({ ops: eight });
    // Flushes 2+2+2+2; merges on level 1 of 4 and 4, then on level 2 of 8.
    expect([r.flushes, r.merges, r.diskWrites]).toEqual([4, 3, 24]);
    expect(r.amplification).toBe(3);
    expect(r.runs).toBe(1);
    expect(r.steps.at(-1)!.levels.map((l) => l.map((x) => x.length))).toEqual([[], [], [8]]);
    expect(r.answer).toBe('8 writes caused 4 flushes and 3 merges: 24 entries written to disk, a write amplification of 3.');
  });

  it('leveling, the same keys: 2 + 4 + 6 (moved down without rewriting) + 2', () => {
    const r = run({ ops: eight, policy: 'leveling' });
    expect([r.flushes, r.merges, r.diskWrites]).toEqual([4, 2, 14]);
    expect(r.steps.at(-1)!.levels.map((l) => l.map((x) => x.length))).toEqual([[2], [6]]);
  });

  it('the newest copy wins, and tombstones go only at the bottom', () => {
    const newer = [{ key: 'a', value: null }, { key: 'b', value: '9' }];
    const older = [{ key: 'a', value: '1' }, { key: 'c', value: '3' }];
    expect(mergeLsmRuns([newer, older], false).map((e) => `${e.key}${e.value}`)).toEqual(['anull', 'b9', 'c3']);
    expect(mergeLsmRuns([newer, older], true).map((e) => e.key)).toEqual(['b', 'c']);
    const r = run({ ops: 'put a 1; put b 2; del a; put c 3; get a; get zz', memory: '2', ratio: '3' });
    expect(r.steps[4]!.read).toEqual({ value: null, runs: 1, from: 'level 1' });
    expect(r.steps[4]!.note).toBe('get a: a tombstone in level 1 says it was deleted, after reading 1 run on disk.');
    expect(r.steps[5]!.read).toEqual({ value: null, runs: 2, from: 'nowhere' });
    expect([r.stored, r.live]).toEqual([4, 2]);
  });

  it('nothing on disk while memory has room', () => {
    const r = run({ ops: 'put a 1; put a 2; get a', memory: '3' });
    expect(r.answer).toBe('All 2 writes fit in memory, so nothing was written to disk.');
    expect(r.steps[2]!.note).toBe('get a = 2, found in memory without reading the disk. Older copies further down are ignored.');
  });

  it('against a plain dictionary, for random workloads', () => {
    let seed = 5;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % 1000003 % n;
    for (let t = 0; t < 600; t++) {
      const ops: LsmOp[] = Array.from({ length: 40 }, () => {
        const key = 'abcdefghijkl'[rnd(12)]!;
        const k = rnd(10);
        return k < 6 ? { kind: 'put', key, value: String(rnd(100)) } : k < 8 ? { kind: 'del', key } : { kind: 'get', key };
      });
      const [M, T] = [1 + rnd(6), 2 + rnd(4)];
      const policy = t % 2 ? 'tiering' : 'leveling';
      const r = solveLsm({ ops, memory: M, ratio: T, policy });
      const truth = new Map<string, string>();
      let wrote = 0;
      r.steps.forEach((s, i) => {
        const op = ops[i]!;
        if (op.kind === 'put') truth.set(op.key, op.value);
        else if (op.kind === 'del') truth.delete(op.key);
        else expect(s.read!.value).toBe(truth.get(op.key) ?? null);
        wrote += s.wrote;
        expect(s.memory.length).toBeLessThan(M);
        s.levels.forEach((l, j) => {
          expect(l.length).toBeLessThanOrEqual(policy === 'tiering' ? T - 1 : 1);
          for (const x of l) {
            expect(x.map((e) => e.key)).toEqual([...new Set(x.map((e) => e.key))].sort());
            if (policy === 'leveling') expect(x.length).toBeLessThanOrEqual(M * T ** (j + 1));
          }
        });
      });
      expect(wrote).toBe(r.diskWrites);
      expect(r.live).toBe(truth.size);
      const end = r.steps.at(-1)!;
      expect(Object.fromEntries(mergeLsmRuns([end.memory, ...end.levels.flat()], true).map((e) => [e.key, e.value]))).toEqual(Object.fromEntries(truth));
    }
  });

  it('explains every mistake', () => {
    expect(error({ ops: ' ' })).toBe('Type at least one operation, like put a 1.');
    expect(error({ ops: 'get a;'.repeat(41) })).toBe('Use at most 40 operations.');
    expect(error({ ops: 'add a 1' })).toBe('“add a 1” should start with put, del or get.');
    expect(error({ ops: 'get' })).toBe('“get” needs a key of 1 to 3 letters or digits.');
    expect(error({ ops: 'put a' })).toBe('“put a” needs one value of 1 to 3 letters or digits after the key, like put a 1.');
    expect(error({ ops: 'del a 1' })).toBe('“del a 1” should have only a key after del.');
    expect(error({ memory: '7' })).toBe('The table in memory must hold a whole number of keys from 1 to 6.');
    expect(error({ ratio: '1' })).toBe('The size ratio T must be a whole number from 2 to 5.');
  });
});
