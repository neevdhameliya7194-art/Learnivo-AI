import { describe, expect, it } from 'vitest';
import { parsePtLevels, ptBytes, ptBytesExp, solvePtLevels } from '../src/ptlevels';

const base = { vbits: '32', page: '4 KB', pte: '4', addr: '0x12345678', mem: '100', tlb: '10', hit: '90' };
const run = (over: Partial<typeof base> = {}) => {
  const p = parsePtLevels({ ...base, ...over });
  expect(p.error).toBeUndefined();
  return solvePtLevels(p.values!);
};
const err = (over: Partial<typeof base>) => parsePtLevels({ ...base, ...over }).error;

describe('multilevel page tables', () => {
  it('32-bit address, 4 KB pages, 4-byte entries: the classic 10 + 10 + 12 split', () => {
    const r = run();
    expect(r.offsetBits).toBe(12);
    expect(r.vpnBits).toBe(20);
    expect(r.entriesPerPage).toBe(1024);
    expect(r.levels).toBe(2);
    expect(r.fields.map((f) => [f.name, f.bits, f.value])).toEqual([
      ['Level 1', 10, '72'],
      ['Level 2', 10, '837'],
      ['Offset', 12, '1656'],
    ]);
    expect(r.fields.map((f) => f.hex)).toEqual(['0x48', '0x345', '0x678']);
    expect(ptBytesExp(r.singleExp)).toBe('4 MB');
    expect(r.minMemory).toBe(8192);
    // Hit: 10 + 100; miss: 10 + 3×100. 0.9×110 + 0.1×310 = 99 + 31 = 130.
    expect(r.eat).toBeCloseTo(130, 10);
    expect(r.noTlb).toBe(300);
    expect(r.answer).toBe('2 levels: 10 + 10 + 12 bits. A TLB miss costs 3 memory accesses, so EAT = 130 ns.');
    expect(r.lines).toEqual([
      'Offset = log₂(4 KB) = 12 bits; page number = 32 − 12 = 20 bits',
      'Entries per page = 4 KB ÷ 4 B = 1024 = 2^10, so each level indexes 10 bits',
      'Levels = ⌈20 ÷ 10⌉ = 2; the outer level gets 20 − 1×10 = 10 bits',
      'Address split (bits, most significant first): 10 + 10 + 12 = 32',
      'A single-level table would need 2^20 entries × 4 B = 4 MB',
      'Least table memory (one page in use): outer 4 KB + 1 × 4 KB = 8 KB',
      '0x12345678 → level 1 index 72 (0x48), level 2 index 837 (0x345), offset 1656 (0x678)',
      'TLB miss: 2 table reads + 1 data read = 3 memory accesses',
      'EAT = 0.9×(10 + 100) + 0.1×(10 + 3×100) = 130 ns (no TLB: 300 ns)',
    ]);
  });

  it('GATE-style: 46-bit address, 8 KB pages, 4-byte entries need 3 levels', () => {
    const r = run({ vbits: '46', page: '8K', pte: '4', addr: '0' });
    expect(r.bitsPerLevel).toBe(11);
    expect(r.levels).toBe(3);
    expect(r.fields.map((f) => f.bits)).toEqual([11, 11, 11, 13]);
    expect(ptBytesExp(r.singleExp)).toBe('32 GB');
  });

  it('48-bit x86-64 layout: 4 KB pages and 8-byte entries give four 9-bit levels', () => {
    const r = run({ vbits: '48', pte: '8', addr: 'ffff_ffff_ffff' });
    expect(r.fields.map((f) => f.bits)).toEqual([9, 9, 9, 9, 12]);
    expect(r.fields.map((f) => f.value)).toEqual(['511', '511', '511', '511', '4095']);
    expect(r.missAccesses).toBe(5);
  });

  it('a leftover outer level is smaller than the rest, and a small table needs one level', () => {
    const r = run({ vbits: '36', pte: '8' });
    // p = 24, b = 9: ⌈24/9⌉ = 3, outer = 24 − 18 = 6 bits, outer table = 2^6 × 8 = 512 B.
    expect(r.fields.map((f) => f.bits)).toEqual([6, 9, 9, 12]);
    expect(r.outerTable).toBe(512);
    expect(r.minMemory).toBe(512 + 2 * 4096);
    expect(r.lines[5]).toBe('Least table memory (one page in use): outer 512 B + 2 × 4 KB = 8704 B');
    const one = run({ vbits: '16', page: '1K', pte: '2', addr: 'abcd' });
    expect(one.levels).toBe(1);
    expect(one.lines[2]).toBe('Levels = ⌈6 ÷ 9⌉ = 1: the whole table fits in one page');
    expect(one.answer).toBe('1 level: 6 + 10 bits. A TLB miss costs 2 memory accesses, so EAT = 120 ns.');
  });

  it('the fields always rebuild the address, for random layouts (independent check)', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let t = 0; t < 300; t++) {
      const vbits = 12 + Math.floor(rnd() * 53);
      const d = 4 + Math.floor(rnd() * Math.min(27, vbits - 4));
      const e = Math.floor(rnd() * Math.min(7, d));
      let a = 0n;
      for (let i = 0; i < vbits; i++) a = (a << 1n) | (rnd() < 0.5 ? 1n : 0n);
      const r = run({ vbits: String(vbits), page: String(2 ** d), pte: String(2 ** e), addr: a.toString(16) });
      expect(r.fields.reduce((s, f) => s + f.bits, 0)).toBe(vbits);
      // Every inner table fits in one page and the outer one does too.
      expect(r.fields.slice(1, -1).every((f) => f.bits === d - e)).toBe(true);
      expect(r.outerBits).toBeGreaterThan(0);
      expect(r.outerBits).toBeLessThanOrEqual(d - e);
      // Fewer levels could not cover the page number.
      expect((r.levels - 1) * (d - e)).toBeLessThan(vbits - d);
      const back = r.fields.reduce((s, f) => (s << BigInt(f.bits)) | BigInt(f.value), 0n);
      expect(back).toBe(a);
      // EAT lies between a pure hit and the no-TLB cost plus the TLB search.
      expect(r.eat).toBeGreaterThanOrEqual(10 + 100 - 1e-9);
      expect(r.eat).toBeLessThanOrEqual(10 + r.noTlb + 1e-9);
    }
  });

  it('sizes and percentages', () => {
    expect(ptBytes(12288)).toBe('12 KB');
    expect(ptBytes(1000)).toBe('1000 B');
    expect(ptBytesExp(40)).toBe('1 TB');
    expect(ptBytesExp(3)).toBe('8 B');
    expect(run({ hit: '100%' }).eat).toBe(110);
    expect(run({ hit: '0', tlb: '0' }).eat).toBe(300);
    expect(run({ page: '4096' }).levels).toBe(2);
    expect(run({ page: '4kib' }).levels).toBe(2);
    expect(run({ addr: 'DEADBEEF' }).input.addr).toBe('deadbeef');
  });

  it('every error message', () => {
    expect(err({ vbits: '32.5' })).toBe('The virtual address width must be a whole number of bits, such as 32.');
    expect(err({ vbits: '7' })).toBe('The virtual address width must be from 8 to 64 bits.');
    expect(err({ vbits: '65' })).toBe('The virtual address width must be from 8 to 64 bits.');
    expect(err({ page: 'big' })).toBe('Page size: enter a size such as 4096, 4K or 4 KB.');
    expect(err({ page: '4 XB' })).toBe('Page size: use B, KB, MB or GB after the number.');
    expect(err({ page: '3000' })).toBe('Page size must be a power of two number of bytes, such as 4 KB.');
    expect(err({ page: '8' })).toBe('Page size must be from 16 B to 1 GB.');
    expect(err({ page: '2 GB' })).toBe('Page size must be from 16 B to 1 GB.');
    expect(err({ pte: '6' })).toBe('Entry size must be a power of two number of bytes, such as 4 KB.');
    expect(err({ pte: '128' })).toBe('Entry size must be from 1 B to 64 B.');
    expect(err({ page: '32', pte: '32' })).toBe('An entry must be smaller than a page, or a page cannot hold a table.');
    expect(err({ vbits: '12', addr: '0' })).toBe('A 4 KB page needs 12 offset bits, so the address must be wider than 12 bits.');
    expect(err({ addr: '0xZZ' })).toBe('Enter the virtual address in hex, such as 0x12345678.');
    expect(err({ addr: '' })).toBe('Enter the virtual address in hex, such as 0x12345678.');
    expect(err({ addr: '1_0000_0000' })).toBe('The address 0x100000000 does not fit in 32 bits.');
    expect(err({ mem: '' })).toBe('Enter the memory access time.');
    expect(err({ mem: 'x' })).toBe('The memory access time must be a number.');
    expect(err({ mem: '0' })).toBe('The memory access time must be from 0.001 to 1000000 ns.');
    expect(err({ tlb: '−1' })).toBe('The TLB search time must be from 0 to 1000000 ns.');
    expect(err({ hit: '101' })).toBe('The TLB hit ratio must be from 0 to 100%.');
  });
});
