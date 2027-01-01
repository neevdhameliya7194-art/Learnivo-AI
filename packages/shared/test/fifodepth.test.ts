import { describe, expect, it } from 'vitest';
import { parseFifo, solveFifo, type FifoInput } from '../src/fifodepth';

const base = { fw: '80', fr: '50', burst: '120', period: '1000', take: '1', every: '1', sync: '2', touch: false };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseFifo({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveFifo(p.values);
};

describe('FIFO depth', () => {
  it('textbook cases', () => {
    // 120 words at 80 MHz take 1.5 µs; at 50 MHz 75 are read; 45 stay.
    const r = run();
    expect(r).toMatchObject({ run: 120, burstPart: 45, lateWrites: 4, lateReads: 2, needed: 51, depth: 64, bits: 6, ok: true });
    expect(r.runTime).toBeCloseTo(1.5, 12);
    expect(r.readInRun).toBeCloseTo(75, 12);
    expect(r.answer).toBe('The FIFO needs 51 words. The next power of two is 64.');
    // Same clock, 80 words in 100 clocks, 8 reads in 10 clocks, bursts can touch: 160 − 128 = 32.
    expect(run({ fw: '100', fr: '100', burst: '80', period: '100', take: '8', every: '10', sync: '0', touch: true })).toMatchObject({ run: 160, burstPart: 32, needed: 32, depth: 32, bits: 5 });
    expect(run({ fw: '100', fr: '100', burst: '80', period: '100', take: '8', every: '10', sync: '0' }).burstPart).toBe(16);
    // A faster reader still needs one place for the word itself, plus the delays.
    expect(run({ fw: '50', fr: '80', sync: '2' })).toMatchObject({ burstPart: 1, lateWrites: 2, lateReads: 4, needed: 7, depth: 8 });
    // Without gaps only an equally fast reader works.
    expect(run({ burst: '100', period: '100' }).ok).toBe(false);
    expect(run({ burst: '100', period: '100' }).answer).toBe('No depth is enough: on average 80 million words come in every second, but only 50 million can go out.');
    expect(run({ fw: '80', fr: '80', burst: '100', period: '100', touch: true })).toMatchObject({ ok: true, run: 100, burstPart: 1 });
  });

  it('a word-by-word simulation never needs more, and the burst part is exact', () => {
    let seed = 5;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 400; t++) {
      const burst = 1 + rnd(150);
      const every = 1 + rnd(5);
      const x: FifoInput = { fw: 1000 * (10 + rnd(190)), fr: 1000 * (10 + rnd(190)), burst, period: burst + rnd(900), take: 1 + rnd(every), every, sync: 1 + rnd(4), touch: rnd(2) === 1 };
      const r = solveFifo(x);
      if (!r.ok) continue;
      // Times in units of 1/(fw·fr·take): one write clock and the time between two reads.
      const tw = x.fr * x.take;
      const tr = x.fw * x.every;
      // Reader in step with the first write: after k writes, floor(k·tw / tr) words can have been read.
      let peak = 1;
      for (let k = 1; k <= r.run; k++) peak = Math.max(peak, k - Math.floor((k * tw) / tr));
      expect(r.burstPart).toBe(peak);
      // With delays: the reader sees word k only s read clocks later; the writer sees a read only s write clocks later.
      const seeWrite = x.sync * x.fw * x.take;
      const seeRead = x.sync * tw;
      const reads: number[] = [];
      for (let k = 1; k <= r.run; k++) reads.push(Math.max(k * tw + seeWrite, reads.length ? reads.at(-1)! + tr : 0));
      let most = 0;
      for (let k = 1; k <= r.run; k++) most = Math.max(most, k - reads.filter((q) => q + seeRead <= k * tw).length);
      expect(most).toBeLessThanOrEqual(r.needed);
      expect(r.depth).toBeGreaterThanOrEqual(r.needed);
      if (r.needed > 2) expect(r.depth / 2).toBeLessThan(r.needed);
      // The curve: never below 0, highest at the end of the run, and the first bursts are read before they add up.
      const top = Math.max(...r.level.map((p) => p.v));
      expect(Math.min(...r.level.map((p) => p.v))).toBe(0);
      expect(top).toBeLessThanOrEqual(r.level[1]!.v + 1e-6);
      expect(top).toBeLessThanOrEqual(r.burstPart + 1e-6);
    }
  });

  it('clear mistakes', () => {
    const e = (o: Partial<typeof base>) => parseFifo({ ...base, ...o }).error;
    expect(e({ fw: '0.5' })).toBe('The write clock must be 1 to 2000 MHz, with at most 3 decimals.');
    expect(e({ fr: 'x' })).toBe('The read clock must be 1 to 2000 MHz, with at most 3 decimals.');
    expect(e({ burst: '0' })).toBe('A burst has 1 to 4096 words.');
    expect(e({ period: '' })).toBe('The time from burst to burst is 1 to 100000 write clocks.');
    expect(e({ period: '100' })).toBe('120 words need at least 120 write clocks, so the time from burst to burst cannot be 100.');
    expect(e({ take: '0' })).toBe('The reader takes 1 to 100 words in 1 to 100 read clocks.');
    expect(e({ take: '3', every: '1' })).toBe('The reader takes at most one word per clock, so 3 words in 1 clock is too much.');
    expect(e({ sync: '5' })).toBe('Use 0 to 4 synchroniser flip-flops.');
    expect(e({ sync: '0' })).toBe('Two different clocks need synchronisers. Use 0 only when both sides have the same clock.');
    expect(parseFifo({ ...base, fw: '33,333' }).values!.fw).toBe(33333);
  });
});
