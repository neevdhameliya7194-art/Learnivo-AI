import { describe, expect, it } from 'vitest';
import { fmtDiskAcc, fmtDiskBytes, parseDiskAccess, solveDiskAccess } from '../src/diskaccess';

const base = { surfaces: '16', tracks: '1024', sectors: '256', bytes: '512', rpm: '7200', seek: '5', overhead: '0.5', blockSectors: '8', blocks: '100' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseDiskAccess({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveDiskAccess(p.values);
};

describe('Disk capacity and access time', () => {
  it('textbook: 16 surfaces × 1024 tracks × 256 sectors × 512 B at 7200 rpm', () => {
    const r = run();
    expect(r.capacity).toBe(2 ** 31);
    expect(r.rotation).toBeCloseTo(8.3333, 4);
    expect(r.latency).toBeCloseTo(4.1667, 4);
    expect(r.rate).toBe(15728640);
    expect(r.transfer).toBeCloseTo(0.26042, 5);
    expect(r.access).toBeCloseTo(9.9271, 4);
    expect(r.bits).toEqual({ cylinder: 10, head: 4, sector: 8, total: 22 });
    expect(r.answer).toBe('The disk holds 2 GiB. At 7200 rpm one rotation takes 8.333 ms, so the average rotational latency is 4.167 ms; one 8-sector block takes 0.2604 ms to transfer, and a random access 5 + 4.167 + 0.2604 + 0.5 = 9.927 ms. 100 blocks read at random take 992.7 ms, but stored one after another 35.71 ms.');
  });

  it('textbook: 6000 rpm, 10 ms seek, one sector; no overhead term is shown when it is 0', () => {
    const r = run({ surfaces: '8', tracks: '4096', sectors: '64', rpm: '6000', seek: '10', overhead: '0', blockSectors: '1', blocks: '1' });
    expect(r.answer).toBe('The disk holds 1 GiB. At 6000 rpm one rotation takes 10 ms, so the average rotational latency is 5 ms; one 1-sector block takes 0.1563 ms to transfer, and a random access 10 + 5 + 0.1563 = 15.16 ms. Reading 1 block takes 15.16 ms.');
  });

  it('a whole track per block: transfer equals one rotation', () => {
    const r = run({ surfaces: '2', tracks: '20000', sectors: '500', bytes: '4096', rpm: '15000', seek: '4', overhead: '0', blockSectors: '500', blocks: '20' });
    expect(r.transfer).toBe(4);
    expect(r.randomTotal).toBe(200);
    expect(r.sequentialTotal).toBe(86);
    expect(fmtDiskBytes(r.capacity)).toBe('76.29 GiB');
    expect(r.bits).toEqual({ cylinder: 15, head: 1, sector: 9, total: 25 });
  });

  it('random disks: relations between the times hold and capacity matches a sector count', () => {
    let seed = 17;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ri = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 300; t++) {
      const sectors = ri(1, 1000);
      const o = { surfaces: String(ri(1, 64)), tracks: String(ri(1, 50000)), sectors: String(sectors), bytes: String(2 ** ri(8, 13)), rpm: String(ri(60, 20000)), seek: String(ri(0, 20)), overhead: String(ri(0, 3)), blockSectors: String(ri(1, sectors)), blocks: String(ri(1, 50)) };
      const p = parseDiskAccess(o);
      if (!p.values) continue;
      const r = solveDiskAccess(p.values);
      const i = p.values;
      // Bytes passing under the head per ms, times the transfer time, is the block size.
      expect((r.rate / 1000) * r.transfer).toBeCloseTo(i.blockSectors * i.bytes, 6);
      expect(r.latency * 2).toBeCloseTo(r.rotation, 9);
      expect(r.sequentialTotal).toBeLessThanOrEqual(r.randomTotal + 1e-9);
      expect(r.randomTotal - r.sequentialTotal).toBeCloseTo((i.blocks - 1) * (i.seek + r.latency + i.overhead), 6);
      expect(2 ** r.bits.cylinder).toBeGreaterThanOrEqual(i.tracks);
      expect(2 ** r.bits.total).toBeGreaterThanOrEqual(i.surfaces * i.tracks * i.sectors);
      expect(r.capacity).toBe(i.surfaces * i.tracks * i.sectors * i.bytes);
    }
  });

  it('formats', () => {
    expect(fmtDiskAcc(0)).toBe('0');
    expect(fmtDiskAcc(1 / 3)).toBe('0.3333');
    expect(fmtDiskBytes(512)).toBe('512 B');
    expect(fmtDiskBytes(1536)).toBe('1.5 KiB');
  });

  it('every error message', () => {
    const e = (o: Partial<typeof base>) => parseDiskAccess({ ...base, ...o }).error;
    expect(e({ surfaces: '0' })).toBe('Surfaces is a whole number from 1 to 64.');
    expect(e({ tracks: '1.5' })).toBe('Tracks per surface is a whole number from 1 to 1000000.');
    expect(e({ sectors: '' })).toBe('Sectors per track is a whole number from 1 to 10000.');
    expect(e({ bytes: '0' })).toBe('Bytes per sector is a whole number from 1 to 1048576.');
    expect(e({ rpm: '30' })).toBe('The speed in rpm is a whole number from 60 to 20000.');
    expect(e({ seek: '-1' })).toBe('The average seek time is a number of milliseconds from 0 to 100.');
    expect(e({ overhead: 'x' })).toBe('The controller overhead is a number of milliseconds from 0 to 100.');
    expect(e({ blockSectors: '0' })).toBe('Sectors per block is a whole number from 1 to 10000.');
    expect(e({ blocks: '0' })).toBe('Blocks in the file is a whole number from 1 to 100000.');
    expect(e({ blockSectors: '300' })).toBe('A block of 300 sectors is longer than a track of 256; use at most 256.');
    expect(e({ surfaces: '1', tracks: '1', sectors: '8', blockSectors: '8', blocks: '2' })).toBe('The file is larger than the disk.');
  });
});
