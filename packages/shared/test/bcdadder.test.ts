import { describe, expect, it } from 'vitest';
import { bcdNibble, parseBcdAdder, solveBcdAdder } from '../src/bcdadder';

const run = (...a: Parameters<typeof parseBcdAdder>) => {
  const p = parseBcdAdder(...a);
  if (!p.values) throw new Error(p.error);
  return solveBcdAdder(p.values);
};

describe('BCD adder', () => {
  it('Mano-style digit stages: 8 + 9 = 17 has K = 1, 7 + 6 = 13 has Z8·Z4', () => {
    const r = run('8', '9', '0');
    expect(r.stages[0]).toMatchObject({ raw: 17, k: 1, z: [0, 0, 0, 1], correct: 1, digit: 7, cout: 1 });
    expect(r.sum).toBe('17');
    const s = run('7', '6', '0');
    expect(s.stages[0]).toMatchObject({ raw: 13, k: 0, z: [1, 1, 0, 1], correct: 1, digit: 3 });
    expect(s.stages[0]!.note).toBe('units: 7 + 6 = 13, binary 01101. Z8·Z4 = 1, so C = 1: add 0110 to get 0011 (3) and carry 1.');
    expect(run('4', '5', '0').stages[0]!.correct).toBe(0);
    expect(run('5', '5', '0').stages[0]!.note).toBe('units: 5 + 5 = 10, binary 01010. Z8·Z2 = 1, so C = 1: add 0110 to get 0000 (0) and carry 1.');
    expect(run('9', '5', '0').stages[0]!.note).toContain('binary 01110. Z8·Z4 = 1 and Z8·Z2 = 1, so C = 1');
  });

  it('a three-digit sum with every stage corrected', () => {
    const r = run('478', '356', '0');
    expect(r.sum).toBe('834');
    expect(r.stages.map((x) => [x.raw, x.correct])).toEqual([
      [14, 1],
      [13, 1],
      [8, 0],
    ]);
    expect(r.answer).toBe('478 + 356 = 834. In BCD: 0100 0111 1000 + 0011 0101 0110 = 1000 0011 0100. 2 of 3 digit stages needed the +0110 correction.');
    const big = run('999', '1', '0');
    expect(big.sum).toBe('1000');
    expect(big.answer).toBe('999 + 1 = 1000. In BCD: 1001 1001 1001 + 0000 0000 0001 = 0001 0000 0000 0000. 3 of 3 digit stages needed the +0110 correction, and the last carry becomes a new digit 1.');
  });

  it('matches ordinary addition and the correction rule raw > 9, for all digit pairs and random numbers', () => {
    for (let a = 0; a <= 9; a++)
      for (let b = 0; b <= 9; b++)
        for (const c of [0, 1]) {
          const st = solveBcdAdder({ a: String(a), b: String(b), carryIn: c }).stages[0]!;
          expect(st.correct).toBe(a + b + c > 9 ? 1 : 0);
          expect(st.digit).toBe((a + b + c) % 10);
        }
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const a = Math.floor(rnd() * 1e6);
      const b = Math.floor(rnd() * 1e4);
      const c = rnd() < 0.5 ? 0 : 1;
      expect(run(String(a), String(b), String(c)).sum).toBe(String(a + b + c));
    }
    expect(bcdNibble(9)).toBe('1001');
  });

  it('clear mistakes', () => {
    expect(parseBcdAdder('', '3', '0').error).toBe('Type the decimal number A, such as 478.');
    expect(parseBcdAdder('12', '3a', '0').error).toBe('B must be a whole decimal number (digits 0 to 9 only).');
    expect(parseBcdAdder('1234567', '3', '0').error).toBe('A may have at most 6 digits.');
    expect(parseBcdAdder('12', '3', '2').error).toBe('The carry into the units stage is 0 or 1.');
    expect(parseBcdAdder('007', '3', '').values).toEqual({ a: '7', b: '3', carryIn: 0 });
  });
});
