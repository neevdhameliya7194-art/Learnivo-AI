import { describe, expect, it } from 'vitest';
import { parseFpMul, solveFpMul } from '../src/fpmul';

const run = (a: string, b: string) => {
  const p = parseFpMul(a, b);
  if (!p.values) throw new Error(p.error);
  return solveFpMul(p.values);
};

describe('IEEE 754 single-precision multiplication', () => {
  it('1.5 × 2.75 = 4.125 exactly, with a normalising shift', () => {
    const r = run('1.5', '2.75');
    expect(r.biasedSum).toBe(128);
    expect(r.normShift).toBe(1);
    expect(r.result.value).toBe(4.125);
    expect(r.result.hex).toBe('0x40840000');
    expect(r.answer).toBe('1.5 × 2.75 = 4.125 exactly. Stored as 0x40840000.');
    expect(r.rows[1]).toEqual({ label: 'Exponent', value: '127 + 128 − 127 = 128', note: 'Both fields carry the bias 127, so it is subtracted once: 2^0 × 2^1 = 2^1.' });
  });

  it('signs, no normalising shift, and rounding of 0.1 × 3', () => {
    const r = run('−1.25', '1.5');
    expect(r.sign).toBe(1);
    expect(r.normShift).toBe(0);
    expect(r.result.value).toBe(-1.875);
    const t = run('0.1', '3');
    expect(t.inexact).toBe(true);
    expect(t.result.value).toBe(Math.fround(Math.fround(0.1) * 3));
    expect(t.answer).toBe('0.100000001 × 3 = 0.300000012, rounded up: the exact product needs more than 24 significant bits. Stored as 0x3E99999A. A 0.1 cannot be stored exactly; the nearest float is 0.100000001.');
  });

  it('an exact tie rounds to even', () => {
    // (1 + 2^−12)² = 1 + 2^−11 + 2^−24: the 2^−24 bit is the guard bit, with nothing after it.
    const x = String(1 + 2 ** -12);
    const r = run(x, x);
    expect([r.guard, r.round, r.sticky, r.roundedUp]).toEqual([1, 0, 0, false]);
    expect(r.rows.find((w) => w.label === 'Round')!.note).toBe('Exactly half way (guard 1, round and sticky 0): ties go to even, and the last bit is 0, so round down.');
    expect(r.result.value).toBe(1 + 2 ** -11);
  });

  it('overflow, underflow and zero', () => {
    const o = run('3e38', '2');
    expect(o.overflow).toBe(true);
    expect(o.result.value).toBe(Infinity);
    expect(o.answer).toBe('3.00000001 × 10^38 × 2 = ∞: the product is too large for single precision, so it overflows to infinity. A 3 × 10^38 cannot be stored exactly; the nearest float is 3.00000001 × 10^38.');
    const u = run('1e-30', '1e-20');
    expect(u.underflow).toBe(true);
    expect(u.answer).toContain('underflow');
    const z = run('0', '−7');
    expect(Object.is(z.result.value, -0)).toBe(true);
    expect(z.answer).toBe('0 × −7 = −0: a zero operand gives a signed zero. Stored as 0x80000000.');
  });

  it('matches the machine on 5000 random products, including near-ties and carries', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 5000; t++) {
      const mk = () => {
        const short = rnd() < 0.3; // few significant bits make ties and exact products likely
        const m = short ? 1 + Math.floor(rnd() * 4096) / 4096 : 1 + rnd();
        return (rnd() < 0.5 ? -1 : 1) * m * 2 ** Math.floor(rnd() * 60 - 30);
      };
      const a = Math.fround(mk());
      const b = Math.fround(mk());
      const r = solveFpMul({ a, b });
      expect(Object.is(r.result.value, Math.fround(a * b))).toBe(true);
      expect(r.inexact).toBe(Math.fround(a * b) !== a * b);
    }
  });

  it('clear mistakes', () => {
    expect(parseFpMul('', '2').error).toBe('Type the first number.');
    expect(parseFpMul('1', 'x').error).toBe('"x" is not a number. Use digits, a point and an optional exponent such as 1.5e3.');
    expect(parseFpMul('1e39', '2').error).toBe('The first number is too large for single precision (largest about 3.403 × 10^38).');
    expect(parseFpMul('2', '1e-40').error).toBe('The second number is too small: normal single-precision numbers start at about 1.175 × 10^−38.');
  });
});
