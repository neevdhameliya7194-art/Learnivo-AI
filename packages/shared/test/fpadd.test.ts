import { describe, expect, it } from 'vitest';
import { parseFpAdd, showFloat, solveFpAdd } from '../src/fpadd';

const run = (a: string, b: string) => {
  const parsed = parseFpAdd(a, b);
  expect(parsed.error).toBeUndefined();
  return solveFpAdd(parsed.values!);
};

let seed = 2024;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('IEEE 754 single-precision addition', () => {
  it('adds 12.375 and −3.0625 exactly (textbook example)', () => {
    const r = run('12.375', '-3.0625');
    expect(r.a.bits).toBe('0 10000010 10001100000000000000000');
    expect(r.b.bits).toBe('1 10000000 10001000000000000000000');
    expect(r.shift).toBe(2);
    expect(r.subtract).toBe(true);
    expect(r.result.value).toBe(9.3125);
    expect(r.result.hex).toBe('0x41150000');
    expect(r.answer).toBe('12.375 + (−3.0625) = 9.3125 in single precision (0x41150000), exact.');
    expect(r.rows.map((x) => x.sig)).toEqual([
      '1.10001100000000000000000|000',
      '1.10001000000000000000000|000',
      '0.01100010000000000000000|000',
      '1.00101010000000000000000|000',
      '1.00101010000000000000000|000',
      '1.00101010000000000000000',
    ]);
  });

  it('0.1 + 0.2 rounds up to 0.300000012 (0x3E99999A)', () => {
    const r = run('0.1', '0.2');
    expect(r.a.inexact).toBe(true);
    expect(r.a.hex).toBe('0x3DCCCCCD');
    expect(`${r.guard}${r.round}${r.sticky}`).toBe('110');
    expect(r.roundedUp).toBe(true);
    expect(r.result.hex).toBe('0x3E99999A');
    expect(r.answer).toBe('0.100000001 + 0.200000003 = 0.300000012 in single precision (0x3E99999A), rounded.');
    expect(r.steps[2]).toBe('The sum carried into a second integer bit, so shift right once and add 1 to the exponent (now 2^−2); the bit shifted out joins the sticky bit.');
  });

  it('breaks ties to even: 2^24 + 1 stays 2^24, 2^24 + 3 goes up to 2^24 + 4', () => {
    const one = run('16777216', '1');
    expect(`${one.guard}${one.round}${one.sticky}`).toBe('100');
    expect(one.roundedUp).toBe(false);
    expect(one.result.value).toBe(16777216);
    expect(one.steps).toContain('Round to nearest even: GRS = 100 is exactly halfway and the last kept bit is 0 (even), so drop them (truncate).');
    const three = run('16777216', '3');
    expect(three.roundedUp).toBe(true);
    expect(three.result.value).toBe(16777220);
  });

  it('cancellation shifts left, exact cancellation gives +0, zero leaves the other number', () => {
    const r = run('1', '-0.99999994');
    expect(r.result.value).toBe(2 ** -24);
    expect(r.steps[2]).toBe('Leading bits cancelled, so shift left 24 places and take 24 from the exponent (now 2^−24).');
    expect(run('1.5', '-1.5').result.value).toBe(0);
    expect(Object.is(run('1.5', '-1.5').result.value, 0)).toBe(true);
    expect(run('-2.5', '0').answer).toBe('−2.5 + 0 = −2.5 in single precision (0xC0200000), exact.');
    expect(Object.is(run('-0', '-0').result.value, -0)).toBe(true);
  });

  it('overflows to infinity and reports underflow below the normal range', () => {
    const big = run('3e38', '3e38');
    expect(big.overflow).toBe(true);
    expect(big.result.value).toBe(Infinity);
    expect(big.answer).toBe('3.00000001 × 10^38 + 3.00000001 × 10^38 = ∞ in single precision (0x7F800000): overflow.');
    const tiny = run('1.5e-38', '-1.2e-38');
    expect(tiny.underflow).toBe(true);
    expect(tiny.result.value).toBe(Math.fround(Math.fround(1.5e-38) + Math.fround(-1.2e-38)));
  });

  it('matches the computer’s own single-precision addition on 100 000 random pairs', () => {
    for (let k = 0; k < 100000; k++) {
      const mk = () => (rnd() < 0.5 ? -1 : 1) * (1 + rnd()) * 2 ** Math.floor(rnd() * 60 - 30);
      const a = Math.fround(mk());
      const b = Math.fround(rnd() < 0.3 ? -a * (1 + (rnd() - 0.5) * 1e-6) : rnd() < 0.2 ? a * 2 ** Math.floor(rnd() * 8) : mk());
      const r = solveFpAdd({ a, b });
      expect(r.result.value).toBe(Math.fround(a + b));
      // Inexact exactly when the stored sum differs from the true sum (exact in double when the exponents are close).
      if (Math.abs(r.a.exp - r.b.exp) <= 28) expect(r.inexact).toBe(r.result.value !== a + b);
      else expect(r.inexact).toBe(true);
    }
  }, 30_000); // Brute-force check: slow on a busy laptop, so not the 5 s default.

  it('formats numbers with 9 significant figures and a proper minus sign', () => {
    expect(showFloat(-3.0625)).toBe('−3.0625');
    expect(showFloat(Math.fround(0.1))).toBe('0.100000001');
    expect(showFloat(2 ** -24)).toBe('5.96046448 × 10^−8');
    expect(showFloat(-Infinity)).toBe('−∞');
    expect(showFloat(-0)).toBe('−0');
  });

  it('explains every mistake', () => {
    expect(parseFpAdd('', '1').error).toBe('Type the first number.');
    expect(parseFpAdd('1', ' ').error).toBe('Type the second number.');
    expect(parseFpAdd('1,5', '1').error).toBe('"1,5" is not a number. Use digits, a point and an optional exponent such as 1.5e3.');
    expect(parseFpAdd('1', 'abc').error).toBe('"abc" is not a number. Use digits, a point and an optional exponent such as 1.5e3.');
    expect(parseFpAdd('4e38', '1').error).toBe('The first number is too large for single precision (largest about 3.403 × 10^38).');
    expect(parseFpAdd('1', '1e-40').error).toBe('The second number is too small: normal single-precision numbers start at about 1.175 × 10^−38.');
    expect(parseFpAdd('−2.5', '1.5e3').values).toEqual({ a: -2.5, b: 1500 });
    expect(parseFpAdd('.5', '+7.').values).toEqual({ a: 0.5, b: 7 });
  });
});
