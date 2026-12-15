import { describe, expect, it } from 'vitest';
import { SEGMEM_EXAMPLES, parseSegmentation, solveSegmentation } from '../src/segmem';

const run = (table: string, memory: string, addresses: string) => {
  const p = parseSegmentation(table, memory, addresses);
  if (!p.values) throw new Error(p.error);
  return solveSegmentation(p.values);
};

describe('Memory segmentation', () => {
  it('textbook segment table', () => {
    const e = SEGMEM_EXAMPLES[0];
    const r = run(e.table, e.memory, e.addresses);
    expect(r.rows.map((x) => x.physical)).toEqual([4353, 4052, null, 6699, null]);
    expect(r.answer).toBe('3 of 5 addresses map to memory: (2, 53) → 4353, (3, 852) → 4052, (0, 1222) → trap, (1, 399) → 6699, (4, 1000) → trap.');
    expect(r.holes).toEqual([
      { start: 0, size: 1400 },
      { start: 2400, size: 800 },
      { start: 5700, size: 600 },
      { start: 6700, size: 1300 },
    ]);
    expect(r.free).toBe(4100);
    expect(r.largestHole).toBe(1400);
  });

  it('missing segment, exact fit, brackets and one address', () => {
    const r = run('0 100, 100 50', '150', '(5, 1), (1, 49)');
    expect(r.rows[0]!.note).toBe('(5, 1): there is no segment 5 (the table has 0 to 1), so the hardware traps to the operating system.');
    expect(r.rows[1]!.physical).toBe(149);
    expect(r.holes).toEqual([]);
    expect(r.steps.at(-1)).toBe('The segments fill memory exactly: there are no holes.');
    expect(run('10 5', '20', '0 4').answer).toBe('1 of 1 address maps to memory: (0, 4) → 14.');
  });

  it('on 300 random tables every valid address lands inside its own segment and holes plus segments fill memory', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 6);
      const lens = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 500));
      // Place segments in a random order with random gaps.
      const order = lens.map((_, i) => i).sort(() => rnd() - 0.5);
      const bases: number[] = [];
      let at = Math.floor(rnd() * 100);
      for (const i of order) {
        bases[i] = at;
        at += lens[i]! + Math.floor(rnd() * 200);
      }
      const memory = at + Math.floor(rnd() * 100);
      const table = lens.map((l, i) => `${bases[i]} ${l}`).join(', ');
      const addrs = Array.from({ length: 6 }, () => `${Math.floor(rnd() * (n + 1))} ${Math.floor(rnd() * 600)}`).join(', ');
      const r = run(table, String(memory), addrs);
      for (const row of r.rows) {
        const seg = r.input.table[row.s];
        expect(row.ok).toBe(!!seg && row.d < seg.limit);
        if (row.ok) {
          expect(row.physical).toBeGreaterThanOrEqual(seg!.base);
          expect(row.physical).toBeLessThan(seg!.base + seg!.limit);
        }
      }
      // Byte by byte: every byte is in exactly one segment or one hole.
      const cover = new Array<number>(memory).fill(0);
      for (const s of r.input.table) for (let b = s.base; b < s.base + s.limit; b++) cover[b]!++;
      for (const h of r.holes) for (let b = h.start; b < h.start + h.size; b++) cover[b]!++;
      expect(cover.every((c) => c === 1)).toBe(true);
      expect(r.free).toBe(memory - lens.reduce((a, b) => a + b, 0));
    }
  });

  it('clear mistakes', () => {
    expect(parseSegmentation('', '100', '0 1').error).toBe('Type the segment table as base and limit pairs, such as 1400 1000, 6300 400.');
    expect(parseSegmentation('0 10, x 5', '100', '0 1').error).toBe('Segment 1 must be a base and a limit, two whole numbers such as 1400 1000.');
    expect(parseSegmentation('0 0', '100', '0 1').error).toBe('Segment 0 needs a limit (length) of at least 1.');
    expect(parseSegmentation('0 100, 50 100', '300', '0 1').error).toBe('Segments 0 and 1 overlap in memory (0–99 and 50–149). Give each segment its own range.');
    expect(parseSegmentation('0 100, 200 100', '250', '0 1').error).toBe('The memory size must be from 300 (segment 1 ends at 299) to 1,000,000 bytes.');
    expect(parseSegmentation('0 100', 'lots', '0 1').error).toBe('The memory size must be a whole number of bytes.');
    expect(parseSegmentation('0 100', '100', '').error).toBe('Type logical addresses as segment and offset pairs, such as 2 53, 0 1222.');
    expect(parseSegmentation('0 100', '100', '0 −1').error).toBe('"0 −1" is not a logical address. Write the segment number, a space, then the offset.');
    expect(parseSegmentation(Array.from({ length: 11 }, (_, i) => `${i * 10} 5`).join(','), '200', '0 1').error).toBe('Use at most 10 segments.');
    expect(parseSegmentation('0 100', '100', Array.from({ length: 13 }, () => '0 1').join(',')).error).toBe('Use at most 12 addresses.');
  });
});
