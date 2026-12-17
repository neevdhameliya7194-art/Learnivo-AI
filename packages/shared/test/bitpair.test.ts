import { describe, expect, it } from 'vitest';
import { bitPairPattern, parseBitPair, solveBitPair } from '../src/bitpair';

const run = (m: string, q: string, b: string) => {
  const p = parseBitPair(m, q, b);
  if (!p.values) throw new Error(p.error);
  return solveBitPair(p.values);
};

describe('Bit-pair recoding (radix-4 Booth)', () => {
  it('13 × −6 in 6 bits: textbook recoding', () => {
    const r = run('13', '-6', '6');
    expect(r.qBits).toBe('111010');
    expect(r.rows.map((x) => [x.group, x.digit])).toEqual([
      ['100', -2],
      ['101', -1],
      ['111', 0],
    ]);
    expect(r.rows[0]!.note).toBe('Bits q1 q0 q₋₁ = 100: digit −2·1 + 0 + 0 = −2, so add −2M = −26.');
    expect(r.rows[1]!.note).toBe('Bits q3 q2 q1 = 101: digit −2·1 + 0 + 1 = −1, so add −M shifted 2 places left = −52.');
    expect(r.rows[0]!.binary).toBe('111111100110');
    expect(r.product).toBe(-78);
    expect(r.productBits).toBe('111110110010');
    expect(r.answer).toBe('13 × −6 = −78. The multiplier recodes to the digits 0, −1, −2 (most significant first): 2 nonzero partial products, against 3 in radix-2 Booth.');
  });

  it('the digits rebuild Q, the partial products add up to M·Q, and pairs never need more additions', () => {
    for (const bits of [4, 6, 8]) {
      const lo = -(2 ** (bits - 1));
      for (let m = lo; m < -lo; m += bits === 8 ? 7 : 1) {
        for (let q = lo; q < -lo; q++) {
          const r = solveBitPair({ m, q, bits });
          expect(r.rows.reduce((s, x) => s + x.digit * 4 ** x.i, 0)).toBe(q);
          expect(r.booth2.reduce((s, d, k) => s + d * 2 ** k, 0)).toBe(q);
          const sum = r.rows.reduce((s, x) => s + parseInt(x.binary, 2), 0) % 2 ** (2 * bits);
          expect(sum.toString(2).padStart(2 * bits, '0')).toBe(r.productBits);
          expect(r.product).toBe(m * q);
          expect(r.nonzero).toBeLessThanOrEqual(bits / 2);
          for (const x of r.rows) expect([-2, -1, 0, 1, 2]).toContain(x.digit);
        }
      }
    }
  }, 20_000); // Exhaustive: about 1 s alone, but over 5 s when the whole suite runs in parallel.

  it('extremes and patterns', () => {
    expect(bitPairPattern(-1, 4)).toBe('1111');
    const r = run('-8', '-8', '4');
    expect(r.product).toBe(64);
    expect(r.rows.map((x) => x.digit)).toEqual([0, -2]);
    expect(run('5', '0', '8').answer).toBe('5 × 0 = 0. The multiplier recodes to the digits 0, 0, 0, 0 (most significant first): 0 nonzero partial products, against 0 in radix-2 Booth.');
    // 0101…: radix-2 Booth needs a digit at every bit, bit pairs need one per pair.
    const alt = run('3', '85', '8');
    expect([alt.nonzero, alt.nonzeroBooth2]).toEqual([4, 8]);
  });

  it('clear mistakes', () => {
    expect(parseBitPair('1', '1', '5').error).toBe('Use an even number of bits from 4 to 16.');
    expect(parseBitPair('1', '1', '18').error).toBe('Use an even number of bits from 4 to 16.');
    expect(parseBitPair('', '1', '8').error).toBe('Type the multiplicand.');
    expect(parseBitPair('2.5', '1', '8').error).toBe('The multiplicand must be a whole number, such as 13 or −6.');
    expect(parseBitPair('1', '200', '8').error).toBe('With 8 bits the multiplier must be from −128 to 127.');
    expect(parseBitPair('−128', '−128', '8').values).toEqual({ m: -128, q: -128, bits: 8 });
  });
});
