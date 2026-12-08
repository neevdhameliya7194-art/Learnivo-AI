import { describe, expect, it } from 'vitest';
import type { BoolFunction } from '../src/digital';
import { muxImplement, muxOutput, type MuxResult } from '../src/mux';

const f = (vars: string[], ones: number[], dontCares: number[] = []): BoolFunction => ({ vars, ones, dontCares });

describe('multiplexer implementation', () => {
  it('Mano: F(A, B, C) = Σm(1, 3, 5, 6) with A on the data inputs gives 0, 1, A, A′', () => {
    const r = muxImplement(f(['A', 'B', 'C'], [1, 3, 5, 6]), 'A') as MuxResult;
    expect(r.selects).toEqual(['B', 'C']);
    expect(r.size).toBe('4:1');
    expect(r.inputs).toEqual(['0', '1', 'A', 'A′']);
    expect(r.table[2]).toEqual({ input: 2, low: 2, high: 6 });
  });
  it('the same function with C on the data inputs gives C, C, C, C′', () => {
    const r = muxImplement(f(['A', 'B', 'C'], [1, 3, 5, 6]), 'C') as MuxResult;
    expect(r.selects).toEqual(['A', 'B']);
    expect(r.inputs).toEqual(['C', 'C', 'C', 'C′']);
    expect(r.steps[2]).toBe('I0: minterm 0 (C = 0) is 0 and minterm 1 (C = 1) is 1, so I0 = C (F is 1 only when C = 1).');
  });
  it('every variable on the selects: an 8:1 MUX with the truth table on its inputs', () => {
    const r = muxImplement(f(['A', 'B', 'C'], [1, 3, 5, 6]), null) as MuxResult;
    expect(r.size).toBe('8:1');
    expect(r.inputs.join('')).toBe('01010110');
  });
  it('don’t-cares become constants where they can', () => {
    const r = muxImplement(f(['A', 'B', 'C'], [1], [0, 6, 7]), 'C') as MuxResult;
    expect(r.inputs).toEqual(['1', '0', '0', '0']);
  });
  it('random 3- and 4-variable functions: the multiplexer reproduces F wherever F is not a don’t-care', () => {
    let seed = 17;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(3);
      const vars = ['A', 'B', 'C', 'D'].slice(0, n);
      const ones: number[] = [];
      const dc: number[] = [];
      for (let c = 0; c < 1 << n; c++) {
        const k = rnd(5);
        if (k < 2) ones.push(c);
        else if (k === 2) dc.push(c);
      }
      const fn = f(vars, ones, dc);
      for (const d of [null, ...vars]) {
        const r = muxImplement(fn, d) as MuxResult;
        for (let c = 0; c < 1 << n; c++) if (!dc.includes(c)) expect(muxOutput(r, fn, c)).toBe(ones.includes(c) ? 1 : 0);
      }
    }
  });
  it('rejects an unknown data variable', () => {
    expect(muxImplement(f(['A', 'B'], [1]), 'Z')).toEqual({ error: 'Z is not one of the variables.' });
  });
});
