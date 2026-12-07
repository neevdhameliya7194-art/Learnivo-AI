import { describe, expect, it } from 'vitest';
import { booth, boothBits, cacheLayout, checkBooth, parseAddress, parseRefs, parseSize, showSize, simulateCache, splitAddress } from '../src/coa';

describe("Booth's multiplication", () => {
  it('7 × −3 in 4 bits, register by register', () => {
    const r = booth(7, -3, 4);
    expect(r).toMatchObject({ m: '0111', minusM: '1001', q: '1101', productBits: '1110 1011', product: -21, adds: 1, subtracts: 2 });
    expect(r.rows).toEqual([
      ['', 'Start: A = 0, Q = multiplier, Q₋₁ = 0', '0000', '1101', '0'],
      ['1', 'Q₀Q₋₁ = 10: A = A − M', '1001', '1101', '0'],
      ['1', 'Arithmetic shift right of A, Q, Q₋₁', '1100', '1110', '1'],
      ['2', 'Q₀Q₋₁ = 01: A = A + M', '0011', '1110', '1'],
      ['2', 'Arithmetic shift right of A, Q, Q₋₁', '0001', '1111', '0'],
      ['3', 'Q₀Q₋₁ = 10: A = A − M', '1010', '1111', '0'],
      ['3', 'Arithmetic shift right of A, Q, Q₋₁', '1101', '0111', '1'],
      ['4', 'Q₀Q₋₁ = 11: no add or subtract; arithmetic shift right', '1110', '1011', '1'],
    ]);
  });
  it('is right for every pair that fits, in 3 to 6 bits', () => {
    for (let n = 3; n <= 6; n++) {
      const lo = -(2 ** (n - 1));
      const hi = 2 ** (n - 1) - 1;
      for (let m = lo + 1; m <= hi; m++) for (let q = lo; q <= hi; q++) expect(booth(m, q, n).product).toBe(m * q + 0);
    }
  });
  it('wider registers', () => {
    expect(booth(-1234, 567, 12).product).toBe(-1234 * 567);
    expect(booth(32767, -32768, 16).product).toBe(32767 * -32768);
    expect(booth(-32767, -32767, 16).product).toBe(32767 * 32767);
    expect(booth(0, 5, 4).product).toBe(0);
  });
  it('chooses and checks the number of bits', () => {
    expect([boothBits(7, -3), boothBits(3, 2), boothBits(-8, 1), boothBits(1, -8), boothBits(100, 100)]).toEqual([4, 3, 5, 4, 8]);
    expect(checkBooth(7, -3, 4)).toBeNull();
    expect(checkBooth(9, 2, 4)).toBe("With 4 bits, two's complement holds -8 to 7. Use more bits for 9.");
    expect(checkBooth(-8, 3, 4)).toBe('The multiplicand -8 cannot be negated in 4 bits (+8 does not fit), so A − M would be wrong. Use 5 bits or more.');
    expect(checkBooth(1.5, 3, 4)).toMatch(/whole numbers/);
    expect(checkBooth(1, 3, 20)).toMatch(/from 2 to 16/);
  });
});

describe('cache mapping', () => {
  const MB16 = 16 * 2 ** 20;
  const KB64 = 64 * 2 ** 10;
  it('reads sizes', () => {
    expect(['64 KB', '4gb', '2^16', '16', '32 B', '1 M', '0.5 KB'].map(parseSize)).toEqual([65536, 2 ** 32, 65536, 16, 32, 2 ** 20, 512]);
    expect(['', 'big', '0', '5 XB', '1.5 B'].map(parseSize)).toEqual([null, null, null, null, null]);
    expect([showSize(65536), showSize(48), showSize(2 ** 32), showSize(3 * 2 ** 20)]).toEqual(['64 KB', '48 B', '4 GB', '3 MB']);
  });
  it('the textbook 16 MB memory, 64 KB cache, 4-byte blocks', () => {
    const direct = cacheLayout(MB16, KB64, 4, 1).layout!;
    expect(direct).toMatchObject({ kind: 'Direct mapped', addressBits: 24, offsetBits: 2, lines: 16384, sets: 16384, indexBits: 14, tagBits: 8, tagDirectoryBits: 131072 });
    expect(direct.steps[3]).toBe('Line (index) bits = log₂(lines) = log₂(16384) = 14.');
    expect(cacheLayout(MB16, KB64, 4, 2).layout).toMatchObject({ kind: '2-way set associative', sets: 8192, indexBits: 13, tagBits: 9 });
    expect(cacheLayout(MB16, KB64, 4, 0).layout).toMatchObject({ kind: 'Fully associative', sets: 1, indexBits: 0, tagBits: 22 });
    expect(cacheLayout(2 ** 32, 2 ** 15, 32, 4).layout).toMatchObject({ kind: '4-way set associative', addressBits: 32, offsetBits: 5, lines: 1024, sets: 256, indexBits: 8, tagBits: 19 });
  });
  it('explains impossible layouts', () => {
    expect(cacheLayout(MB16, 3 * 1024, 4, 1).error).toBe('Cache size must be a power of 2, but 3 KB is not.');
    expect(cacheLayout(1024, 2048, 4, 1).error).toBe('The cache cannot be larger than main memory.');
    expect(cacheLayout(1024, 16, 32, 1).error).toBe('A block cannot be larger than the cache.');
    expect(cacheLayout(1024, 64, 16, 3).error).toMatch(/must be a power of 2, but 3 is not/);
    expect(cacheLayout(1024, 64, 16, 8).error).toBe('The cache has only 4 lines, so a set cannot hold 8.');
  });
  it('splits an address into tag, index and offset', () => {
    const l = cacheLayout(MB16, KB64, 4, 1).layout!;
    // Stallings: address 16339C → tag 16, line 0CE7, word 0.
    const s = splitAddress(l, 0x16339c);
    expect(s).toMatchObject({ tag: 0x16, index: 0x0ce7, offset: 0 });
    expect(s.bits).toBe('00010110 | 00110011100111 | 00');
    const full = cacheLayout(MB16, KB64, 4, 0).layout!;
    expect(splitAddress(full, 0x16339c)).toMatchObject({ tag: 0x058ce7, index: 0, offset: 0, bits: '0001011000110011100111 | 00' });
    expect([parseAddress('0x16339C'), parseAddress('1Fh'), parseAddress('255'), parseAddress('zz')]).toEqual([0x16339c, 31, 255, null]);
  });
  it('direct-mapped run from Patterson and Hennessy', () => {
    const l = cacheLayout(32, 8, 1, 1).layout!;
    const r = simulateCache(l, [22, 26, 22, 26, 16, 3, 16, 18], 'block', 'LRU');
    expect(r.rows.map((x) => x[5])).toEqual(['Miss', 'Miss', 'Hit', 'Hit', 'Miss', 'Miss', 'Hit', 'Miss']);
    expect(r).toMatchObject({ hits: 3, misses: 5 });
    expect(r.rows[7]).toEqual(['8', '18', '18', '2', '2', 'Miss', 'Replaces block 26']);
    expect(r.contents[2]).toBe('Line 2: block 18');
    expect(r.contents[1]).toBe('Line 1: empty');
  });
  it('the same references in direct, 2-way and fully associative caches', () => {
    const refs = [0, 8, 0, 6, 8];
    expect(simulateCache(cacheLayout(64, 4, 1, 1).layout!, refs, 'block', 'LRU').misses).toBe(5);
    const two = simulateCache(cacheLayout(64, 4, 1, 2).layout!, refs, 'block', 'LRU');
    expect(two.misses).toBe(4);
    expect(two.rows[3]![6]).toBe('Replaces block 8 (least recently used)');
    expect(simulateCache(cacheLayout(64, 4, 1, 0).layout!, refs, 'block', 'LRU').misses).toBe(3);
    // FIFO replaces the oldest loaded block instead.
    expect(simulateCache(cacheLayout(64, 4, 1, 2).layout!, refs, 'block', 'FIFO').rows[3]![6]).toBe('Replaces block 0 (first in)');
  });
  it('byte addresses share a block', () => {
    const l = cacheLayout(256, 32, 8, 1).layout!;
    const r = simulateCache(l, [0, 4, 7, 8, 40, 0], 'address', 'LRU');
    expect(r.rows.map((x) => x[5])).toEqual(['Miss', 'Hit', 'Hit', 'Miss', 'Miss', 'Hit']);
    expect(r.rows[4]).toEqual(['5', '40', '5', '1', '1', 'Miss', 'Replaces block 1']);
  });
  it('reads reference lists', () => {
    expect(parseRefs('0, 8 0x10; 1Fh', 64).refs).toEqual([0, 8, 16, 31]);
    expect(parseRefs('0, 99', 64).error).toBe('99 is outside main memory (the largest allowed here is 63).');
    expect(parseRefs('0, x', 64).error).toMatch(/"x" is not a number/);
    expect(parseRefs('', 64).refs).toEqual([]);
  });
});
