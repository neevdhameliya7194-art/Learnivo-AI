import { describe, expect, it } from 'vitest';
import { TDM_EXAMPLES, parseTdm, solveTdm, tdmRate } from '../src/tdm';

const base = TDM_EXAMPLES[0];
type Text = Parameters<typeof parseTdm>[0];
const run = (o: Partial<Text> = {}) => {
  const p = parseTdm({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveTdm(p.values);
};

describe('Time-division multiplexing', () => {
  it('four 1 kbps sources, one bit each: 4 kbps, 250 µs bits, 1 ms frames', () => {
    const r = run();
    expect(r).toMatchObject({ n: 4, framesPerSec: 1000, frameMs: 1, frameBits: 4, link: 4, bitUs: 250, slotUs: 250 });
    expect(r.answer).toBe('The link must run at 4 kbps: 1000 frames a second of 4 bits. 13 of the 24 slots travel empty.');
  });

  it('four 250-character sources with a framing bit: 33-bit frames at 8250 bps', () => {
    const r = run({ ...TDM_EXAMPLES[1] });
    expect(r).toMatchObject({ framesPerSec: 250, frameMs: 4, frameBits: 33 });
    expect(r.link).toBeCloseTo(8.25, 12);
    expect(r.overhead).toBeCloseTo(100 / 33, 10);
  });

  it('24 voice channels style check: the T1 rate from the same formula', () => {
    // 8 sources is the page's limit, so the formula is checked on the solver directly.
    const r = solveTdm({ rate: 64, slot: 8, sync: 1, active: Array.from({ length: 24 }, () => [true]) });
    expect(r.link).toBeCloseTo(1544, 9);
    expect(r.frameMs).toBeCloseTo(0.125, 12);
    expect(tdmRate(r.link)).toBe('1.544 Mbps');
  });

  it('statistical TDM sends every unit once, in order of arrival, never early', () => {
    let seed = 6;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 150; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const frames = 1 + Math.floor(rnd() * 12);
      const load = rnd();
      const pattern = Array.from({ length: n }, () => Array.from({ length: frames }, () => (rnd() < load ? '1' : '0')).join('')).join('\n');
      const r = run({ pattern });
      const sent = r.statFrames.flat();
      const ready = [...pattern].filter((x) => x === '1').length;
      expect(sent).toHaveLength(ready);
      expect(new Set(sent.map((x) => `${x.source}@${x.arrived}`)).size).toBe(ready);
      r.statFrames.forEach((f, i) => {
        expect(f.length).toBeLessThanOrEqual(r.statSlots);
        for (const x of f) {
          expect(pattern.split('\n')[x.source]![x.arrived]).toBe('1');
          expect(x.waited).toBe(i - x.arrived);
          expect(x.waited).toBeGreaterThanOrEqual(0);
        }
      });
      sent.forEach((x, i) => i && expect(x.arrived).toBeGreaterThanOrEqual(sent[i - 1]!.arrived));
      expect(2 ** r.addressBits).toBeGreaterThanOrEqual(n);
      expect(2 ** (r.addressBits - 1)).toBeLessThan(n);
      expect(r.maxWait).toBe(Math.max(0, ...sent.map((x) => x.waited)));
    }
  });

  it('everyone busy: nothing wasted, and addresses make statistical TDM dearer', () => {
    const r = run({ ...TDM_EXAMPLES[2] });
    expect(r.answer).toContain('No slot is wasted.');
    expect(r.statLink).toBeGreaterThan(r.link);
    expect(run({ pattern: '000\n000' })).toMatchObject({ usedSlots: 0, statSlots: 1, maxWait: 0, efficiency: 0 });
    expect(tdmRate(0.5)).toBe('500 bps');
  });

  it('clear mistakes', () => {
    const err = (o: Partial<Text>) => parseTdm({ ...base, ...o }).error;
    expect(err({ rate: '0' })).toBe('The rate of each source is a number of kbps above 0, up to 1000000.');
    expect(err({ slot: '1.5' })).toBe('A slot holds 1 to 64 bits (a whole number).');
    expect(err({ sync: '33' })).toBe('The framing bits are a whole number from 0 to 32.');
    expect(err({ pattern: '101' })).toBe('Give 2 to 8 sources, one on each line.');
    expect(err({ pattern: '101\n1x1' })).toBe('Use only 1 (data ready) and 0 (nothing to send) in the pattern.');
    expect(err({ pattern: '101\n11' })).toBe('Every source needs the same number of 0s and 1s.');
    expect(err({ pattern: `${'1'.repeat(13)}\n${'0'.repeat(13)}` })).toBe('Use at most 12 frames.');
  });
});
