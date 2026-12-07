/**
 * Operating systems, memory management: placing processes in holes (first, best, worst and
 * next fit), paging address translation, and effective access time with a TLB.
 * Deterministic, no AI.
 */

export const MEM_LIMITS = { holes: 12, processes: 12, maxSize: 1e9, tableEntries: 64 } as const;

export type FitAlgorithm = 'first' | 'best' | 'worst' | 'next';
export const FIT_INFO: Record<FitAlgorithm, { name: string; rule: string }> = {
  first: { name: 'First fit', rule: 'Takes the first hole, from the start of memory, that is big enough.' },
  best: { name: 'Best fit', rule: 'Takes the smallest hole that is big enough, so the least is left over.' },
  worst: { name: 'Worst fit', rule: 'Takes the largest hole, so the piece left over is as big as possible.' },
  next: { name: 'Next fit', rule: 'Like first fit, but the search starts from where the last placement was made and wraps round.' },
};

/** Whole numbers separated by spaces or commas; a trailing K, KB or MB on each is ignored. */
export function parseSizes(text: string, what: string, max: number): { sizes?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: `Type the ${what}, separated by spaces or commas.` };
  if (parts.length > max) return { error: `Use at most ${max} ${what}.` };
  const sizes: number[] = [];
  for (const p of parts) {
    const m = /^(\d+)(k|kb|mb|m)?$/i.exec(p);
    if (!m) return { error: `"${p}" is not a size. Use whole numbers such as 212 or 212K.` };
    const v = Number(m[1]);
    if (v < 1 || v > MEM_LIMITS.maxSize) return { error: `Each size must be from 1 to ${MEM_LIMITS.maxSize}.` };
    sizes.push(v);
  }
  return { sizes };
}

export interface Placement {
  process: string;
  size: number;
  /** 1-based hole number, or null when the process has to wait. */
  hole: number | null;
  /** Free space in that hole before and after. */
  before: number | null;
  after: number | null;
  note: string;
}

export interface FitResult {
  placements: Placement[];
  /** Free space left in each hole at the end (0 for a fixed partition that is in use). */
  free: number[];
  totalFree: number;
  waiting: string[];
  /** Space wasted inside used partitions (fixed partitions only). */
  internal: number;
  summary: string[];
}

/**
 * `fixed` = each hole is a fixed partition that holds at most one process (what is left inside it is
 * internal fragmentation). Otherwise the hole shrinks and the rest can be used by a later process.
 */
export function allocate(holes: readonly number[], processes: readonly number[], algorithm: FitAlgorithm, fixed = false): FitResult {
  const free = [...holes];
  const used = holes.map(() => false);
  const placements: Placement[] = [];
  let pointer = 0;
  let internal = 0;
  processes.forEach((size, i) => {
    const process = `P${i + 1}`;
    const fits = (h: number) => !used[h] && free[h]! >= size;
    let choice = -1;
    if (algorithm === 'first') choice = free.findIndex((_, h) => fits(h));
    else if (algorithm === 'next') {
      for (let k = 0; k < free.length; k++) {
        const h = (pointer + k) % free.length;
        if (fits(h)) {
          choice = h;
          break;
        }
      }
    } else {
      free.forEach((space, h) => {
        if (!fits(h)) return;
        if (choice === -1 || (algorithm === 'best' ? space < free[choice]! : space > free[choice]!)) choice = h;
      });
    }
    if (choice === -1) {
      placements.push({ process, size, hole: null, before: null, after: null, note: 'No hole is big enough: it has to wait.' });
      return;
    }
    const before = free[choice]!;
    const after = before - size;
    if (fixed) {
      used[choice] = true;
      internal += after;
      free[choice] = 0;
    } else free[choice] = after;
    pointer = choice;
    placements.push({ process, size, hole: choice + 1, before, after, note: fixed ? (after ? `${after} is wasted inside the partition.` : 'It fits exactly.') : after ? `A hole of ${after} is left.` : 'The hole is used up.' });
  });
  const waiting = placements.filter((p) => p.hole === null);
  const totalFree = free.reduce((a, b) => a + b, 0);
  const summary: string[] = [];
  if (fixed) summary.push(`Internal fragmentation (space wasted inside used partitions) = ${internal}.`);
  if (!waiting.length) summary.push('Every process was placed.');
  for (const w of waiting) {
    summary.push(
      totalFree >= w.size
        ? `${w.process} (${w.size}) waits although ${totalFree} is free in total: the free memory is split into holes that are each too small. This is external fragmentation.`
        : `${w.process} (${w.size}) waits: only ${totalFree} is free in total.`,
    );
  }
  return { placements, free, totalFree, waiting: waiting.map((w) => w.process), internal, summary };
}

// ---------- Paging ----------

const isPow2 = (v: number) => Number.isInteger(v) && v > 0 && Number.isInteger(Math.log2(v));

export interface PagingLayout {
  offsetBits: number;
  pageBits: number;
  frameBits: number;
  pages: number;
  frames: number;
  /** Bits in one page-table entry when it holds only the frame number. */
  entryBits: number;
  tableBits: number;
  steps: string[];
}

export function pagingLayout(logicalBits: number, physicalBits: number, pageSize: number): { layout?: PagingLayout; error?: string } {
  for (const [name, v] of [['Logical address bits', logicalBits], ['Physical address bits', physicalBits]] as const) if (!Number.isInteger(v) || v < 1 || v > 64) return { error: `${name} must be a whole number from 1 to 64.` };
  if (!isPow2(pageSize)) return { error: 'The page size must be a power of 2 (in bytes), such as 1024 or 4096.' };
  const offsetBits = Math.log2(pageSize);
  if (offsetBits >= logicalBits) return { error: `A page of ${pageSize} bytes needs ${offsetBits} offset bits, which leaves no bits for the page number in a ${logicalBits}-bit logical address.` };
  if (offsetBits >= physicalBits) return { error: `A page of ${pageSize} bytes needs ${offsetBits} offset bits, which leaves no bits for the frame number in a ${physicalBits}-bit physical address.` };
  const pageBits = logicalBits - offsetBits;
  const frameBits = physicalBits - offsetBits;
  const pages = 2 ** pageBits;
  const frames = 2 ** frameBits;
  return {
    layout: {
      offsetBits,
      pageBits,
      frameBits,
      pages,
      frames,
      entryBits: frameBits,
      tableBits: pages * frameBits,
      steps: [
        `Offset bits = log₂(page size) = log₂(${pageSize}) = ${offsetBits}.`,
        `Page number bits = logical address bits − offset bits = ${logicalBits} − ${offsetBits} = ${pageBits}, so there are 2^${pageBits} = ${pages} pages.`,
        `Frame number bits = physical address bits − offset bits = ${physicalBits} − ${offsetBits} = ${frameBits}, so there are 2^${frameBits} = ${frames} frames.`,
        `Each page-table entry needs at least ${frameBits} bits for the frame number, so the table needs ${pages} × ${frameBits} = ${pages * frameBits} bits (before valid, protection and dirty bits).`,
      ],
    },
  };
}

/** Frame numbers in page order; "-", "x" or "i" marks a page that is not in memory. */
export function parsePageTable(text: string): { table?: (number | null)[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the frame number of each page, starting with page 0. Use - for a page that is not in memory.' };
  if (parts.length > MEM_LIMITS.tableEntries) return { error: `Use at most ${MEM_LIMITS.tableEntries} pages.` };
  const table: (number | null)[] = [];
  for (const p of parts) {
    if (/^(-|x|i|invalid)$/i.test(p)) table.push(null);
    else if (/^\d+$/.test(p)) table.push(Number(p));
    else return { error: `"${p}" is not a frame number. Use whole numbers, or - for a page that is not in memory.` };
  }
  return { table };
}

export interface Translation {
  page: number;
  offset: number;
  frame: number | null;
  physical: number | null;
  outcome: 'ok' | 'page fault' | 'invalid';
  steps: string[];
}

export function translate(address: number, pageSize: number, table: readonly (number | null)[]): Translation {
  const page = Math.floor(address / pageSize);
  const offset = address % pageSize;
  const steps = [`Page number = ${address} ÷ ${pageSize} = ${page} (whole part); offset = ${address} mod ${pageSize} = ${offset}.`];
  if (page >= table.length) {
    steps.push(`The page table has pages 0 to ${table.length - 1}, so page ${page} is outside the process: the address is invalid (a trap to the operating system).`);
    return { page, offset, frame: null, physical: null, outcome: 'invalid', steps };
  }
  const frame = table[page]!;
  if (frame === null) {
    steps.push(`Page ${page} is not in memory: a page fault. The operating system must bring the page in before the access can finish.`);
    return { page, offset, frame: null, physical: null, outcome: 'page fault', steps };
  }
  const physical = frame * pageSize + offset;
  steps.push(`The page table maps page ${page} to frame ${frame}.`);
  steps.push(`Physical address = frame × page size + offset = ${frame} × ${pageSize} + ${offset} = ${physical}.`);
  return { page, offset, frame, physical, outcome: 'ok', steps };
}

/** Effective access time with a TLB (single-level page table). Times in the same unit; hit ratio 0..1. */
export function effectiveAccessTime(hitRatio: number, tlbTime: number, memoryTime: number): { eat?: number; hit?: number; miss?: number; steps?: string[]; error?: string } {
  if (!Number.isFinite(hitRatio) || hitRatio < 0 || hitRatio > 1) return { error: 'The TLB hit ratio must be from 0 to 100%.' };
  if (!Number.isFinite(tlbTime) || tlbTime < 0) return { error: 'The TLB search time must be 0 or more.' };
  if (!Number.isFinite(memoryTime) || memoryTime <= 0) return { error: 'The memory access time must be more than 0.' };
  const hit = tlbTime + memoryTime;
  const miss = tlbTime + 2 * memoryTime;
  const eat = hitRatio * hit + (1 - hitRatio) * miss;
  const n = (v: number) => String(Math.round(v * 1000) / 1000);
  return {
    eat,
    hit,
    miss,
    steps: [
      `TLB hit: search the TLB, then one memory access = ${n(tlbTime)} + ${n(memoryTime)} = ${n(hit)}.`,
      `TLB miss: search the TLB, read the page table in memory, then the access itself = ${n(tlbTime)} + 2 × ${n(memoryTime)} = ${n(miss)}.`,
      `Effective access time = ${n(hitRatio)} × ${n(hit)} + ${n(1 - hitRatio)} × ${n(miss)} = ${n(eat)}.`,
    ],
  };
}
