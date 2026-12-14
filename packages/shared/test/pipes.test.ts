import { describe, expect, it } from 'vitest';
import { parsePipes, pipeHeadLoss, solvePipes, type PipesMode } from '../src/pipes';

const run = (mode: PipesMode, q: string, l: string, d: string, f: string) => {
  const r = parsePipes(mode, q, l, d, f);
  if (!r.values) throw new Error(r.error);
  return solvePipes(r.values);
};

/** Independent form: h = f·L·V² / (2·g·d). */
const darcy = (f: number, L: number, d: number, q: number) => {
  const v = q / ((Math.PI * d * d) / 4);
  return (f * L * v * v) / (2 * 9.81 * d);
};

describe('Pipes in series and parallel', () => {
  it('one pipe: 1000 m of 0.3 m pipe at 0.1 m³/s with f = 0.02 loses 6.8 m', () => {
    expect(pipeHeadLoss(0.02, 1000, 0.3, 0.1)).toBeCloseTo(6.8007, 3);
    expect(pipeHeadLoss(0.02, 1000, 0.3, 0.1)).toBeCloseTo(darcy(0.02, 1000, 0.3, 0.1), 12);
  });

  it('series: head losses add and the equivalent pipe loses the same head', () => {
    const r = run('series', '0.1', '1800, 1200, 600', '0.3, 0.2, 0.15', '0.02');
    const hs = [darcy(0.02, 1800, 0.3, 0.1), darcy(0.02, 1200, 0.2, 0.1), darcy(0.02, 600, 0.15, 0.1)];
    r.pipes.forEach((p, i) => expect(p.h).toBeCloseTo(hs[i]!, 10));
    expect(r.headLoss).toBeCloseTo(hs[0]! + hs[1]! + hs[2]!, 10);
    expect(r.eqLength).toBe(3600);
    expect(pipeHeadLoss(0.02, r.eqLength, r.eqDiameter, 0.1)).toBeCloseTo(r.headLoss, 9);
    expect(r.pipes[1]!.v).toBeCloseTo(0.1 / (Math.PI * 0.01), 12);
    expect(r.pressureDrop).toBeCloseTo(9.81 * r.headLoss, 12);
    expect(r.answer).toBe('Head loss 204.8 m for Q = 0.1 m³/s through all 3 pipes; pipe 3 loses the most (63.76 %). Equivalent pipe: 0.1962 m across, 3600 m long.');
  });

  it('parallel: same head loss in every branch, flows add, and the equivalent pipe agrees', () => {
    const r = run('parallel', '0.3', '1000, 1000', '0.3, 0.2', '0.02');
    const h = r.headLoss;
    r.pipes.forEach((p) => expect(p.h).toBeCloseTo(h, 10));
    expect(r.pipes.reduce((a, p) => a + p.q, 0)).toBeCloseTo(0.3, 12);
    // Q1/Q2 = (d1/d2)^2.5 for equal f and L.
    expect(r.pipes[0]!.q / r.pipes[1]!.q).toBeCloseTo(1.5 ** 2.5, 10);
    expect(r.eqLength).toBe(1000);
    expect(pipeHeadLoss(0.02, 1000, r.eqDiameter, 0.3)).toBeCloseTo(h, 9);
    expect(r.answer).toBe('Head loss 32.95 m across every pipe; the flow splits 0.2201 + 0.07988 m³/s. Equivalent pipe: 0.3396 m across, 1000 m long.');
  });

  it('random networks satisfy continuity, equal head and the equivalent pipe', () => {
    let seed = 5;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 3);
      const lengths = Array.from({ length: n }, () => 50 + Math.round(rnd() * 3000));
      const diameters = Array.from({ length: n }, () => 0.05 + Math.round(rnd() * 50) / 100);
      const f = Array.from({ length: n }, () => 0.01 + Math.round(rnd() * 40) / 1000);
      const q = 0.01 + Math.round(rnd() * 100) / 200;
      const s = solvePipes({ mode: 'series', q, lengths, diameters, f });
      expect(s.headLoss).toBeCloseTo(lengths.reduce((a, L, i) => a + darcy(f[i]!, L, diameters[i]!, q), 0), 6);
      expect(pipeHeadLoss(f[0]!, s.eqLength, s.eqDiameter, q) / s.headLoss).toBeCloseTo(1, 9);
      const p = solvePipes({ mode: 'parallel', q, lengths, diameters, f });
      expect(p.pipes.reduce((a, x) => a + x.q, 0)).toBeCloseTo(q, 12);
      p.pipes.forEach((x, i) => expect(darcy(f[i]!, lengths[i]!, diameters[i]!, x.q) / p.headLoss).toBeCloseTo(1, 9));
      expect(pipeHeadLoss(f[0]!, p.eqLength, p.eqDiameter, q) / p.headLoss).toBeCloseTo(1, 9);
      // Parallel always loses less head than the same pipes in series.
      expect(p.headLoss).toBeLessThan(s.headLoss);
    }
  });

  it('one friction factor applies to every pipe; − and spaces are accepted', () => {
    expect(parsePipes('series', ' 0.2 ', '100 200', '0.1; 0.2', '0.02').values).toEqual({ mode: 'series', q: 0.2, lengths: [100, 200], diameters: [0.1, 0.2], f: [0.02, 0.02] });
    expect(parsePipes('parallel', '1', '100, 200', '0.1, 0.2', '0.02, 0.03').values!.f).toEqual([0.02, 0.03]);
  });

  it('rejects bad input with friendly messages', () => {
    const e = (q: string, l: string, d: string, f: string) => parsePipes('series', q, l, d, f).error;
    expect(e('', '1, 2', '1, 1', '0.02')).toBe('Enter the flow Q in m³/s as a number, such as 0.1.');
    expect(e('x', '1, 2', '1, 1', '0.02')).toBe('Enter the flow Q in m³/s as a number, such as 0.1.');
    expect(e('0', '1, 2', '1, 1', '0.02')).toBe('The flow Q must be above 0 and at most 100 m³/s.');
    expect(e('−1', '1, 2', '1, 1', '0.02')).toBe('The flow Q must be above 0 and at most 100 m³/s.');
    expect(e('101', '1, 2', '1, 1', '0.02')).toBe('The flow Q must be above 0 and at most 100 m³/s.');
    expect(e('1', '', '1, 1', '0.02')).toBe('Enter the pipe lengths in metres separated by commas, such as 1800, 1200.');
    expect(e('1', '5', '1', '0.02')).toBe('Use 2 to 4 pipes: give 2 to 4 lengths.');
    expect(e('1', '1,1,1,1,1', '1,1,1,1,1', '0.02')).toBe('Use 2 to 4 pipes: give 2 to 4 lengths.');
    expect(e('1', '1, 2', 'a', '0.02')).toBe('Enter the pipe diameters in metres separated by commas, such as 0.3, 0.2.');
    expect(e('1', '1, 2', '1', '0.02')).toBe('Give one diameter for each of the 2 pipes.');
    expect(e('1', '1, 2', '1, 1', '')).toBe('Enter the friction factor f, such as 0.02, or one for each pipe.');
    expect(e('1', '1, 2, 3', '1, 1, 1', '0.02, 0.02')).toBe('Give one friction factor for all the pipes, or one for each of the 3 pipes.');
    expect(e('1', '0, 2', '1, 1', '0.02')).toBe('Lengths must be above 0 and at most 100,000 m.');
    expect(e('1', '1, 200000', '1, 1', '0.02')).toBe('Lengths must be above 0 and at most 100,000 m.');
    expect(e('1', '1, 2', '1, 0', '0.02')).toBe('Diameters must be above 0 and at most 10 m.');
    expect(e('1', '1, 2', '1, 11', '0.02')).toBe('Diameters must be above 0 and at most 10 m.');
    expect(e('1', '1, 2', '1, 1', '0.2')).toBe('Friction factors must be between 0.005 and 0.1.');
    expect(e('1', '1, 2', '1, 1', '0.001')).toBe('Friction factors must be between 0.005 and 0.1.');
  });
});
