import { describe, expect, it } from 'vitest';
import { parseOpcodes, solveOpcodes } from '../src/opcodes';

const run = (w: number, a: number, counts: string[]) => {
  const p = parseOpcodes(String(w), String(a), counts);
  expect(p.error).toBeUndefined();
  return solveOpcodes(p.values!);
};

describe('expanding opcodes', () => {
  it('16-bit instructions, 6-bit addresses, 14 two-address: 128 one-address', () => {
    const r = run(16, 6, ['0', '14', '', '']);
    expect(r.answer).toBe('At most 128 1-address instructions.');
    expect(r.levels.map((l) => [l.addresses, l.opcodeBits, Number(l.available), Number(l.used)])).toEqual([
      [2, 4, 16, 14],
      [1, 10, 128, 128],
    ]);
    expect(r.levels[0]!.first).toBe('0000');
    expect(r.levels[0]!.last).toBe('1101');
    expect(r.levels[1]!.first).toBe('1110000000');
    expect(r.levels[1]!.last).toBe('1111111111');
  });
  it('three levels: 12-bit with 4-bit addresses', () => {
    const r = run(12, 4, ['0', '15', '14', '']);
    expect(r.answer).toBe('At most 32 0-address instructions.');
    expect(r.lines[3]).toBe('0-address: opcode 12 − 0 × 4 = 12 bits, the unused codes × 2^4 = 32 codes; all 32 can be used, codes 111111100000 to 111111111111.');
  });
  it('fits exactly, with spare codes, or not at all', () => {
    expect(run(8, 2, ['', '', '', '']).answer).toBe('At most 4 3-address instructions.');
    expect(run(8, 2, ['3', '3', '3', '4']).answer).toBe('The instructions fit exactly; no codes are left over.');
    expect(run(8, 2, ['3', '3', '3', '1']).answer).toBe('The instructions fit, with 3 0-address codes left over.');
    const bad = run(16, 6, ['0', '14', '200', '0']);
    expect(bad.fits).toBe(false);
    expect(bad.answer).toBe('Does not fit: 200 1-address instructions are asked for, but only 128 codes are left.');
  });
  it('conserves the instruction space: Σ n·2^(k·a) ≤ 2^w, and the maximum fills it', () => {
    let seed = 5;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    for (let i = 0; i < 400; i++) {
      const a = 1 + rnd(6);
      const w = 3 * a + 1 + rnd(8);
      const top = 2 ** (w - 3 * a);
      const n3 = rnd(top);
      const left2 = (top - n3) * 2 ** a;
      const n2 = rnd(left2 + 1);
      const p = parseOpcodes(String(w), String(a), [String(n3), String(n2), '', '']);
      const r = solveOpcodes(p.values!);
      const max1 = (2 ** w - n3 * 2 ** (3 * a) - n2 * 2 ** (2 * a)) / 2 ** a;
      if (n3 === 0 && n2 === 0) continue;
      expect(Number(r.levels.find((l) => l.addresses === 1)!.used)).toBe(max1);
      // Ranges never overlap: each level starts after the last code of the level above, shifted.
      for (let j = 1; j < r.levels.length; j++) {
        const up = r.levels[j - 1]!;
        const me = r.levels[j]!;
        if (up.used > 0n && me.used > 0n) expect(BigInt('0b' + me.first) >> BigInt(a)).toBeGreaterThan(BigInt('0b' + up.last));
      }
    }
  });
  it('handles 64-bit instructions exactly', () => {
    const r = run(64, 16, ['1', '', '', '']);
    expect(r.levels[1]!.used).toBe((2n ** 16n - 1n) * 2n ** 16n);
  });
});

describe('parseOpcodes errors', () => {
  const err = (w: string, a: string, c: string[]) => parseOpcodes(w, a, c).error;
  it('names every mistake', () => {
    expect(err('', '4', ['', '', '', ''])).toBe('Type the instruction length in bits.');
    expect(err('16', 'x', ['', '', '', ''])).toBe('"x" is not a whole number (the address field size in bits).');
    expect(err('65', '4', ['', '', '', ''])).toBe('Use an instruction length from 1 to 64 bits.');
    expect(err('16', '0', ['', '', '', ''])).toBe('Use an address field from 1 to 32 bits.');
    expect(err('16', '4', ['1.5', '', '', ''])).toBe('"1.5" is not a whole number (the number of 3-address instructions).');
    expect(err('16', '4', ['2', '', '3', ''])).toBe('Only the last count can be left empty: fill in the 2-address count, or leave the 1-address one empty too.');
    expect(err('16', '4', ['0', '0', '0', '0'])).toBe('Give at least one instruction type a count above 0, or leave the last one empty.');
    expect(err('12', '4', ['1', '', '', ''])).toBe('A 3-address instruction needs 3 × 4 = 12 address bits, leaving no bits for the opcode in a 12-bit instruction.');
    expect(err('12', '4', ['0', '1', '', ''])).toBeUndefined();
  });
});
