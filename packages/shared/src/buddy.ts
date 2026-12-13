/**
 * Buddy system memory allocation. Memory of 2^k KB starts as one free block. A request is
 * rounded up to the next power of two (at least the smallest block); the smallest free block
 * that fits (lowest address on a tie) is split in halves until it is the right size, keeping
 * the lower half each time. Freeing a block merges it with its buddy (address XOR size) for as
 * long as the buddy is free and whole. Deterministic, no AI.
 */

export type BuddyOp = { kind: 'alloc'; name: string; size: number } | { kind: 'free'; name: string };

export interface BuddyInput {
  /** Total memory, KB (a power of two). */
  total: number;
  /** Smallest block, KB (a power of two). */
  min: number;
  ops: BuddyOp[];
}

export interface BuddyBlock {
  start: number;
  size: number;
  /** Who holds it, or null when free. */
  owner: string | null;
  /** What the owner asked for, KB. */
  asked: number;
}

export interface BuddyStep {
  /** 0 is the starting state. */
  step: number;
  label: string;
  note: string;
  blocks: BuddyBlock[];
  /** True when a request could not be met. */
  failed: boolean;
}

export interface BuddyResult {
  input: BuddyInput;
  steps: BuddyStep[];
  used: number;
  asked: number;
  internal: number;
  free: number;
  largestFree: number;
  failed: string[];
  answer: string;
}

const isPow2 = (n: number) => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;

export function parseBuddy(total: string, min: string, ops: string): { values?: BuddyInput; error?: string } {
  const t = Number(total.trim());
  if (!total.trim() || !Number.isFinite(t)) return { error: 'Enter the memory size in KB as a number.' };
  if (!isPow2(t) || t < 16 || t > 65536) return { error: 'The memory size must be a power of 2 from 16 to 65536 KB, such as 512 or 1024.' };
  const m = Number(min.trim());
  if (!min.trim() || !Number.isFinite(m)) return { error: 'Enter the smallest block size in KB as a number.' };
  if (!isPow2(m)) return { error: 'The smallest block must be a power of 2, such as 1, 16 or 64 KB.' };
  if (m > t) return { error: 'The smallest block cannot be larger than the whole memory.' };
  if (t / m > 1024) return { error: 'Keep the memory at most 1024 smallest blocks, so the picture stays readable.' };
  const parts = ops
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Enter at least one request, such as "A 70".' };
  if (parts.length > 20) return { error: 'Keep it to 20 requests and frees at most.' };
  const list: BuddyOp[] = [];
  const holding = new Set<string>();
  const seen = new Set<string>();
  for (const p of parts) {
    const fr = /^(?:free|release)\s+([A-Za-z][A-Za-z0-9]{0,5})$/i.exec(p);
    if (fr) {
      const name = fr[1]!.toUpperCase();
      if (!seen.has(name)) return { error: `"${p}": ${name} has not asked for memory yet.` };
      if (!holding.has(name)) return { error: `"${p}": ${name} has already been freed.` };
      holding.delete(name);
      list.push({ kind: 'free', name });
      continue;
    }
    const al = /^([A-Za-z][A-Za-z0-9]{0,5})\s*[=:\s]\s*(\S+)\s*(?:kb|k)?$/i.exec(p);
    if (!al) return { error: `"${p}" is not understood. Write a request as "A 70" (name and KB) or a release as "free A".` };
    const name = al[1]!.toUpperCase();
    if (name === 'FREE' || name === 'RELEASE') return { error: `"${p}": say which process to free, such as "free A".` };
    const size = Number(al[2]!.replace(/k(b)?$/i, ''));
    if (!Number.isFinite(size) || !Number.isInteger(size) || size < 1) return { error: `"${p}": the size must be a whole number of KB, at least 1.` };
    if (size > t) return { error: `"${p}": ${size} KB is more than the whole memory of ${t} KB.` };
    if (holding.has(name)) return { error: `"${p}": ${name} already holds a block. Free it first or use another name.` };
    holding.add(name);
    seen.add(name);
    list.push({ kind: 'alloc', name, size });
  }
  return { values: { total: t, min: m, ops: list } };
}

const fmtBlocks = (blocks: BuddyBlock[]) => blocks.map((b) => ({ ...b }));

export function solveBuddy(input: BuddyInput): BuddyResult {
  const { total, min, ops } = input;
  let blocks: BuddyBlock[] = [{ start: 0, size: total, owner: null, asked: 0 }];
  const steps: BuddyStep[] = [{ step: 0, label: 'Start', note: `All ${total} KB is one free block.`, blocks: fmtBlocks(blocks), failed: false }];
  const failed: string[] = [];
  ops.forEach((op, i) => {
    let note: string;
    let bad = false;
    if (op.kind === 'alloc') {
      let need = min;
      while (need < op.size) need *= 2;
      // Smallest free block that fits, lowest address first.
      let best: BuddyBlock | undefined;
      for (const b of blocks) if (b.owner === null && b.size >= need && (!best || b.size < best.size || (b.size === best.size && b.start < best.start))) best = b;
      if (!best) {
        bad = true;
        failed.push(op.name);
        const largest = Math.max(0, ...blocks.filter((b) => b.owner === null).map((b) => b.size));
        const freeKb = blocks.filter((b) => b.owner === null).reduce((s, b) => s + b.size, 0);
        note = `${op.name} asks for ${op.size} KB, which needs a ${need} KB block. ${largest ? `The largest free block is ${largest} KB${freeKb >= need ? ` even though ${freeKb} KB is free in all` : ''}` : 'No memory is free'}, so the request waits (fails).`;
      } else {
        const splits: number[] = [];
        let cur = best;
        while (cur.size > need) {
          const half = cur.size / 2;
          splits.push(cur.size);
          const left: BuddyBlock = { start: cur.start, size: half, owner: null, asked: 0 };
          const right: BuddyBlock = { start: cur.start + half, size: half, owner: null, asked: 0 };
          const whole = cur;
          blocks = blocks.flatMap((b) => (b === whole ? [left, right] : [b]));
          cur = left;
        }
        cur.owner = op.name;
        cur.asked = op.size;
        note =
          `${op.name} asks for ${op.size} KB, ${need === op.size ? 'already a power of two' : `rounded up to ${need} KB`}. ` +
          (splits.length ? `Split ${splits.map((s) => `${s}`).join(' → ')} KB into halves; ` : 'A free block of exactly that size exists; ') +
          `${op.name} gets ${cur.start}–${cur.start + cur.size} KB (${cur.size - op.size} KB unused inside it).`;
      }
    } else {
      const held = blocks.find((b) => b.owner === op.name);
      if (!held) {
        note = `${op.name} never got a block, so there is nothing to free.`;
      } else {
        held.owner = null;
        held.asked = 0;
        let cur = held;
        const merged: number[] = [];
        for (;;) {
          if (cur.size >= total) break;
          const half = cur;
          const buddyStart = half.start ^ half.size;
          const buddy = blocks.find((b) => b.start === buddyStart && b.size === half.size && b.owner === null);
          if (!buddy) break;
          const joined: BuddyBlock = { start: Math.min(half.start, buddy.start), size: half.size * 2, owner: null, asked: 0 };
          blocks = blocks.filter((b) => b !== buddy).map((b) => (b === half ? joined : b));
          merged.push(joined.size);
          cur = joined;
        }
        note = `${op.name} frees ${held.start}–${held.start + held.size} KB. ` + (merged.length ? `Merged with its free buddy into ${merged.join(' → ')} KB.` : 'Its buddy is in use or split, so it cannot merge.');
      }
    }
    blocks.sort((a, b) => a.start - b.start);
    steps.push({ step: i + 1, label: op.kind === 'alloc' ? `${op.name} ${op.size}` : `free ${op.name}`, note, blocks: fmtBlocks(blocks), failed: bad });
  });
  const inUse = blocks.filter((b) => b.owner !== null);
  const used = inUse.reduce((s, b) => s + b.size, 0);
  const asked = inUse.reduce((s, b) => s + b.asked, 0);
  const free = total - used;
  const largestFree = Math.max(0, ...blocks.filter((b) => b.owner === null).map((b) => b.size));
  const answer = !inUse.length && largestFree === total
    ? `After ${ops.length} step${ops.length === 1 ? '' : 's'}: nothing is in use and all ${total} KB has merged back into one free block.`
    : `After ${ops.length} step${ops.length === 1 ? '' : 's'}: ${inUse.length} block${inUse.length === 1 ? '' : 's'} in use (${used} KB for ${asked} KB asked, ${used - asked} KB internal fragmentation), ` +
    `${free} KB free, largest free block ${largestFree} KB` +
    (failed.length ? `; ${failed.join(', ')} could not be placed.` : '.');
  return { input, steps, used, asked, internal: used - asked, free, largestFree, failed, answer };
}
