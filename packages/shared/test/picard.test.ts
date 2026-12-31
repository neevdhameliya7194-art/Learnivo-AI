import { describe, expect, it } from 'vitest';
import { PICARD_EXAMPLES, parsePicard, picardNumber, picardValue, solvePicard, type PicardFields } from '../src/picard';

const base = PICARD_EXAMPLES[0]!.fields;
const run = (t: Partial<PicardFields>) => {
  const p = parsePicard({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solvePicard(p.values);
};

describe('Picard’s method', () => {
  it('y′ = x + y from y(0) = 1, the textbook example', () => {
    const r = run({});
    expect(r.rows.map((x) => x.text)).toEqual(['1', '1 + x + 1/2·x²', '1 + x + x² + 1/6·x³', '1 + x + x² + 1/3·x³ + 1/24·x⁴', '1 + x + x² + 1/3·x³ + 1/12·x⁴ + 1/120·x⁵']);
    expect(r.exact).toBeCloseTo(2 * Math.E - 2, 9);
    expect(r.answer).toBe('After 4 rounds, y(1) ≈ 3.425. The true value is 3.4366.');
  });

  it('y′ = y builds the series of eˣ one term at a time', () => {
    const r = run(PICARD_EXAMPLES[1]!.fields);
    let factorial = 1;
    r.rows.at(-1)!.poly.forEach((k, i) => {
      factorial *= i || 1;
      expect([k.n, k.d]).toEqual([BigInt(1), BigInt(factorial)]);
    });
    expect(r.rows.map((x) => x.settled)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('y′ = x² + y² and y′ = 1 + y²', () => {
    expect(run(PICARD_EXAMPLES[2]!.fields).rows[3]!.text).toBe('1/3·x³ + 1/63·x⁷ + 2/2079·x¹¹ + 1/59535·x¹⁵');
    const tan = run(PICARD_EXAMPLES[3]!.fields);
    expect(tan.exact).toBeCloseTo(Math.tan(1.2), 8);
    // The first terms of tan x: x + x³/3 + 2x⁵/15 + 17x⁷/315.
    expect(tan.rows[4]!.text.startsWith('x + 1/3·x³ + 2/15·x⁵ + 17/315·x⁷')).toBe(true);
    expect(run({ f: '1+y^2', y0: '0', at: '2' }).answer).toBe('After 4 rounds, y(2) ≈ 31.202. The true solution runs away to infinity before this point.');
  });

  it('every round is the integral of the round before, checked by numerical integration', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const w = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let k = 0; k < 60; k++) {
      const shape = Array.from({ length: w(1, 4) }, () => ({ c: w(1, 4) * (rnd() < 0.5 ? -1 : 1), a: w(0, 3), b: w(0, 2) }));
      const text = shape.map((t) => `${t.c < 0 ? '-' : '+'}${Math.abs(t.c)}/2${t.a ? `x^${t.a}` : ''}${t.b ? `y^${t.b}` : ''}`).join('');
      const x0 = w(-2, 2) / 2;
      const r = run({ f: text, x0: String(x0), y0: String(w(-2, 2) / 4), at: String(x0 + 0.5), rounds: '3' });
      const f = (x: number, y: number) => shape.reduce((s, t) => s + (t.c / 2) * x ** t.a * y ** t.b, 0);
      for (let i = 1; i < r.rows.length; i++) {
        const before = (u: number) => f(x0 + u, picardValue(r.rows[i - 1]!.poly, u));
        const n = 200;
        const h = 0.5 / n;
        let sum = before(0) + before(0.5);
        for (let j = 1; j < n; j++) sum += (j % 2 ? 4 : 2) * before(j * h);
        expect(r.rows[i]!.value).toBeCloseTo(picardNumber(r.input.y0) + (sum * h) / 3, 6);
        // Each round settles at least one more term, until nothing changes at all.
        expect(r.rows[i]!.done || r.rows[i]!.settled > i).toBe(true);
        if (r.rows[i]!.done && r.exact !== null) expect(r.rows[i]!.value).toBeCloseTo(r.exact, 8);
      }
    }
  });

  it('stops changing when the exact solution is reached', () => {
    const r = run({ f: '2x', y0: '1', rounds: '2' });
    expect(r.rows.map((x) => [x.text, x.done])).toEqual([['1', false], ['1 + x²', true], ['1 + x²', true]]);
    expect(run({ f: 'y', y0: '0' }).rows[0]!.done).toBe(true);
  });

  it('starts away from zero and with fractions', () => {
    const r = run({ f: 'x', x0: '1/2', y0: '-0.5', at: '2', rounds: '1' });
    expect(r.rows[1]!.text).toBe('−1/2 + 1/2·(x − 1/2) + 1/2·(x − 1/2)²');
    expect(r.rows[1]!.value).toBeCloseTo(-0.5 + (4 - 0.25) / 2, 12);
    expect(run({ f: 'x', x0: '-1', y0: '0', rounds: '1' }).rows[1]!.text).toBe('−(x + 1) + 1/2·(x + 1)²');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<PicardFields>) => parsePicard({ ...base, ...t }).error;
    expect(bad({ f: '' })).toBe('Type f(x, y), such as x + y or 1 + y^2.');
    expect(bad({ f: 'x + + y' })).toBe('Check the plus and minus signs in f(x, y).');
    expect(bad({ f: '1+x+y+x^2+y^2+xy' })).toBe('Use at most 5 terms in f(x, y).');
    expect(bad({ f: 'sin(x)' })).toBe('"sin(x)" is not a term such as 3, 2x, y^2 or x y.');
    expect(bad({ f: '123456x' })).toBe('The number in "123456x" is too long or not a number.');
    expect(bad({ f: 'y^3' })).toBe('Use powers of x up to 3 and of y up to 2.');
    expect(bad({ x0: 'a' })).toBe('The starting x and y are numbers from −100 to 100, such as 0.5 or 1/3.');
    expect(bad({ at: '0' })).toBe('Choose a point other than the start, at most 5 away from it.');
    expect(bad({ rounds: '6' })).toBe('Use 1 to 5 rounds (a whole number).');
    expect(bad({ f: 'y^2', rounds: '5' })).toBe('With y² in f(x, y) use at most 4 rounds: the polynomials grow very long.');
  });
});
