import { describe, expect, it } from 'vitest';
import { extendibleHash, parseExtKeys, EXT_LIMITS } from '../src/exthash';

const shape = (s: { globalDepth: number; directory: { bits: string; bucket: string }[]; buckets: { name: string; depth: number; keys: number[] }[] }) => ({
  g: s.globalDepth,
  dir: s.directory.map((d) => `${d.bits}>${d.bucket}`).join(' '),
  buckets: s.buckets.map((b) => `${b.name}${b.depth}[${b.keys.join(',')}]`).join(' '),
});

describe('extendible hashing', () => {
  it('a worked example with bucket size 2', () => {
    const r = extendibleHash([16, 4, 6, 22, 24, 10, 31, 7, 9, 20, 26], 2).result!;
    // 16, 4 fill A. 6 forces doubling (g = 1): both even, stay; doubles again (g = 2): 16, 4 end in 00; 6 ends in 10.
    expect(shape(r.steps[1]!.state)).toEqual({ g: 0, dir: '->A', buckets: 'A0[16,4]' });
    expect(r.steps[2]!.doubled).toBe(2);
    expect(r.steps[2]!.splits).toBe(2);
    expect(shape(r.steps[2]!.state)).toEqual({ g: 2, dir: '00>A 01>B 10>C 11>B', buckets: 'A2[16,4] B1[] C2[6]' });
    expect(r.steps[2]!.events[0]).toBe('6 has no bits (the directory has one entry), which points to bucket A, but A is full (16, 4).');
    expect(r.steps[2]!.events[1]).toBe('Local depth of A = global depth = 0, so the directory doubles to 2 entries and the global depth becomes 1.');
    expect(r.steps[2]!.events[2]).toBe('A splits on bit 1 from the right: keys ending in 0 stay in A (16 = …0, 4 = …0) and keys ending in 1 move to the new bucket B (none). Both now have local depth 1.');
    // 24 = 11000 goes to the full A (16, 4): doubling to g = 3; 16 and 24 end in 000, 4 ends in 100.
    expect(shape(r.steps[4]!.state)).toEqual({ g: 3, dir: '000>A 001>B 010>C 011>B 100>D 101>B 110>C 111>B', buckets: 'A3[16,24] B1[] C2[6,22] D3[4]' });
    const f = shape(r.final);
    expect(f.g).toBe(3);
    // Every key sits in the bucket its last bits point to.
    for (const b of r.final.buckets) for (const k of b.keys) expect(r.final.directory[k & 7]!.bucket).toBe(b.name);
    expect(r.countLine).toContain('11 keys in ');
  });
  it('a split without doubling when the local depth is smaller', () => {
    const r = extendibleHash([0, 2, 4, 1, 3, 5], 2).result!;
    // 0, 2 fill A; 4 doubles twice (0, 4 end in 00; 2 ends in 10); 1, 3 go to B (depth 1); 5 splits B only.
    const last = r.steps[5]!;
    expect(last.doubled).toBe(0);
    expect(last.splits).toBe(1);
    expect(last.events[1]).toBe('Local depth of B (1) is less than the global depth (2), so only the bucket splits; the directory stays at 4 entries.');
    expect(last.events[2]).toBe('B splits on bit 2 from the right: keys ending in 01 stay in B (1 = …01) and keys ending in 11 move to the new bucket D (3 = …11). Both now have local depth 2.');
    expect(shape(r.final)).toEqual({ g: 2, dir: '00>A 01>B 10>C 11>D', buckets: 'A2[0,4] B2[1,5] C2[2] D2[3]' });
    expect(r.countLine).toBe('6 keys in 4 buckets, after 3 splits and 2 directory doublings. The directory has 2^2 = 4 entries.');
  });
  it('one key, repeated keys and keys that cannot be separated', () => {
    const one = extendibleHash([7], 1).result!;
    expect(one.countLine).toBe('1 key in 1 bucket, after 0 splits and 0 directory doublings. The directory has 2^0 = 1 entry.');
    expect(one.steps[0]!.events).toEqual(['7 has no bits (the directory has one entry), so it goes to bucket A, which has room.']);
    const rep = extendibleHash([5, 5, 9, 5], 2).result!;
    expect(rep.skipped).toEqual([5, 5]);
    expect(rep.steps).toHaveLength(2);
    const stuck = extendibleHash([0, 64, 128], 2);
    expect(stuck.error).toContain('too many keys share the same last 6 bits (000000)');
    expect(extendibleHash([1, 2], 0).error).toContain('from 1 to 4');
    expect(extendibleHash([1, 2], 5).error).toContain('from 1 to 4');
  });
  it('reading mistakes', () => {
    expect(parseExtKeys('  ').error).toContain('Type the keys');
    expect(parseExtKeys('1, x, 3').error).toBe('"x" is not a whole number from 0 to 9999.');
    expect(parseExtKeys('1, -2').error).toContain('"-2"');
    expect(parseExtKeys('10000').error).toContain('"10000"');
    expect(parseExtKeys(Array.from({ length: 25 }, (_, i) => i).join(',')).error).toContain('at most 24');
    expect(parseExtKeys('16 4;6,22').keys).toEqual([16, 4, 6, 22]);
  });
  it('random inserts keep every rule of the structure', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let done = 0;
    for (let t = 0; t < 600; t++) {
      const cap = 1 + Math.floor(rnd() * 4);
      const keys = Array.from({ length: 1 + Math.floor(rnd() * 20) }, () => Math.floor(rnd() * (rnd() < 0.5 ? 64 : 1000)));
      const out = extendibleHash(keys, cap);
      if (!out.result) {
        expect(out.error).toContain('deeper than 6 bits');
        continue;
      }
      done++;
      const distinct = [...new Set(keys)];
      for (const [i, s] of out.result.steps.entries()) {
        const st = s.state;
        expect(st.directory).toHaveLength(1 << st.globalDepth);
        expect(st.globalDepth).toBeLessThanOrEqual(EXT_LIMITS.maxDepth);
        // All keys so far are stored exactly once, each where its bits point.
        expect(st.buckets.flatMap((b) => b.keys).sort((a, b) => a - b)).toEqual(distinct.slice(0, i + 1).sort((a, b) => a - b));
        for (const b of st.buckets) {
          expect(b.keys.length).toBeLessThanOrEqual(cap);
          expect(b.depth).toBeLessThanOrEqual(st.globalDepth);
          // A bucket of local depth d is pointed to by exactly 2^(g − d) entries, which agree on their last d bits.
          const mine = st.directory.map((d, idx) => ({ d, idx })).filter((x) => x.d.bucket === b.name);
          expect(mine).toHaveLength(1 << (st.globalDepth - b.depth));
          const mask = (1 << b.depth) - 1;
          expect(new Set(mine.map((x) => x.idx & mask)).size).toBe(1);
          for (const k of b.keys) expect(k & mask).toBe(mine[0]!.idx & mask);
        }
        // The global depth is the largest local depth.
        expect(Math.max(...st.buckets.map((b) => b.depth))).toBe(st.globalDepth);
      }
    }
    expect(done).toBeGreaterThan(400);
  }, 30_000); // Brute-force check: slow on a busy laptop, so not the 5 s default.
});
