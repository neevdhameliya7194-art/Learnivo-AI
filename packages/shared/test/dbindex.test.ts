import { describe, expect, it } from 'vitest';
import { parseIndexInput, solveIndex, type IndexInput } from '../src/dbindex';

const book: Omit<IndexInput, 'kind'> = { records: 30000, recordSize: 100, blockSize: 1024, keySize: 9, pointerSize: 6 };

describe('file organisation and indexing', () => {
  it('the textbook file with a primary index', () => {
    const r = solveIndex({ ...book, kind: 'primary' });
    expect([r.bfr, r.blocks, r.linear, r.binary]).toEqual([10, 3000, 1500, 12]);
    expect([r.fanout, r.entries, r.levels, r.singleAccesses, r.multiAccesses]).toEqual([68, 3000, [45, 1], 7, 3]);
    expect(r.fileLines.map((l) => l.text)).toEqual([
      'Blocking factor = ⌊block size/record size⌋ = ⌊1,024/100⌋ = 10 records per block',
      'Data blocks = ⌈records/blocking factor⌉ = ⌈30,000/10⌉ = 3,000',
      'Linear search, on average: b/2 = 3,000/2 = 1,500 block accesses',
      'Binary search on the ordered file: ⌈log₂ b⌉ = ⌈log₂ 3,000⌉ = 12 block accesses',
    ]);
    expect(r.indexLines.map((l) => l.text)).toEqual([
      'Index entry = key + block pointer = 9 + 6 = 15 bytes',
      'Entries per index block (fan-out) = ⌊1,024/15⌋ = 68',
      'A primary index is sparse: one entry per data block, so 3,000 entries',
      'First-level index blocks = ⌈3,000/68⌉ = 45',
      'Single-level index: binary search of the index, then one data block = ⌈log₂ 45⌉ + 1 = 6 + 1 = 7 block accesses',
      'Multilevel index: level 1 has 45 blocks, level 2 has 1 block, so there are 2 levels.',
      'Multilevel index: one block per level, then one data block = 2 + 1 = 3 block accesses',
    ]);
  });

  it('the same file with a dense secondary index', () => {
    const r = solveIndex({ ...book, kind: 'secondary' });
    expect([r.entries, r.levels, r.singleAccesses, r.multiAccesses]).toEqual([30000, [442, 7, 1], 10, 4]);
    expect(r.indexLines[2]!.text).toBe('A secondary index on a key field is dense: one entry per record, so 30,000 entries');
    expect(r.indexLines[5]!.text).toBe('Multilevel index: level 1 has 442 blocks, level 2 has 7 blocks, level 3 has 1 block, so there are 3 levels.');
  });

  it('small files', () => {
    const r = solveIndex({ records: 5, recordSize: 100, blockSize: 1024, keySize: 9, pointerSize: 6, kind: 'primary' });
    expect([r.blocks, r.binary, r.levels, r.singleAccesses, r.multiAccesses]).toEqual([1, 0, [1], 1, 2]);
    expect(r.fileLines[3]!.text).toBe('Binary search on the ordered file: ⌈log₂ b⌉ = ⌈log₂ 1⌉ = 0 block accesses');
    expect(r.indexLines[2]!.text).toBe('A primary index is sparse: one entry per data block, so 1 entry');
    expect(r.indexLines[5]!.text).toBe('The first level already fits in one block, so no further level is needed.');
    expect(solveIndex({ records: 1024, recordSize: 64, blockSize: 512, keySize: 4, pointerSize: 4, kind: 'primary' }).binary).toBe(7);
  });

  it('reading mistakes', () => {
    expect(parseIndexInput('30,000', '100', '1024', '9', '6').values).toEqual(book);
    expect(parseIndexInput('0', '100', '1024', '9', '6').error).toBe('Type the number of records as a whole number of at least 1, like 30000.');
    expect(parseIndexInput('30000', '2.5', '1024', '9', '6').error).toContain('record size in bytes');
    expect(parseIndexInput('30000', '100', '', '9', '6').error).toContain('block size in bytes');
    expect(parseIndexInput('30000', '100', '1024', 'k', '6').error).toContain('key size in bytes');
    expect(parseIndexInput('30000', '100', '1024', '9', '0').error).toContain('pointer size in bytes');
    expect(parseIndexInput('30000', '2000', '1024', '9', '6').error).toContain('does not fit in a block of 1024 bytes');
    expect(parseIndexInput('30000', '20', '24', '9', '6').error).toContain('at least 30 bytes');
  });

  it('random files: every level holds the one below, and the counts are the smallest that fit', () => {
    let seed = 8;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 400; t++) {
      const blockSize = int(64, 8192);
      const input: IndexInput = { records: int(1, 5_000_000), recordSize: int(1, blockSize), blockSize, keySize: int(1, 12), pointerSize: int(1, 12), kind: rnd() < 0.5 ? 'primary' : 'secondary' };
      const r = solveIndex(input);
      expect(r.bfr * input.recordSize).toBeLessThanOrEqual(blockSize);
      expect((r.bfr + 1) * input.recordSize).toBeGreaterThan(blockSize);
      expect(r.blocks * r.bfr).toBeGreaterThanOrEqual(input.records);
      expect((r.blocks - 1) * r.bfr).toBeLessThan(input.records);
      expect(2 ** r.binary).toBeGreaterThanOrEqual(r.blocks);
      if (r.blocks > 1) expect(2 ** (r.binary - 1)).toBeLessThan(r.blocks);
      expect(r.levels[r.levels.length - 1]).toBe(1);
      let below = r.entries;
      for (const b of r.levels) {
        expect(b * r.fanout).toBeGreaterThanOrEqual(below);
        expect((b - 1) * r.fanout).toBeLessThan(below);
        below = b;
      }
      expect(r.multiAccesses).toBeLessThanOrEqual(r.singleAccesses + 1);
    }
  });
});
