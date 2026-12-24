import { describe, expect, it } from 'vitest';
import { parseRecipPump, solveRecipPump } from '../src/recippump';

const BASE = { bore: '200', stroke: '400', rpm: '25', hs: '3', hd: '20', ls: '6', ds: '100', f: '0.01', actual: '5' };
const run = (o: Partial<typeof BASE> = {}, double = false) => {
  const p = parseRecipPump({ ...BASE, ...o }, double);
  if (!p.values) throw new Error(p.error);
  return solveRecipPump(p.values);
};

describe('Reciprocating pump', () => {
  it('discharge, slip and coefficient of discharge', () => {
    const r = run();
    const q = ((Math.PI / 4) * 0.04 * 0.4 * 25 * 1000) / 60;
    expect(r.qth).toBeCloseTo(q, 12);
    expect(r.cd).toBeCloseTo(5 / q, 12);
    expect(r.slipPct).toBeCloseTo(100 * (1 - 5 / q), 10);
    expect(run({}, true).qth).toBeCloseTo(2 * q, 12);
    expect(run({ actual: '' }).cd).toBeUndefined();
    expect(run({ actual: '5.5' }).steps[1]).toContain('Negative slip');
  });

  it('acceleration and friction heads by the textbook formulas', () => {
    const r = run();
    const w = (2 * Math.PI * 25) / 60;
    expect(r.ha).toBeCloseTo((6 / 9.81) * 4 * w * w * 0.2, 10);
    expect(r.hf).toBeCloseTo((4 * 0.01 * 6 * (4 * w * 0.2) ** 2) / (2 * 9.81 * 0.1), 10);
    expect(r.lowest).toBeCloseTo(10.3 - 3 - r.ha, 10);
    expect(r.separates).toBe(false);
  });

  it('the lowest pressure matches a fine sweep of the stroke, and the speed limit just reaches 2.5 m', () => {
    let seed = 9;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    let friction = 0;
    for (let k = 0; k < 120; k++) {
      const input = { bore: rnd(80, 300), stroke: rnd(100, 500), rpm: rnd(10, 80), double: k % 2 === 0, hs: rnd(0, 6), hd: rnd(5, 40), ls: rnd(1, 15), ds: rnd(40, 200), f: rnd(0, 0.09), actual: 0 };
      const r = solveRecipPump(input);
      let low = Infinity;
      for (let i = 0; i <= 6000; i++) {
        const th = (Math.PI * i) / 6000;
        low = Math.min(low, 10.3 - input.hs - r.ha * Math.cos(th) - r.hf * Math.sin(th) ** 2);
      }
      expect(Math.abs(low - r.lowest)).toBeLessThan(1e-5 * (1 + r.hf + r.ha));
      if (r.lowestAt > 0) friction++;
      const edge = solveRecipPump({ ...input, rpm: r.maxRpm });
      expect(edge.lowest).toBeCloseTo(2.5, 8);
      expect(r.separates).toBe(input.rpm > r.maxRpm);
    }
    expect(friction).toBeGreaterThan(5);
  });

  it('power equals the pressure work done over one stroke', () => {
    const r = run();
    const [A, L] = [(Math.PI / 4) * 0.04, 0.4];
    let work = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const th = (Math.PI * (i + 0.5)) / N;
      const dx = (L / 2) * Math.sin(th) * (Math.PI / N);
      work += 1000 * 9.81 * (3 + 20 + r.ha * Math.cos(th) + r.hf * Math.sin(th) ** 2) * A * dx;
    }
    expect(r.power).toBeCloseTo((work * 25) / 60 / 1000, 6);
  });

  it('limits: too much lift, and no suction pipe', () => {
    expect(run({ hs: '8' }).answer).toContain('no speed is safe with this lift');
    expect(run({ ls: '0' }).answer).toContain('No separation: no speed limit from separation.');
    expect(run({ rpm: '60' }).steps.join(' ')).toContain('the column would already have parted');
  });

  it('clear mistakes', () => {
    expect(parseRecipPump({ ...BASE, bore: '5' }, false).error).toBe('Piston diameter in mm must be a number from 10 to 1000.');
    expect(parseRecipPump({ ...BASE, hs: '11' }, false).error).toBe('Suction lift in m must be a number from 0 to 10.');
    expect(parseRecipPump({ ...BASE, f: 'x' }, false).error).toBe('Friction coefficient f must be a number from 0 to 0.1.');
    expect(parseRecipPump({ ...BASE, actual: 'x' }, false).error).toBe('Measured discharge must be a number in L/s, or left empty.');
    expect(parseRecipPump({ ...BASE, actual: '300' }, false).error).toBe('The measured discharge is far above the theoretical 5.236 L/s: check the units (L/s).');
  });
});
