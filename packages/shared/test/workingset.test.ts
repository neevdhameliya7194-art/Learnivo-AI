import { describe, expect, it } from 'vitest';
import { parseWorkingSet, solveWorkingSet, workingSetText } from '../src/workingset';

const GALVIN = '2 6 1 5 7 7 7 7 5 1 6 2 3 4 1 2 3 4 4 4 3 4 3 4 4 4 1 3 2 3 4 4 4 3 4 4 4';

const run = (refs: string, delta: string, t: string, frames: string) => {
  const r = parseWorkingSet(refs, delta, t, frames);
  if (!r.values) throw new Error(r.error);
  return solveWorkingSet(r.values);
};

describe('Working-set model', () => {
  it('the textbook string with Δ = 10: WS(t1) = {1, 2, 5, 6, 7} and WS(t2) = {3, 4}', () => {
    const r = run(GALVIN, '10', '10', '4');
    expect(r.set).toEqual([1, 2, 5, 6, 7]);
    expect(r.sets[25]).toEqual([3, 4]);
    expect(r.peak).toBe(7);
    expect(r.peakAt).toBe(14);
    expect(r.faultCount).toBe(10);
    expect(r.over).toEqual([5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(r.answer).toBe('WS(10) = {1, 2, 5, 6, 7}, WSS = 5. Peak 7, average 4.351, 10 faults with working-set replacement; more than 4 frames needed at 15 times.');
    expect(r.steps[0]).toBe('WS(10, 10) looks at references 1 to 10: 2 6 1 5 7 7 7 7 5 1.');
    expect(r.steps[1]).toBe('Distinct pages: {1, 2, 5, 6, 7}, so WSS(10) = 5.');
    expect(r.steps[3]).toBe('Working-set replacement faults when a page was not used in the previous 10 references: 10 faults (at t = 1, 2, 3, 4, 5, 12, 13, 14, 27, 29).');
    const t2 = run(GALVIN, '10', '26', '7');
    expect(t2.answer).toBe('WS(26) = {3, 4}, WSS = 2. Peak 7, average 4.351, 10 faults with working-set replacement; 7 frames are always enough.');
    expect(t2.steps[4]).toBe('With 7 frames the working set always fits (largest 7).');
  });

  it('early times use only the references so far; Δ = 1 holds one page', () => {
    const r = run('1 2 1 3', '3', '2', '2');
    expect(r.steps[0]).toBe('WS(2, 3) looks at references 1 to 2: 1 2 (only 2 so far).');
    expect(r.sizes).toEqual([1, 2, 2, 3]);
    expect(r.over).toEqual([4]);
    expect(r.steps[4]).toBe('With 2 frames the working set does not fit at 1 time (t = 4): give more frames or suspend a process, or it thrashes.');
    const one = run('1 1 2 2 1', '1', '5', '1');
    expect(one.sizes).toEqual([1, 1, 1, 1, 1]);
    expect(one.faultCount).toBe(3);
    expect(workingSetText([])).toBe('{}');
  });

  it('random strings: sets, sizes and faults match a last-use simulation', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 300; k++) {
      const n = 1 + Math.floor(rnd() * 40);
      const refs = Array.from({ length: n }, () => Math.floor(rnd() * 8));
      const delta = 1 + Math.floor(rnd() * 12);
      const r = solveWorkingSet({ refs, delta, t: 1 + Math.floor(rnd() * n), frames: 1 + Math.floor(rnd() * 6) });
      const lastUse = new Map<number, number>();
      let faults = 0;
      for (let t = 1; t <= n; t++) {
        const p = refs[t - 1]!;
        const prev = lastUse.get(p);
        const fault = prev === undefined || prev < t - delta;
        expect(r.faults[t - 1]).toBe(fault);
        if (fault) faults++;
        lastUse.set(p, t);
        const inWindow = [...lastUse.entries()].filter(([, u]) => u > t - delta).map(([q]) => q).sort((a, b) => a - b);
        expect(r.sets[t - 1]).toEqual(inWindow);
        expect(r.sizes[t - 1]).toBeLessThanOrEqual(Math.min(delta, t));
      }
      expect(r.faultCount).toBe(faults);
      // A wider window never shrinks the working set.
      const wider = solveWorkingSet({ ...r.input, delta: delta + 1 });
      wider.sizes.forEach((sz, i) => expect(sz).toBeGreaterThanOrEqual(r.sizes[i]!));
      expect(wider.faultCount).toBeLessThanOrEqual(r.faultCount);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseWorkingSet('  ', '3', '1', '2').error).toBe('Type the page references, like "1 2 3 1 4".');
    expect(parseWorkingSet(Array(41).fill('1').join(' '), '3', '1', '2').error).toBe('Use at most 40 page references.');
    expect(parseWorkingSet('1 a 2', '3', '1', '2').error).toBe('"a" is not a page number: use whole numbers from 0 to 99.');
    expect(parseWorkingSet('1 100', '3', '1', '2').error).toBe('"100" is not a page number: use whole numbers from 0 to 99.');
    expect(parseWorkingSet('1 -2', '3', '1', '2').error).toBe('"-2" is not a page number: use whole numbers from 0 to 99.');
    expect(parseWorkingSet('1 2', '0', '1', '2').error).toBe('The window Δ must be a whole number from 1 to 20 references.');
    expect(parseWorkingSet('1 2', '2.5', '1', '2').error).toBe('The window Δ must be a whole number from 1 to 20 references.');
    expect(parseWorkingSet('1 2', '3', '3', '2').error).toBe('The time t must be a whole number from 1 to 2 (one per reference).');
    expect(parseWorkingSet('1 2', '3', '', '2').error).toBe('The time t must be a whole number from 1 to 2 (one per reference).');
    expect(parseWorkingSet('1 2', '3', '1', '0').error).toBe('The frames given must be a whole number from 1 to 64.');
    expect(parseWorkingSet('1,2, 3', '3', '1', '2').values).toEqual({ refs: [1, 2, 3], delta: 3, t: 1, frames: 2 });
  });
});
