import { describe, expect, it } from 'vitest';
import { aptitudeRng } from '../src/aptitude';
import { IOBUF_EXAMPLES, parseIoBuf, solveIoBuf, type IoBufInput } from '../src/iobuffer';

const base = IOBUF_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseIoBuf({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveIoBuf(p.values);
};

/** A clock that moves 1 ms at a time, with a device, a set of buffers and a process. */
function ticks({ read, copy, work, buffers }: IoBufInput): number {
  let [toRead, reading, full, block] = [work.length, 0, 0, 0];
  let state: 'idle' | 'copy' | 'work' = 'idle';
  let left = 0;
  for (let now = 0; now < 10000; now++) {
    // Settle everything that ends at this moment.
    for (let again = true; again; ) {
      again = false;
      if (state === 'copy' && left === 0) [state, left, full, again] = ['work', work[block]!, full - 1, true];
      if (state === 'work' && left === 0) {
        block++;
        if (block === work.length) return now;
        [state, again] = ['idle', true];
      }
      if (state === 'idle' && full > 0) [state, left, again] = ['copy', copy, true];
      if (reading === 0 && toRead > 0 && full < buffers) [reading, toRead] = [read, toRead - 1];
    }
    if (left > 0) left--;
    if (reading > 0 && --reading === 0) full++;
  }
  throw new Error('endless');
}

describe('I/O buffering', () => {
  it('textbook rules for equal blocks: T + C, max(T, C) + M and max(T, C + M)', () => {
    for (const [read, copy, c] of [[10, 1, 8], [5, 2, 12], [10, 3, 8], [7, 0, 7]] as const)
      for (const k of [0, 1, 2, 3, 4]) {
        const r = solveIoBuf({ read, copy, work: Array(10).fill(c), buffers: k });
        const b = r.run.blocks;
        expect(b[9]!.workTo - b[8]!.workTo).toBe(r.steady!.value);
        // The practice questions use: first block, then one every steady interval.
        expect(r.run.total).toBe(b[0]!.workTo + 9 * r.steady!.value);
      }
  });

  it('six blocks by hand', () => {
    expect(run({ buffers: '0' }).run.total).toBe(6 * 18);
    // First block done at 10 + 1 + 8 = 19, then one every 11 ms.
    expect(run({}).run.total).toBe(19 + 5 * 11);
    expect(run({ buffers: '2' }).run.total).toBe(19 + 5 * 10);
    expect(run({}).answer).toBe('6 blocks take 74 ms with a single buffer; the process waits for 20 ms of it. That is 34 ms less than without a buffer.');
  });

  it('against a clock that moves 1 ms at a time', () => {
    const r = aptitudeRng(4);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    for (let n = 0; n < 400; n++) {
      const input = { read: int(1, 12), copy: int(0, 4), work: Array.from({ length: int(2, 10) }, () => int(0, 25)), buffers: int(1, 4) };
      const o = solveIoBuf(input);
      expect(o.run.total).toBe(ticks(input));
      // More buffers never make it slower.
      for (let k = 2; k <= 4; k++) expect(o.runs[k]!.total).toBeLessThanOrEqual(o.runs[k - 1]!.total);
      expect(o.run.waited + input.work.reduce((s, w) => s + w + input.copy, 0)).toBe(o.run.total);
    }
  });

  it('a circular buffer helps with uneven work, and copying can cost more than it saves', () => {
    const r = run(IOBUF_EXAMPLES[2]!);
    expect(r.runs[3]!.total).toBeLessThan(r.runs[2]!.total);
    expect(r.steady).toBeNull();
    expect(run({ copy: '9', work: '0 0 0' }).answer).toContain('27 ms more than without a buffer, because of the copying.');
    expect(run({ copy: '0', work: '0 0 0' }).answer).toContain('That is no better than without a buffer.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseIoBuf({ ...base, ...t }).error;
    expect(bad({ read: '0' })).toBe('The time to read a block is above 0 and up to 100 ms, with at most one decimal.');
    expect(bad({ copy: '-1' })).toBe('The copy time is from 0 to 50 ms, with at most one decimal.');
    expect(bad({ work: '8' })).toBe('Give the work time of 2 to 10 blocks, with spaces between them.');
    expect(bad({ work: '8 x' })).toBe('Each work time is from 0 to 100 ms, with at most one decimal.');
    expect(bad({ buffers: '5' })).toBe('The number of buffers is from 0 to 4.');
  });
});
