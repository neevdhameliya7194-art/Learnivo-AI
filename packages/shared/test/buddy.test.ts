import { describe, expect, it } from 'vitest';
import { parseBuddy, solveBuddy, type BuddyStep } from '../src/buddy';

const run = (...a: Parameters<typeof parseBuddy>) => {
  const p = parseBuddy(...a);
  if (!p.values) throw new Error(p.error);
  return solveBuddy(p.values);
};
const map = (s: BuddyStep) => s.blocks.map((b) => `${b.start}+${b.size}${b.owner ? `:${b.owner}` : ''}`).join(' ');

describe('Buddy system allocation', () => {
  it('the textbook 1 MB sequence: A 70, B 35, C 80, free A, D 60, free B, free D, free C', () => {
    const r = run('1024', '16', 'A 70, B 35, C 80, free A, D 60, free B, free D, free C');
    expect(r.steps.map(map)).toEqual([
      '0+1024',
      '0+128:A 128+128 256+256 512+512',
      '0+128:A 128+64:B 192+64 256+256 512+512',
      '0+128:A 128+64:B 192+64 256+128:C 384+128 512+512',
      '0+128 128+64:B 192+64 256+128:C 384+128 512+512',
      '0+128 128+64:B 192+64:D 256+128:C 384+128 512+512',
      '0+128 128+64 192+64:D 256+128:C 384+128 512+512',
      '0+256 256+128:C 384+128 512+512',
      '0+1024',
    ]);
    expect(r.steps[1]!.note).toBe('A asks for 70 KB, rounded up to 128 KB. Split 1024 → 512 → 256 KB into halves; A gets 0–128 KB (58 KB unused inside it).');
    expect(r.steps[8]!.note).toBe('C frees 256–384 KB. Merged with its free buddy into 256 → 512 → 1024 KB.');
    expect(r.answer).toBe('After 8 steps: nothing is in use and all 1024 KB has merged back into one free block.');
  });

  it('internal fragmentation, and a request that fails although enough memory is free in pieces', () => {
    const r = run('512', '32', 'P 40, Q 200, R 64, free P, S 130');
    expect(r.answer).toBe('After 5 steps: 2 blocks in use (320 KB for 264 KB asked, 56 KB internal fragmentation), 192 KB free, largest free block 128 KB; S could not be placed.');
    expect(r.steps[3]!.note).toContain('already a power of two');
    const pieces = run('256', '16', 'A 60, B 60, C 60, D 60, free A, free C, E 100');
    expect(pieces.steps[7]!.note).toBe('E asks for 100 KB, which needs a 128 KB block. The largest free block is 64 KB even though 128 KB is free in all, so the request waits (fails).');
    const full = run('256', '16', 'A 100, B 100, C 20, free C');
    expect(full.steps[3]!.note).toContain('No memory is free');
    expect(full.steps[4]!.note).toBe('C never got a block, so there is nothing to free.');
    // The smallest block sets a floor.
    expect(run('1024', '64', 'A 5').used).toBe(64);
  });

  it('keeps every invariant on random request sequences', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const total = [256, 512, 1024, 2048][t % 4]!;
      const min = [2, 8, 16, 32][Math.floor(rnd() * 4)]!;
      const held: string[] = [];
      const ops: string[] = [];
      let n = 0;
      while (ops.length < 16) {
        if (held.length && rnd() < 0.4) {
          const k = Math.floor(rnd() * held.length);
          ops.push(`free ${held.splice(k, 1)[0]}`);
        } else {
          const name = `P${n++}`;
          held.push(name);
          ops.push(`${name} ${1 + Math.floor(rnd() * total * 0.4)}`);
        }
      }
      const r = run(String(total), String(min), ops.join(', '));
      const input = r.input.ops;
      r.steps.forEach((s, i) => {
        // Blocks tile the memory exactly, are aligned powers of two, and never smaller than the minimum.
        let at = 0;
        for (const b of s.blocks) {
          expect(b.start).toBe(at);
          expect(b.size & (b.size - 1)).toBe(0);
          expect(b.start % b.size).toBe(0);
          expect(b.size).toBeGreaterThanOrEqual(min);
          at += b.size;
        }
        expect(at).toBe(total);
        // No two free buddies are left unmerged.
        const free = s.blocks.filter((b) => !b.owner);
        for (const b of free) expect(free.some((o) => o !== b && o.size === b.size && o.start === (b.start ^ b.size))).toBe(false);
        if (i === 0) return;
        const op = input[i - 1]!;
        if (op.kind === 'alloc') {
          let need = min;
          while (need < op.size) need *= 2;
          const fits = r.steps[i - 1]!.blocks.some((b) => !b.owner && b.size >= need);
          expect(s.failed).toBe(!fits);
          if (fits) expect(s.blocks.find((b) => b.owner === op.name)!.size).toBe(need);
        }
      });
      expect(r.internal).toBe(r.used - r.asked);
      expect(r.free + r.used).toBe(total);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseBuddy('', '16', 'A 1').error).toBe('Enter the memory size in KB as a number.');
    expect(parseBuddy('1000', '16', 'A 1').error).toBe('The memory size must be a power of 2 from 16 to 65536 KB, such as 512 or 1024.');
    expect(parseBuddy('1024', 'x', 'A 1').error).toBe('Enter the smallest block size in KB as a number.');
    expect(parseBuddy('1024', '24', 'A 1').error).toBe('The smallest block must be a power of 2, such as 1, 16 or 64 KB.');
    expect(parseBuddy('64', '128', 'A 1').error).toBe('The smallest block cannot be larger than the whole memory.');
    expect(parseBuddy('4096', '1', 'A 1').error).toBe('Keep the memory at most 1024 smallest blocks, so the picture stays readable.');
    expect(parseBuddy('1024', '16', ' , ').error).toBe('Enter at least one request, such as "A 70".');
    expect(parseBuddy('1024', '16', Array.from({ length: 21 }, (_, i) => `P${i} 1`).join(',')).error).toBe('Keep it to 20 requests and frees at most.');
    expect(parseBuddy('1024', '16', 'free A').error).toBe('"free A": A has not asked for memory yet.');
    expect(parseBuddy('1024', '16', 'A 10, free A, free A').error).toBe('"free A": A has already been freed.');
    expect(parseBuddy('1024', '16', 'A').error).toBe('"A" is not understood. Write a request as "A 70" (name and KB) or a release as "free A".');
    expect(parseBuddy('1024', '16', 'free').error).toBe('"free" is not understood. Write a request as "A 70" (name and KB) or a release as "free A".');
    expect(parseBuddy('1024', '16', 'free 12').error).toBe('"free 12": say which process to free, such as "free A".');
    expect(parseBuddy('1024', '16', 'A 2.5').error).toBe('"A 2.5": the size must be a whole number of KB, at least 1.');
    expect(parseBuddy('1024', '16', 'A 2000').error).toBe('"A 2000": 2000 KB is more than the whole memory of 1024 KB.');
    expect(parseBuddy('1024', '16', 'A 10, a 20').error).toBe('"a 20": A already holds a block. Free it first or use another name.');
    expect(parseBuddy('1024', '16', 'a=70kb; B: 35 KB\nfree a').values!.ops).toEqual([
      { kind: 'alloc', name: 'A', size: 70 },
      { kind: 'alloc', name: 'B', size: 35 },
      { kind: 'free', name: 'A' },
    ]);
  });
});
