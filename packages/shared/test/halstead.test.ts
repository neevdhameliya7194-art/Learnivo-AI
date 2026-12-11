import { describe, expect, it } from 'vitest';
import { parseHalstead, showHalstead, solveHalstead } from '../src/halstead';

const run = (...a: Parameters<typeof parseHalstead>) => {
  const p = parseHalstead(...a);
  if (!p.values) throw new Error(p.error);
  return solveHalstead(p.values);
};

describe('Halstead metrics', () => {
  it('textbook counts n1 = 14, n2 = 10, N1 = 53, N2 = 38', () => {
    const r = run('14', '10', '53', '38');
    expect(r.vocabulary).toBe(24);
    expect(r.length).toBe(91);
    expect(r.volume).toBeCloseTo(91 * Math.log2(24), 9);
    expect(r.volume).toBeCloseTo(417.23, 2);
    expect(r.difficulty).toBeCloseTo(26.6, 9);
    expect(r.effort).toBeCloseTo(26.6 * 91 * Math.log2(24), 9);
    expect(r.effort).toBeCloseTo(11098.36, 1);
    expect(r.estLength).toBeCloseTo(14 * Math.log2(14) + 10 * Math.log2(10), 9);
    expect(r.time).toBeCloseTo(r.effort / 18, 9);
    expect(r.bugs).toBeCloseTo(r.volume / 3000, 12);
    expect(r.level * r.difficulty).toBeCloseTo(1, 12);
    expect(r.answer).toBe('V = 417.2 bits, D = 26.6, E = 11,098');
    expect(r.lines.find((l) => l.id === 'time')!.text).toBe('Time to program: T = E/18 = 616.6 seconds, about 10.28 minutes');
  });

  it('agrees with the definitions on random counts, and volume grows with length', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n1 = 1 + Math.floor(rnd() * 40);
      const n2 = 1 + Math.floor(rnd() * 80);
      const N1 = n1 + Math.floor(rnd() * 500);
      const N2 = n2 + Math.floor(rnd() * 500);
      const r = solveHalstead({ n1, n2, bigN1: N1, bigN2: N2 });
      // Volume in bits: each of the N tokens is chosen from n symbols.
      let bits = 0;
      for (let k = 0; k < N1 + N2; k++) bits += Math.log(n1 + n2) / Math.LN2;
      expect(r.volume).toBeCloseTo(bits, 6);
      expect(r.effort).toBeCloseTo((n1 * N2 * r.volume) / (2 * n2), 6);
      const longer = solveHalstead({ n1, n2, bigN1: N1 + 1, bigN2: N2 });
      expect(longer.volume).toBeGreaterThan(r.volume);
    }
  });

  it('a one-operator program has estimated length from operands only', () => {
    const r = run('1', '4', '3', '6');
    expect(r.estLength).toBeCloseTo(8, 12);
    expect(r.difficulty).toBeCloseTo(0.75, 12);
  });

  it('formats numbers', () => {
    expect(showHalstead(11098.2)).toBe('11,098');
    expect(showHalstead(0.13907)).toBe('0.1391');
    expect(showHalstead(-2.5)).toBe('−2.5');
    expect(showHalstead(0)).toBe('0');
  });

  it('clear mistakes', () => {
    expect(parseHalstead('', '1', '1', '1').error).toBe('Type the number of distinct operators, n1.');
    expect(parseHalstead('1', '', '1', '1').error).toBe('Type the number of distinct operands, n2.');
    expect(parseHalstead('1', '1', '', '1').error).toBe('Type the total number of operators, N1.');
    expect(parseHalstead('1', '1', '1', ' ').error).toBe('Type the total number of operands, N2.');
    expect(parseHalstead('2.5', '1', '1', '1').error).toBe('n1: "2.5" is not a whole number.');
    expect(parseHalstead('1', '1', '2000000', '1').error).toBe('N1 is too large: use 1,000,000 or less.');
    expect(parseHalstead('0', '1', '1', '1').error).toBe('A program has at least 1 distinct operator (n1 ≥ 1).');
    expect(parseHalstead('1', '0', '1', '1').error).toBe('A program has at least 1 distinct operand (n2 ≥ 1).');
    expect(parseHalstead('5', '1', '4', '1').error).toBe('N1 cannot be less than n1: each distinct operator is used at least once.');
    expect(parseHalstead('1', '5', '1', '4').error).toBe('N2 cannot be less than n2: each distinct operand is used at least once.');
    expect(parseHalstead('1,000', '2', '1,500', '2').values).toEqual({ n1: 1000, n2: 2, bigN1: 1500, bigN2: 2 });
  });
});
