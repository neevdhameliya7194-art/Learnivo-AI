/**
 * Hard disk capacity and access time.
 *   capacity = surfaces × tracks per surface × sectors per track × bytes per sector
 *   rotation time = 60 000 / rpm ms; average rotational latency = half a rotation
 *   transfer rate = one track per rotation; transfer time = sectors read ÷ sectors per track × rotation time
 *   one random access = seek + latency + transfer + controller overhead
 *   a file of N blocks read randomly pays all of that N times; laid out contiguously it pays one seek and one
 *   latency, then reads every sector in turn (track-to-track switching ignored).
 * Also the bits needed to address a sector (cylinder, head and sector numbers).
 * Deterministic, no AI.
 */

export const DISKACC_LIMITS = { maxSurfaces: 64, maxTracks: 1_000_000, maxSectors: 10_000, maxRpm: 20_000, maxSeek: 100, maxBlocks: 100_000 } as const;

export interface DiskAccInput {
  surfaces: number;
  tracks: number;
  sectors: number;
  /** Bytes per sector. */
  bytes: number;
  rpm: number;
  /** Average seek time, ms. */
  seek: number;
  /** Controller overhead per access, ms. */
  overhead: number;
  /** Sectors in one block (one request). */
  blockSectors: number;
  /** Blocks in the file. */
  blocks: number;
}

export interface DiskAccResult {
  input: DiskAccInput;
  capacity: number;
  rotation: number;
  latency: number;
  /** Bytes per second. */
  rate: number;
  transfer: number;
  access: number;
  randomTotal: number;
  sequentialTotal: number;
  /** Address bits: cylinder, head (surface), sector. */
  bits: { cylinder: number; head: number; sector: number; total: number };
  answer: string;
}

export function fmtDiskAcc(v: number): string {
  if (v === 0) return '0';
  const s = Math.abs(v) >= 1e15 ? v.toPrecision(4) : String(Number(v.toPrecision(4)));
  return s.replace('-', '−');
}

/** A byte count in the largest binary unit that keeps it at least 1. */
export function fmtDiskBytes(b: number): string {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
  let i = 0;
  let v = b;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${fmtDiskAcc(v)} ${units[i]}`;
}

export function parseDiskAccess(f: { surfaces: string; tracks: string; sectors: string; bytes: string; rpm: string; seek: string; overhead: string; blockSectors: string; blocks: string }): { values?: DiskAccInput; error?: string } {
  const L = DISKACC_LIMITS;
  const whole = (t: string, lo: number, hi: number, what: string): number | string => {
    const v = t.trim().replace(/,/g, '');
    return /^\d+$/.test(v) && Number(v) >= lo && Number(v) <= hi ? Number(v) : `${what} is a whole number from ${lo} to ${hi}.`;
  };
  const real = (t: string, hi: number, what: string): number | string => {
    const v = t.trim();
    return /^\d+(\.\d+)?$/.test(v) && Number(v) <= hi ? Number(v) : `${what} is a number of milliseconds from 0 to ${hi}.`;
  };
  const surfaces = whole(f.surfaces, 1, L.maxSurfaces, 'Surfaces');
  if (typeof surfaces === 'string') return { error: surfaces };
  const tracks = whole(f.tracks, 1, L.maxTracks, 'Tracks per surface');
  if (typeof tracks === 'string') return { error: tracks };
  const sectors = whole(f.sectors, 1, L.maxSectors, 'Sectors per track');
  if (typeof sectors === 'string') return { error: sectors };
  const bytes = whole(f.bytes, 1, 1_048_576, 'Bytes per sector');
  if (typeof bytes === 'string') return { error: bytes };
  const rpm = whole(f.rpm, 60, L.maxRpm, 'The speed in rpm');
  if (typeof rpm === 'string') return { error: rpm };
  const seek = real(f.seek, L.maxSeek, 'The average seek time');
  if (typeof seek === 'string') return { error: seek };
  const overhead = real(f.overhead, L.maxSeek, 'The controller overhead');
  if (typeof overhead === 'string') return { error: overhead };
  const blockSectors = whole(f.blockSectors, 1, L.maxSectors, 'Sectors per block');
  if (typeof blockSectors === 'string') return { error: blockSectors };
  const blocks = whole(f.blocks, 1, L.maxBlocks, 'Blocks in the file');
  if (typeof blocks === 'string') return { error: blocks };
  if (blockSectors > sectors) return { error: `A block of ${blockSectors} sectors is longer than a track of ${sectors}; use at most ${sectors}.` };
  if (blocks * blockSectors > surfaces * tracks * sectors) return { error: 'The file is larger than the disk.' };
  return { values: { surfaces, tracks, sectors, bytes, rpm, seek, overhead, blockSectors, blocks } };
}

const bitsFor = (n: number) => (n <= 1 ? 0 : Math.ceil(Math.log2(n)));

export function solveDiskAccess(input: DiskAccInput): DiskAccResult {
  const { surfaces, tracks, sectors, bytes, rpm, seek, overhead, blockSectors, blocks } = input;
  const capacity = surfaces * tracks * sectors * bytes;
  const rotation = 60000 / rpm;
  const latency = rotation / 2;
  const rate = (sectors * bytes * rpm) / 60;
  const transfer = (blockSectors / sectors) * rotation;
  const access = seek + latency + transfer + overhead;
  const randomTotal = blocks * access;
  const sequentialTotal = seek + latency + overhead + blocks * transfer;
  const cylinder = bitsFor(tracks);
  const head = bitsFor(surfaces);
  const sector = bitsFor(sectors);
  const ms = (v: number) => `${fmtDiskAcc(v)} ms`;
  const parts = [seek, latency, transfer, overhead].filter((v, i) => v > 0 || i === 1 || i === 2).map(fmtDiskAcc);
  const answer =
    `The disk holds ${fmtDiskBytes(capacity)}. At ${rpm} rpm one rotation takes ${ms(rotation)}, so the average rotational latency is ${ms(latency)}; ` +
    `one ${blockSectors}-sector block takes ${ms(transfer)} to transfer, and a random access ${parts.join(' + ')} = ${ms(access)}. ` +
    (blocks === 1 ? `Reading 1 block takes ${ms(access)}.` : `${blocks} blocks read at random take ${ms(randomTotal)}, but stored one after another ${ms(sequentialTotal)}.`);
  return { input, capacity, rotation, latency, rate, transfer, access, randomTotal, sequentialTotal, bits: { cylinder, head, sector, total: cylinder + head + sector }, answer };
}
