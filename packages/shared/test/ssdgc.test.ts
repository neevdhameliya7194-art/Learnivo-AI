import { describe, expect, it } from 'vitest';
import { parseSsd, solveSsd } from '../src/ssdgc';

const run = (blocks: number, pages: number, writes: string) => {
  const p = parseSsd({ blocks: String(blocks), pages: String(pages), writes });
  if (!p.values) throw new Error(p.error);
  return solveSsd(p.values);
};
const error = (blocks: string, pages: string, writes: string) => parseSsd({ blocks, pages, writes }).error;

describe('SSD garbage collection', () => {
  it('worked by hand: 3 blocks of 2 pages, A B C A B C', () => {
    // A B | C A' fills blocks 1 and 2 with the first A stale. B makes block 1 all stale: no copy.
    const r = run(3, 2, 'A B C A B C');
    expect(r.steps.map((s) => s.kind)).toEqual(['write', 'write', 'write', 'write', 'collect', 'write', 'write']);
    expect(r.steps[4]!.note).toBe('No free page is left to write B, so collect. Block 1 has the most stale pages, 2. It has no live page to copy, so just erase it. Block 1 is the new spare.');
    expect([r.copied, r.amplification, r.erases]).toEqual([0, 1, [1, 0, 0]]);
    expect(r.steps.at(-1)!.cells.map((b) => b.map((p) => p.name + p.state[0]))).toEqual([['f', 'f'], ['Cs', 'Al'], ['Bl', 'Cl']]);
  });

  it('a live page in the way is copied first', () => {
    const r = run(3, 2, 'A B C A A');
    // Block 1 holds stale A and live B, block 2 holds live C and stale A: the tie goes to block 1.
    expect(r.steps[4]!.note).toBe('No free page is left to write A, so collect. Block 1 has the most stale pages, 1. Copy its live page B to block 3, then erase block 1. Block 1 is the new spare.');
    expect(r.answer).toBe('The computer writes 5 pages; the SSD copies 1 more and erases 1 block. Write amplification is 1.2.');
  });

  it('random workloads against a plain bookkeeping model', () => {
    let seed = 5;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    let collected = 0;
    for (let t = 0; t < 400; t++) {
      const [b, p] = [3 + rnd(4), 2 + rnd(5)];
      const names = Math.min(26, 1 + rnd((b - 1) * p - 1));
      const w = Array.from({ length: 1 + rnd(60) }, () => String.fromCharCode(65 + rnd(names)));
      const r = run(b, p, w.join(' '));
      let written = 0;
      let done = 0;
      for (const s of r.steps) {
        written += s.touched.length;
        if (s.kind === 'write') done++;
        else collected++;
        const live = s.cells.flat().filter((c) => c.state === 'live').map((c) => c.name).sort();
        // Exactly one live copy of everything written so far; the page about to be rewritten may be missing.
        const due = new Set(w.slice(0, done));
        if (s.kind === 'collect') due.delete(w[done]!);
        expect(live).toEqual([...due].sort());
        expect(s.cells[s.spare]!.every((c) => c.state === 'free')).toBe(true);
        // Every page programmed is still there or was wiped by an erase; pages of a block fill in order.
        s.cells.forEach((block) => expect(block.map((c) => (c.state === 'free' ? 1 : 0)).join('')).toMatch(/^0*1*$/));
      }
      expect(written).toBe(r.host + r.copied);
      expect(r.amplification).toBeCloseTo(written / w.length, 12);
      expect(r.rewrites).toBe(w.length - new Set(w).size);
    }
    expect(collected).toBeGreaterThan(300);
  });

  it('writing everything again in order copies nothing; a full SSD copies a lot', () => {
    const order = 'A B C D E F G H ';
    expect(run(4, 4, order.repeat(5)).copied).toBe(0);
    expect(run(4, 4, `${order}I J K ${'A E I '.repeat(6)}`).amplification).toBeGreaterThan(1.5);
    expect(run(4, 4, 'A B').lines[3]).toBe('Nothing is written twice here, so no page ever becomes stale.');
  });

  it('explains every mistake', () => {
    expect(error('2', '4', 'A')).toBe('The number of blocks must be a whole number from 3 to 6.');
    expect(error('4', '9', 'A')).toBe('Pages in a block must be a whole number from 2 to 6.');
    expect(error('4', '4', ' ')).toBe('Type the pages the computer writes, such as A B C A.');
    expect(error('4', '4', 'A '.repeat(61))).toBe('Keep it to 60 writes. You typed 61.');
    expect(error('4', '4', 'A B-C')).toBe('"B-C" is not a page name. Use one or two letters or digits, such as A or P1.');
    expect(error('3', '2', 'A B C D')).toBe('You write 4 different pages, but this SSD can hold 3: one block stays spare, and one more page must be free so that collecting always gains room.');
  });
});
