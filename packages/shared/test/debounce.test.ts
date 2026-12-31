import { describe, expect, it } from 'vitest';
import { DEBOUNCE_EXAMPLES, parseDebounce, solveDebounce, type DebounceFields } from '../src/debounce';

const base = DEBOUNCE_EXAMPLES[0]!.fields;
const run = (t: Partial<DebounceFields>) => {
  const p = parseDebounce({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveDebounce(p.values);
};
let seed = 31;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

describe('switch debouncing', () => {
  it('one bouncing press becomes one clean press', () => {
    const r = run({});
    expect([r.rawPresses, r.cleanPresses]).toEqual([5, 1]);
    // Samples at 6, 8, 10, 12, 14, 16 ms read 0, 0, 1, 1, 1, 1.
    expect(r.samples.slice(3, 9).map((s) => s.raw)).toEqual([0, 0, 1, 1, 1, 1]);
    expect(r.clean[0]).toBe(16000);
    expect(r.answer).toBe('The contact closes 5 times. The clean output shows 1 press, 11 ms after the first contact.');
  });

  it('agrees with a window of the last N samples, on random bounces', () => {
    for (let k = 0; k < 400; k++) {
      let time = 0;
      const changes = Array.from({ length: 1 + Math.floor(rnd() * 20) }, () => (time += 100 + Math.floor(rnd() * 5000)));
      const period = 100 + Math.floor(rnd() * 3000);
      const need = 1 + Math.floor(rnd() * 8);
      const r = solveDebounce({ changes, period, need });
      const level = (at: number) => changes.filter((x) => x <= at).length % 2;
      let out = 0;
      const flips: number[] = [];
      for (let i = 0; i * period <= r.end; i++) {
        const seen = Array.from({ length: need }, (_, j) => (i - j < 0 ? 0 : level((i - j) * period)));
        if (seen.every((x) => x !== out)) {
          out = 1 - out;
          flips.push(i * period);
        }
        expect(r.samples[i]!.out).toBe(out);
      }
      expect(r.clean).toEqual(flips);
      // The output has settled to the final level of the contact.
      expect(r.samples.at(-1)!.out).toBe(changes.length % 2);
      expect(r.cleanPresses).toBeLessThanOrEqual(r.samplePresses);
      expect(r.samplePresses).toBeLessThanOrEqual(r.rawPresses);
    }
  });

  it('the two promises: short pulses never pass, long ones always do', () => {
    for (let k = 0; k < 500; k++) {
      const period = 200 + Math.floor(rnd() * 3000);
      const need = 2 + Math.floor(rnd() * 7);
      const from = 1 + Math.floor(rnd() * 20000);
      const short = 1 + Math.floor(rnd() * ((need - 1) * period - 1));
      expect(solveDebounce({ changes: [from, from + short], period, need }).clean).toEqual([]);
      const long = need * period + Math.floor(rnd() * 2000);
      const r = solveDebounce({ changes: [from, from + long], period, need });
      expect(r.cleanPresses).toBe(1);
      expect(r.delay!).toBeGreaterThanOrEqual(r.ignored);
      expect(r.delay!).toBeLessThan(r.sure);
    }
  });

  it('the other examples', () => {
    expect(run(DEBOUNCE_EXAMPLES[1]!.fields).cleanPresses).toBeGreaterThan(1);
    expect(run(DEBOUNCE_EXAMPLES[2]!.fields).cleanPresses).toBe(0);
    expect(run(DEBOUNCE_EXAMPLES[3]!.fields).answer).toBe('The contact closes 2 times. The clean output shows no press.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<DebounceFields>) => parseDebounce({ ...base, ...t }).error;
    expect(bad({ changes: '' })).toBe('Type the times in ms at which the contact changes, such as 5, 5.6, 6.3.');
    expect(bad({ changes: Array.from({ length: 41 }, (_, i) => i + 1).join(' ') })).toBe('Use at most 40 changes.');
    expect(bad({ changes: '5 x' })).toBe('"x" is not a time above 0 and up to 200 ms.');
    expect(bad({ changes: '5 4' })).toBe('The times must go up: 4 comes after 5.');
    expect(bad({ period: '0' })).toBe('The time between samples is from 0.1 to 20 ms.');
    expect(bad({ need: '17' })).toBe('Use 1 to 16 equal samples (a whole number).');
  });
});
