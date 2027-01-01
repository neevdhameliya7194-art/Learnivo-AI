import { describe, expect, it } from 'vitest';
import { invPtSize, parseInvPt, solveInvPt } from '../src/invpt';

const F = { virtualBits: '32', physicalBits: '30', pageKb: '4', processes: '100', pidBits: '8', controlBits: '4' };
const run = (o: Partial<typeof F> = {}) => {
  const p = parseInvPt({ ...F, ...o });
  if (!p.values) throw new Error(p.error);
  return solveInvPt(p.values);
};

describe('Inverted page table', () => {
  it('textbook: 32-bit virtual, 1 GB memory, 4 KB pages', () => {
    const r = run();
    expect([r.offsetBits, r.vpnBits, r.frameBits]).toEqual([12, 20, 18]);
    expect([r.pages, r.frames]).toEqual([1048576, 262144]);
    // 18 + 4 = 22 bits -> 3 bytes; 2^20 x 3 = 3 MB per process, 300 MB for 100.
    expect([r.convEntryBits, r.convEntryBytes, r.convPerProcess, r.convTotal]).toEqual([22, 3, 3 * 1048576, 300 * 1048576]);
    // 8 + 20 + 4 = 32 bits -> 4 bytes; 2^18 x 4 = 1 MB.
    expect([r.invEntryBits, r.invEntryBytes, r.invTotal]).toEqual([32, 4, 1048576]);
    expect(r.ratio).toBe(300);
    expect(r.answer).toBe('A page table per process takes 3 MB each, 300 MB for all 100 processes. One inverted page table takes 1 MB however many processes run: about 300 times smaller.');
    expect(r.steps).toEqual([
      'Offset: a 4 KB page has 2^12 bytes, so the offset takes 12 bits.',
      'Virtual page number: 32 − 12 = 20 bits, so each process can have 1048576 pages.',
      'Frame number: 30 − 12 = 18 bits, so memory has 262144 frames.',
      'Conventional entry: frame number 18 + control 4 = 22 bits, stored in 3 bytes.',
      'One table per process: 1048576 entries × 3 bytes = 3 MB; for 100 processes: 300 MB.',
      'Inverted entry: process id 8 + page number 20 + control 4 = 32 bits, stored in 4 bytes.',
      'One inverted table for everyone: 262144 entries × 4 bytes = 1 MB.',
      'Conventional ÷ inverted = 300.',
    ]);
  });

  it('a 64-bit address space makes a flat table per process impossible', () => {
    const r = run({ virtualBits: '64', physicalBits: '36', pageKb: '8', processes: '200', pidBits: '16', controlBits: '5' });
    expect([r.offsetBits, r.vpnBits, r.frameBits]).toEqual([13, 51, 23]);
    expect(r.convEntryBytes).toBe(4);
    expect(r.convPerProcess).toBe(2 ** 53);
    expect(invPtSize(r.convPerProcess)).toBe('8 PB');
    expect(r.invEntryBits).toBe(72);
    expect(invPtSize(r.invTotal)).toBe('72 MB');
    expect(r.steps[1]).toBe('Virtual page number: 64 − 13 = 51 bits, so each process can have 2^51 pages.');
    expect(r.steps[0]).toBe('Offset: an 8 KB page has 2^13 bytes, so the offset takes 13 bits.');
    expect(r.answer).toBe('A page table per process takes 8 PB each, 1.563 EB for all 200 processes. One inverted page table takes 72 MB however many processes run: about 2.386 × 10^10 times smaller.');
  });

  it('one small process: the inverted table can be the larger one, or the same', () => {
    const r = run({ virtualBits: '16', physicalBits: '24', pageKb: '1', processes: '1', pidBits: '1', controlBits: '2' });
    // 64 pages x 2 bytes = 128 bytes; 16384 frames x 2 bytes (1 + 6 + 2 = 9 bits) = 32 KB.
    expect([r.convPerProcess, r.invTotal]).toEqual([128, 32768]);
    expect(r.answer).toBe('A page table per process takes 128 bytes for the one process. One inverted page table takes 32 KB however many processes run: about 256 times larger here, because the virtual address space is small and there are few processes.');
    expect(r.steps.at(-1)).toBe('Inverted ÷ conventional = 256.');
    const same = run({ virtualBits: '20', physicalBits: '20', pageKb: '4', processes: '1', pidBits: '1', controlBits: '1' });
    expect(same.ratio).toBe(1);
    expect(same.answer).toContain('the same size here.');
  });

  it('agrees with counting entries directly on random machines', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 300; t++) {
      const pageKb = 2 ** pick(0, 6);
      const off = 10 + Math.log2(pageKb);
      const v = pick(off + 1, 40);
      const p = pick(off + 1, 40);
      const processes = pick(1, 500);
      const pidBits = pick(9, 16);
      const controlBits = pick(0, 8);
      const r = solveInvPt({ virtualBits: v, physicalBits: p, pageKb, processes, pidBits, controlBits });
      const pageBytes = pageKb * 1024;
      // BigInt arithmetic from first principles: address space ÷ page size.
      const pages = (1n << BigInt(v)) / BigInt(pageBytes);
      const frames = (1n << BigInt(p)) / BigInt(pageBytes);
      const frameBits = frames.toString(2).length - 1;
      const pageBits = pages.toString(2).length - 1;
      const convEntry = BigInt(Math.ceil((frameBits + controlBits) / 8));
      const invEntry = BigInt(Math.ceil((pidBits + pageBits + controlBits) / 8));
      expect(BigInt(r.convTotal)).toBe(pages * convEntry * BigInt(processes));
      expect(BigInt(r.invTotal)).toBe(frames * invEntry);
      // The inverted table does not depend on the number of processes; the conventional total is proportional to it.
      const twice = solveInvPt({ virtualBits: v, physicalBits: p, pageKb, processes: processes * 2, pidBits: 16, controlBits });
      expect(twice.convTotal).toBe(r.convTotal * 2);
      expect(solveInvPt({ ...r.input, processes: 1 }).invTotal).toBe(r.invTotal);
    }
  });

  it('sizes are written in binary units to 4 significant figures', () => {
    expect(invPtSize(0)).toBe('0 bytes');
    expect(invPtSize(1023)).toBe('1023 bytes');
    expect(invPtSize(1024)).toBe('1 KB');
    expect(invPtSize(1536)).toBe('1.5 KB');
    expect(invPtSize(3 * 1024 ** 3)).toBe('3 GB');
    expect(invPtSize(1234567)).toBe('1.177 MB');
  });

  it('clear mistakes', () => {
    const e = (o: Partial<typeof F>) => parseInvPt({ ...F, ...o }).error;
    expect(e({ virtualBits: '8' })).toBe('Virtual address bits must be a whole number from 12 to 64.');
    expect(e({ virtualBits: '32.5' })).toBe('Virtual address bits must be a whole number from 12 to 64.');
    expect(e({ physicalBits: '60' })).toBe('Physical address bits must be a whole number from 12 to 52.');
    expect(e({ pageKb: '3' })).toBe('Page size must be a power of two from 1 to 4096 KB, such as 4 or 8.');
    expect(e({ pageKb: '0' })).toBe('Page size must be a power of two from 1 to 4096 KB, such as 4 or 8.');
    expect(e({ virtualBits: '12' })).toBe('A 4 KB page needs 12 offset bits, so the virtual address must be longer than 12 bits.');
    expect(e({ physicalBits: '12' })).toBe('A 4 KB page needs 12 offset bits, so the physical address must be longer than 12 bits.');
    expect(e({ processes: '0' })).toBe('Number of processes must be a whole number from 1 to 100000.');
    expect(e({ pidBits: '0' })).toBe('Process-id bits must be a whole number from 1 to 32.');
    expect(e({ processes: '300' })).toBe('300 processes need at least 9 process-id bits to tell them apart.');
    expect(e({ controlBits: '17' })).toBe('Control bits (valid, dirty, protection…) must be a whole number from 0 to 16.');
    expect(e({ controlBits: '' })).toBe('Control bits (valid, dirty, protection…) must be a whole number from 0 to 16.');
    expect(e({ pageKb: '8', virtualBits: '13' })).toBe('An 8 KB page needs 13 offset bits, so the virtual address must be longer than 13 bits.');
    expect(e({})).toBeUndefined();
  });
});
