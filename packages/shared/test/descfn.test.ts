import { describe, expect, it } from 'vitest';
import { dfElement, dfGain, dfPlant, parseDf, showDf, solveDf, type DfKind } from '../src/descfn';

const text = { kind: 'relay' as DfKind, m: '1', d: '0.1', k: '10', t1: '1', t2: '0.5', start: '1' };
const run = (o: Partial<typeof text> = {}) => {
  const p = parseDf({ ...text, ...o });
  if (!p.values) throw new Error(p.error);
  return solveDf(p.values);
};

describe('Describing functions', () => {
  it('N(X) is the fundamental of the output, checked by integration', () => {
    for (const kind of ['relay', 'dead', 'sat'] as const)
      for (const x of [0.5, 1, 1.3, 2, 5, 40]) {
        let sum = 0;
        const n = 200000;
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5) * 2 * Math.PI) / n;
          sum += dfElement(kind, 3, 1, x * Math.sin(a)) * Math.sin(a);
        }
        expect(dfGain(kind, 3, 1, x)).toBeCloseTo((2 * sum) / n / x, 3);
      }
  });

  it('ideal relay by hand', () => {
    const r = run();
    // ω = √2, |G| = 10·0.5/1.5 = 3.333, X = 4·3.333/π = 4.244
    expect(r.w).toBeCloseTo(Math.SQRT2, 12);
    expect(r.gain).toBeCloseTo(10 / 3, 12);
    expect(r.cycles).toEqual([{ x: expect.closeTo(4.2441, 3), stable: true }]);
    expect(dfPlant(r.input, r.w).re).toBeCloseTo(-r.gain, 10);
    expect(dfPlant(r.input, r.w).im).toBeCloseTo(0, 10);
  });

  it('every limit cycle fulfils N·|G| = 1, and the simulation comes close', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let found = 0;
    for (let i = 0; i < 60; i++) {
      const kind = (['relay', 'dead', 'sat'] as const)[i % 3]!;
      const t1 = 0.2 + rnd();
      const base = { kind, m: 0.5 + rnd() * 3, d: 0.1 + rnd() * 0.5, k: 1 + rnd() * 20, t1, t2: t1 * (0.4 + rnd()), start: 1 };
      const r = solveDf(base);
      for (const c of r.cycles) expect(dfGain(kind, base.m, base.d, c.x) * r.gain).toBeCloseTo(1, 8);
      const steady = r.cycles.find((c) => c.stable);
      if (!steady) continue;
      const near = solveDf({ ...base, start: steady.x });
      // Leave out the cases close to the point where the cycle disappears; there the settling takes very long.
      if (kind === 'sat' && (base.m / base.d) * r.gain < 1.5) continue;
      if (kind === 'dead' && (4 * base.m * r.gain) / (Math.PI * base.d) < 2.5) continue;
      found++;
      expect(Math.abs(near.simX / steady.x - 1)).toBeLessThan(0.1);
      expect(Math.abs(near.simW! / r.w - 1)).toBeLessThan(0.06);
    }
    expect(found).toBeGreaterThan(30);
  }, 30_000);

  it('dead zone: small swings die, larger ones settle on the outer cycle', () => {
    const o = { kind: 'dead' as const, d: '1', k: '3' };
    const big = run({ ...o, m: '2', start: '3' });
    expect(big.cycles.map((c) => c.stable)).toEqual([false, true]);
    expect(big.cycles[0]!.x).toBeLessThan(big.cycles[1]!.x);
    expect(big.simX).toBeGreaterThan(1.5);
    expect(run({ ...o, m: '2', start: '0.9' }).rest).toBeCloseTo(0.9, 9);
    expect(run({ ...o, m: '2', start: '1.05' }).simX).toBeLessThan(1);
    expect(big.rest).toBeNull();
    expect(run({ ...o, m: '0.5' }).cycles).toEqual([]);
  });

  it('saturation: linear and stable below the critical gain', () => {
    // Critical gain of the plant: K = 1/T1 + 1/T2 = 3; slope M/d = 1.
    const low = run({ kind: 'sat', m: '1', d: '1', k: '2' });
    expect(low.answer).toBe('No limit cycle is expected: swings die out.');
    expect(low.simX).toBeLessThan(0.05);
    expect(run({ kind: 'sat', m: '1', d: '1', k: '3.1' }).cycles[0]!.x).toBeGreaterThan(1);
    expect(showDf(-0.5)).toBe('−0.5');
  });

  it('clear mistakes', () => {
    const e = (o: Partial<typeof text>) => parseDf({ ...text, ...o }).error;
    expect(e({ m: '0' })).toBe('The output level M must be 0.01 to 1000.');
    expect(e({ kind: 'dead', d: '0' })).toBe('The dead zone must be 0.001 to 1000.');
    expect(e({ kind: 'sat', d: '0' })).toBe('The linear range must be 0.001 to 1000.');
    expect(e({ d: 'x' })).toBeUndefined();
    expect(e({ k: 'x' })).toBe('The gain K must be 0.01 to 1000.');
    expect(e({ t1: '0' })).toBe('The time constants must be 0.001 to 100 s.');
    expect(e({ t1: '100', t2: '0.5' })).toBe('One time constant may be at most 100 times the other.');
    expect(e({ start: '0' })).toBe('The start value must not be 0 and lie between −10000 and 10000.');
  });
});
