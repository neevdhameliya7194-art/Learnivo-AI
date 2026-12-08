/**
 * File-system numericals for a Unix-style inode: pointers per block, the largest file from the
 * direct and indirect pointers, and which blocks a file of a given size uses. Deterministic, no AI.
 */

export const INODE_LIMITS = { maxBlock: 1 << 20, maxPointer: 16, maxDirect: 64, maxEach: 4 } as const;

export interface InodeInput {
  /** Block size in bytes. */
  block: number;
  /** Size of one block address (pointer) in bytes. */
  pointer: number;
  direct: number;
  single: number;
  double: number;
  triple: number;
}

/** 4096 → "4 KB"; exact, in the largest binary unit that gives at most 4 decimals. */
export function showBytes(bytes: number): string {
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
  let u = 0;
  let v = bytes;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  const text = Number.isInteger(v) ? String(v) : String(Number(v.toFixed(v < 10 ? 3 : 2)));
  return `${text} ${units[u]}`;
}

export interface InodeLevel {
  name: string;
  /** Data blocks reachable through this kind of pointer. */
  blocks: number;
  working: string;
}
export interface InodeResult {
  perBlock: number;
  levels: InodeLevel[];
  totalBlocks: number;
  maxBytes: number;
  answer: string;
  steps: string[];
  notes: string[];
}

function check(x: InodeInput): string | null {
  const whole = (v: number) => Number.isInteger(v) && v >= 0;
  if (!Number.isInteger(x.block) || x.block < 64 || x.block > INODE_LIMITS.maxBlock) return `The block size must be a whole number of bytes from 64 to ${INODE_LIMITS.maxBlock}.`;
  if (!Number.isInteger(x.pointer) || x.pointer < 1 || x.pointer > INODE_LIMITS.maxPointer) return `The pointer size must be a whole number of bytes from 1 to ${INODE_LIMITS.maxPointer}.`;
  if (!whole(x.direct) || x.direct > INODE_LIMITS.maxDirect) return `The number of direct pointers must be from 0 to ${INODE_LIMITS.maxDirect}.`;
  for (const [name, v] of [['single', x.single], ['double', x.double], ['triple', x.triple]] as const) {
    if (!whole(v) || v > INODE_LIMITS.maxEach) return `The number of ${name} indirect pointers must be from 0 to ${INODE_LIMITS.maxEach}.`;
  }
  if (x.direct + x.single + x.double + x.triple === 0) return 'The inode needs at least one pointer.';
  if (Math.floor(x.block / x.pointer) < 2) return 'A block must hold at least 2 pointers.';
  return null;
}

/** The largest file an inode can address. */
export function inodeMaxFile(x: InodeInput): InodeResult | { error: string } {
  const problem = check(x);
  if (problem) return { error: problem };
  const p = Math.floor(x.block / x.pointer);
  const levels: InodeLevel[] = [];
  if (x.direct) levels.push({ name: 'Direct', blocks: x.direct, working: `${x.direct} pointer${x.direct === 1 ? '' : 's'}, one data block each = ${x.direct}` });
  const kinds: [string, number, number][] = [['Single indirect', x.single, 1], ['Double indirect', x.double, 2], ['Triple indirect', x.triple, 3]];
  for (const [name, count, power] of kinds) {
    if (!count) continue;
    const blocks = count * p ** power;
    levels.push({ name, blocks, working: `${count === 1 ? '' : `${count} × `}${p}${power === 1 ? '' : power === 2 ? '²' : '³'} = ${blocks}` });
  }
  const totalBlocks = levels.reduce((s, l) => s + l.blocks, 0);
  const maxBytes = totalBlocks * x.block;
  const steps = [
    `Pointers in one block = block size ÷ pointer size = ${x.block} ÷ ${x.pointer} = ${p}${x.block % x.pointer ? ' (rounded down)' : ''}.`,
    ...levels.map((l) => `${l.name}: ${l.working} data block${l.blocks === 1 ? '' : 's'}.`),
    `Total data blocks = ${levels.map((l) => l.blocks).join(' + ')} = ${totalBlocks}.`,
    `Largest file = ${totalBlocks} × ${x.block} bytes = ${maxBytes} bytes ≈ ${showBytes(maxBytes)}.`,
  ];
  const notes: string[] = [];
  const addressable = 2 ** (8 * x.pointer) * x.block;
  if (x.pointer <= 6 && addressable < maxBytes) notes.push(`A ${x.pointer}-byte pointer can name only 2^${8 * x.pointer} blocks (${showBytes(addressable)} of disk), so the real limit is lower than the inode allows.`);
  const biggest = levels[levels.length - 1]!;
  if (levels.length > 1 && biggest.blocks / totalBlocks > 0.99) notes.push(`Almost all of it comes from the ${biggest.name.toLowerCase()} pointer${biggest.name === 'Direct' ? 's' : ''}, so a quick estimate is ${biggest.working.split(' = ')[0]} × ${x.block} bytes.`);
  return { perBlock: p, levels, totalBlocks, maxBytes, answer: `Largest file ≈ ${showBytes(maxBytes)}`, steps, notes };
}

export interface FileBlocksResult {
  dataBlocks: number;
  /** Index (pointer) blocks needed besides the inode. */
  indexBlocks: number;
  /** The deepest kind of pointer used. */
  deepest: string;
  /** Disk reads to reach the last byte: the index blocks on the way plus the data block (inode already in memory). */
  accesses: number;
  answer: string;
  steps: string[];
}

/** Which pointers a file of `size` bytes uses, and how many index blocks that costs. */
export function fileBlocks(x: InodeInput, size: number): FileBlocksResult | { error: string } {
  const max = inodeMaxFile(x);
  if ('error' in max) return max;
  if (!Number.isInteger(size) || size < 1) return { error: 'The file size must be a whole number of bytes, at least 1.' };
  if (size > max.maxBytes) return { error: `This inode cannot hold a file of ${showBytes(size)}; its limit is ${showBytes(max.maxBytes)}.` };
  const p = max.perBlock;
  const dataBlocks = Math.ceil(size / x.block);
  const steps = [`Data blocks = file size ÷ block size, rounded up = ${size} ÷ ${x.block} → ${dataBlocks}.`];
  let left = dataBlocks;
  let indexBlocks = 0;
  let deepest = 'Direct';
  let accesses = 1;
  const useDirect = Math.min(left, x.direct);
  if (useDirect) steps.push(`Direct pointers hold ${useDirect} block${useDirect === 1 ? '' : 's'}.`);
  left -= useDirect;
  const kinds: [string, number, number][] = [['Single indirect', x.single, 1], ['Double indirect', x.double, 2], ['Triple indirect', x.triple, 3]];
  for (const [name, count, power] of kinds) {
    if (left <= 0) break;
    for (let c = 0; c < count && left > 0; c++) {
      const here = Math.min(left, p ** power);
      // Index blocks under one pointer of this depth: one per group at each level.
      let idx = 0;
      for (let level = 1; level <= power; level++) idx += Math.ceil(here / p ** level);
      indexBlocks += idx;
      left -= here;
      deepest = name;
      accesses = power + 1;
      steps.push(`${name} pointer: ${here} more block${here === 1 ? '' : 's'}, using ${idx} index block${idx === 1 ? '' : 's'}.`);
    }
  }
  steps.push(`Blocks on disk for this file = ${dataBlocks} data + ${indexBlocks} index = ${dataBlocks + indexBlocks} (not counting the inode).`);
  steps.push(`Reading its last byte takes ${accesses} disk read${accesses === 1 ? '' : 's'} once the inode is in memory${accesses > 1 ? `: ${accesses - 1} index block${accesses === 2 ? '' : 's'}, then the data block` : ''}.`);
  return { dataBlocks, indexBlocks, deepest, accesses, answer: `${dataBlocks} data block${dataBlocks === 1 ? '' : 's'} and ${indexBlocks} index block${indexBlocks === 1 ? '' : 's'}; deepest pointer used: ${deepest.toLowerCase()}`, steps };
}
