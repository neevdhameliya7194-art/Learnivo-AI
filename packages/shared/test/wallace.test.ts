import { describe, expect, it } from 'vitest';
import { parseWallace, solveWallace, wallaceBin, wallaceCapacity, wallaceLevels } from '../src/wallace';

const run = (n: string, a: string, b: string) => {
  const p = parseWallace(n, a, b);
  if (!p.values) throw new Error(p.error);
  return solveWallace(p.values);
};

describe('Wallace tree multiplier', () => {
  it('reduces 8 partial products in 4 stages: 8 → 6 → 4 → 3 → 2', () => {
    const r = run('8', '181', '107');
    expect(r.product).toBe(19367);
    expect(r.stages.map((s) => s.rows.length)).toEqual([8, 6, 4, 3, 2]);
    expect(r.levels).toBe(4);
    expect(r.stages[1]!.note).toBe(
      'Stage 1: 8 rows in 2 groups of three, 2 passed down. 12 full adders (columns with three bits) and 4 half adders (columns with two) work in parallel: 8 rows → 6.',
    );
    expect(r.lines[3]).toBe('A carry-save array adds one partial product per level, so it needs n − 2 = 6 levels; the Wallace tree needs 4. Both end with the same 16-bit adder.');
    expect(r.lines[4]).toBe('Stages for wider multipliers: 8 bits → 4, 16 bits → 6, 24 bits → 7, 32 bits → 8, 53 bits → 9, 64 bits → 10. They grow like log₁.₅ n, not like n.');
  });

  it('textbook 4-bit case: 13 × 11 in 2 stages', () => {
    const r = run('4', '13', '11');
    expect(r.answer).toBe('13 × 11 = 143: 4 partial products reduced to two in 2 carry-save stages (5 full and 3 half adders), then one 8-bit adder.');
    expect(r.stages[0]!.rows.map((x) => wallaceBin(x.value, 0, 7))).toEqual(['00001101', '00011010', '00000000', '01101000']);
  });

  it('keeps the row sum equal to A × B at every stage, for every 4-bit pair and random 8-bit pairs', () => {
    const check = (n: number, a: number, b: number) => {
      const r = solveWallace({ bits: n, a, b });
      for (const st of r.stages) {
        expect(st.rows.reduce((t, x) => t + x.value, 0)).toBe(a * b);
        // No row has a 1 outside the columns its wires cover.
        for (const x of st.rows) expect(x.value & ~(((1 << (x.hi + 1)) - 1) ^ ((1 << x.lo) - 1))).toBe(0);
      }
      expect(r.stages.at(-1)!.rows).toHaveLength(2);
      expect(r.levels).toBe(wallaceLevels(n));
    };
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) check(4, a, b);
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let i = 0; i < 300; i++) {
      const n = 3 + Math.floor(rnd() * 6);
      check(n, Math.floor(rnd() * 2 ** n), Math.floor(rnd() * 2 ** n));
    }
  });

  it('the grouping rule matches the capacity sequence 2, 3, 4, 6, 9, 13, 19, 28, 42, 63', () => {
    expect(Array.from({ length: 10 }, (_, k) => wallaceCapacity(k))).toEqual([2, 3, 4, 6, 9, 13, 19, 28, 42, 63]);
    for (let rows = 3; rows <= 64; rows++) {
      let r = rows;
      let k = 0;
      while (r > 2) {
        r = 2 * Math.floor(r / 3) + (r % 3);
        k++;
      }
      expect(k).toBe(wallaceLevels(rows));
    }
  });

  it('counts adders that match the bits removed: each full adder removes one bit, a half adder none', () => {
    for (let n = 3; n <= 8; n++) {
      const r = solveWallace({ bits: n, a: 2 ** n - 1, b: 2 ** n - 1 });
      for (let i = 1; i < r.stages.length; i++) {
        const wires = (rows: { lo: number; hi: number }[]) => rows.reduce((t, x) => t + x.hi - x.lo + 1, 0);
        const before = wires(r.stages[i - 1]!.rows);
        const after = wires(r.stages[i]!.rows);
        // Carries off the top column are dropped (always 0), so at most that many fewer wires.
        expect(before - after).toBeGreaterThanOrEqual(r.stages[i]!.fullAdders - 2 * n);
        expect(before - after).toBeLessThanOrEqual(r.stages[i]!.fullAdders);
      }
    }
  });

  it('reads binary and rejects bad input with a reason', () => {
    expect(run('5', '0b10110', '0b111').product).toBe(22 * 7);
    expect(parseWallace('', '1', '1').error).toBe('Enter the width n in bits (3 to 8).');
    expect(parseWallace('x', '1', '1').error).toBe('"x" is not a whole number of bits.');
    expect(parseWallace('9', '1', '1').error).toBe('Use a width from 3 to 8 bits, not 9.');
    expect(parseWallace('4', '', '1').error).toBe('Enter the multiplicand A.');
    expect(parseWallace('4', '1.5', '1').error).toBe('"1.5" is not a whole number. Enter the multiplicand A in decimal, or in binary starting 0b.');
    expect(parseWallace('4', '3', '16').error).toBe('The multiplier B = 16 does not fit in 4 bits. Use 0 to 15.');
  });
});
