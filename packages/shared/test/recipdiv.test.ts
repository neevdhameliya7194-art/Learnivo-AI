import { describe, expect, it } from 'vitest';
import { RECIPDIV_EXAMPLES, RECIPDIV_SEEDS, fmtRecip, fmtRecipError, parseRecipDiv, recipRounds, recipSeed, solveRecipDiv, type RecipDivFields, type RecipSeed } from '../src/recipdiv';

const base = RECIPDIV_EXAMPLES[0]!.fields;
const run = (f: Partial<RecipDivFields>) => {
  const p = parseRecipDiv({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveRecipDiv(p.values);
};

describe('Division by Newton–Raphson', () => {
  it('100 ÷ 7: scaled to 0.875, three rounds for 24 bits', () => {
    const r = run({});
    expect([r.scaled, r.shift, r.needed]).toEqual([0.875, 3, 3]);
    expect(r.rounds[0]!.x).toBeCloseTo(48 / 17 - 28 / 17, 12);
    expect(fmtRecip(r.quotient)).toBe('14.28571429');
    expect(r.cycles).toBe(28);
  });

  it('the usual worst cases: 3 rounds for 24 bits and 4 for 53 with the straight line', () => {
    expect([recipRounds(1 / 17, 24), recipRounds(1 / 17, 53)]).toEqual([3, 4]);
    for (const seed of Object.keys(RECIPDIV_SEEDS) as RecipSeed[]) {
      let worst = 0;
      for (let i = 0; i < 20000; i++) worst = Math.max(worst, Math.abs(1 - (0.5 + i / 40000) * recipSeed(0.5 + i / 40000, seed)));
      expect(worst).toBeLessThanOrEqual(RECIPDIV_SEEDS[seed].worst + 1e-12);
      expect(worst).toBeGreaterThan(RECIPDIV_SEEDS[seed].worst * 0.6);
    }
  });

  it('random divisions follow the real iteration x(2 − dx) and reach the wanted bits', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const [dividend, divisor] = [1 + rnd() * 1000, 0.01 + rnd() * 900];
      const bits = 4 + Math.floor(rnd() * 45);
      const r = solveRecipDiv({ dividend, divisor, bits, latency: 4, seed: (['constant', 'linear', 'table'] as const)[t % 3]! });
      expect(r.scaled).toBeGreaterThanOrEqual(0.5);
      expect(r.scaled).toBeLessThan(1);
      expect(r.scaled * 2 ** r.shift).toBe(divisor);
      let x = r.rounds[0]!.x;
      for (const round of r.rounds.slice(1)) {
        x = x * (2 - r.scaled * x);
        expect(round.x).toBeCloseTo(x, 12);
      }
      const off = Math.abs(1 - (dividend * x) / 2 ** r.shift / (dividend / divisor));
      expect(off).toBeLessThanOrEqual(2 ** -bits + 1e-15);
      if (r.needed) expect(Math.abs(r.rounds[r.needed - 1]!.error)).toBeGreaterThan(2 ** -bits);
      expect(r.needed).toBeLessThanOrEqual(r.worstRounds);
    }
  });

  it('small errors are written as powers of ten', () => {
    expect([0, 0.0294, -0.25, 7.48e-7].map(fmtRecipError)).toEqual(['0', '0.0294', '−0.25', '7.5 × 10^−7']);
  });

  it('clear mistakes', () => {
    const err = (f: Partial<RecipDivFields>) => parseRecipDiv({ ...base, ...f }).error;
    expect(err({ dividend: '-1' })).toBe('The dividend is above 0 and at most 1000000.');
    expect(err({ divisor: '0' })).toBe('Division by zero has no answer. The hardware raises a flag for it.');
    expect(err({ divisor: '0.0001' })).toBe('The divisor is 0.001 to 1000000.');
    expect(err({ bits: '60' })).toBe('Ask for 4 to 53 correct bits (a whole number).');
    expect(err({ latency: '0' })).toBe('One multiplication takes 1 to 20 cycles (a whole number).');
  });
});
