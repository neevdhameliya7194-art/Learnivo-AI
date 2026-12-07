import { describe, expect, it } from 'vitest';
import { allocate, effectiveAccessTime, pagingLayout, parsePageTable, parseSizes, translate } from '../src/memlab';

describe('memory allocation', () => {
  // Silberschatz: partitions 100, 500, 200, 300, 600 K and processes 212, 417, 112, 426 K.
  const holes = [100, 500, 200, 300, 600];
  const procs = [212, 417, 112, 426];
  it('first fit', () => {
    const r = allocate(holes, procs, 'first');
    expect(r.placements.map((p) => p.hole)).toEqual([2, 5, 2, null]);
    expect(r.free).toEqual([100, 176, 200, 300, 183]);
    expect(r.waiting).toEqual(['P4']);
    expect(r.summary).toEqual(['P4 (426) waits although 959 is free in total: the free memory is split into holes that are each too small. This is external fragmentation.']);
    expect(r.placements[2]).toMatchObject({ before: 288, after: 176, note: 'A hole of 176 is left.' });
  });
  it('best fit places everything', () => {
    const r = allocate(holes, procs, 'best');
    expect(r.placements.map((p) => p.hole)).toEqual([4, 2, 3, 5]);
    expect(r.free).toEqual([100, 83, 88, 88, 174]);
    expect(r.summary).toEqual(['Every process was placed.']);
  });
  it('worst fit', () => {
    const r = allocate(holes, procs, 'worst');
    expect(r.placements.map((p) => p.hole)).toEqual([5, 2, 5, null]);
    expect(r.free).toEqual([100, 83, 200, 300, 276]);
  });
  it('next fit continues from the last placement', () => {
    const r = allocate(holes, procs, 'next');
    expect(r.placements.map((p) => p.hole)).toEqual([2, 5, 5, null]);
    expect(allocate([50, 200, 50, 200], [150, 40, 150], 'next').placements.map((p) => p.hole)).toEqual([2, 2, 4]);
    expect(allocate([50, 200, 50, 200], [150, 40, 150], 'first').placements.map((p) => p.hole)).toEqual([2, 1, 4]);
  });
  it('fixed partitions hold one process each', () => {
    const r = allocate(holes, procs, 'first', true);
    expect(r.placements.map((p) => p.hole)).toEqual([2, 5, 3, null]);
    expect(r.internal).toBe(288 + 183 + 88);
    expect(r.summary[0]).toBe('Internal fragmentation (space wasted inside used partitions) = 559.');
    expect(r.summary[1]).toBe('P4 (426) waits: only 400 is free in total.');
    expect(allocate([100], [100], 'best', true).placements[0]!.note).toBe('It fits exactly.');
  });
  it('reads sizes', () => {
    expect(parseSizes('100, 500K 200kb;300', 'hole sizes', 12).sizes).toEqual([100, 500, 200, 300]);
    expect(parseSizes('', 'hole sizes', 12).error).toBe('Type the hole sizes, separated by spaces or commas.');
    expect(parseSizes('10 big', 'hole sizes', 12).error).toMatch(/"big" is not a size/);
    expect(parseSizes('1 2 3', 'process sizes', 2).error).toBe('Use at most 2 process sizes.');
    expect(parseSizes('0', 'hole sizes', 12).error).toMatch(/from 1 to/);
  });
});

describe('paging', () => {
  it('bit fields and table size', () => {
    const l = pagingLayout(32, 30, 4096).layout!;
    expect(l).toMatchObject({ offsetBits: 12, pageBits: 20, frameBits: 18, pages: 1048576, frames: 262144, tableBits: 1048576 * 18 });
    expect(l.steps[1]).toBe('Page number bits = logical address bits − offset bits = 32 − 12 = 20, so there are 2^20 = 1048576 pages.');
    expect(pagingLayout(16, 15, 1024).layout).toMatchObject({ pageBits: 6, frameBits: 5, pages: 64, frames: 32 });
    expect(pagingLayout(16, 15, 1000).error).toMatch(/power of 2/);
    expect(pagingLayout(10, 15, 1024).error).toMatch(/leaves no bits for the page number/);
    expect(pagingLayout(16, 8, 1024).error).toMatch(/leaves no bits for the frame number/);
    expect(pagingLayout(0, 8, 1024).error).toMatch(/Logical address bits must be/);
  });
  it('translates addresses', () => {
    const table = parsePageTable('5, 6, 1, 2, -, 9').table!;
    expect(table).toEqual([5, 6, 1, 2, null, 9]);
    // Silberschatz figure: page size 4, page 3 → frame 2: logical 13 → physical 9.
    expect(translate(13, 4, table)).toMatchObject({ page: 3, offset: 1, frame: 2, physical: 9, outcome: 'ok' });
    expect(translate(0, 4, table).physical).toBe(20);
    expect(translate(2500, 1024, table)).toMatchObject({ page: 2, offset: 452, frame: 1, physical: 1476 });
    expect(translate(2500, 1024, table).steps[2]).toBe('Physical address = frame × page size + offset = 1 × 1024 + 452 = 1476.');
    expect(translate(17, 4, table)).toMatchObject({ page: 4, outcome: 'page fault', physical: null });
    expect(translate(40, 4, table)).toMatchObject({ page: 10, outcome: 'invalid' });
    expect(parsePageTable('1 two').error).toMatch(/"two" is not a frame number/);
    expect(parsePageTable('').error).toMatch(/starting with page 0/);
  });
  it('effective access time with a TLB', () => {
    // Silberschatz: 80% hits, 20 ns TLB, 100 ns memory → 140 ns; 98% → 122 ns.
    expect(effectiveAccessTime(0.8, 20, 100).eat).toBeCloseTo(140, 9);
    expect(effectiveAccessTime(0.98, 20, 100).eat).toBeCloseTo(122, 9);
    expect(effectiveAccessTime(0.8, 20, 100).steps![2]).toBe('Effective access time = 0.8 × 120 + 0.2 × 220 = 140.');
    expect(effectiveAccessTime(1.2, 20, 100).error).toMatch(/hit ratio/);
    expect(effectiveAccessTime(0.5, -1, 100).error).toMatch(/TLB search time/);
    expect(effectiveAccessTime(0.5, 1, 0).error).toMatch(/memory access time/);
  });
});
