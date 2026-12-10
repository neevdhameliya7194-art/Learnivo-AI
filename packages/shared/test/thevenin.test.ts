import { describe, expect, it } from 'vitest';
import { parseThevenin, solveThevenin } from '../src/thevenin';

const run = (...a: Parameters<typeof parseThevenin>) => {
  const p = parseThevenin(...a);
  if (!p.values) throw new Error(p.error);
  return solveThevenin(p.values);
};

describe('Thévenin and Norton equivalents', () => {
  it('a divider with a series resistor and a load', () => {
    const r = run('12', '4', '12', '2', '5');
    expect(r.vth).toBeCloseTo(9, 12);
    expect(r.rth).toBeCloseTo(5, 12);
    expect(r.inorton).toBeCloseTo(1.8, 12);
    expect(r.il).toBeCloseTo(0.9, 12);
    expect(r.pl).toBeCloseTo(4.05, 12);
    expect(r.pmax).toBeCloseTo(4.05, 12);
    expect(r.answer).toBe('Thévenin equivalent: 9 V in series with 5 Ω. With RL = 5 Ω, IL = 900 mA.');
    expect(r.lines[1]).toBe('Rth (source replaced by a wire) = R1 ∥ R2 + R3 = 3 Ω + 2 Ω = 5 Ω');
  });

  it('the equivalent gives the same load current as solving the full circuit', () => {
    for (const [vs, r1, r2, r3, rl] of [[10, 1000, 2200, 470, 1000], [5, 10, 10, 0, 3], [24, 330, 680, 100, 47]]) {
      const r = run(String(vs), String(r1), String(r2), String(r3), String(rl));
      // Full circuit by nodal analysis at the R2 node.
      const v = (vs! / r1!) / (1 / r1! + 1 / r2! + 1 / (r3! + rl!));
      expect(r.il).toBeCloseTo(v / (r3! + rl!), 10);
    }
  });

  it('load power peaks when RL equals Rth', () => {
    const r = run('9', '1000', '1000', '500', '1000');
    const best = r.curve.reduce((a, b) => (b.p > a.p ? b : a));
    expect(best.rl).toBeCloseTo(r.rth, 6);
    expect(best.p).toBeCloseTo(r.pmax, 12);
  });

  it('clear mistakes', () => {
    expect(parseThevenin('', '1', '1', '0', '1').error).toBe('Enter the source voltage Vs.');
    expect(parseThevenin('5', '0', '1', '0', '1').error).toBe('R1 must be more than 0.');
    expect(parseThevenin('5', '1', 'x', '0', '1').error).toBe('R2 "x" is not a number.');
    expect(parseThevenin('5', '1', '1', '0', '0').values?.rl).toBe(0);
  });
});
