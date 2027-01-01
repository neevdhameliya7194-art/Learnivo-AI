import { describe, expect, it } from 'vitest';
import { ZORDER_EXAMPLES, mortonCell, mortonKey, parseZorder, solveZorder } from '../src/zorder';

const run = (bits: number, t: { cell: string; xs: string; ys: string }) => {
  const p = parseZorder(bits, t);
  if (!p.values) throw new Error(p.error);
  return solveZorder(p.values);
};

describe('Z-order index', () => {
  it('interleaves the bits, y first', () => {
    const r = run(3, { cell: '5 3', xs: '4 7', ys: '0 3' });
    expect(r).toMatchObject({ xBits: '101', yBits: '011', zBits: '011011', z: 27 });
    expect(r.answer).toBe('Cell (5, 3) has key 27. The window’s 16 cells form 1 run of keys between 16 and 31.');
    expect(r).toMatchObject({ extra: 0, zPages: 4, rowPages: 4 });
  });

  it('the first 16 keys walk four small Zs', () => {
    expect(Array.from({ length: 8 }, (_, z) => mortonCell(z, 2)).map((c) => `${c.x}${c.y}`)).toEqual(['00', '10', '01', '11', '20', '30', '21', '31']);
  });

  it('every cell has its own key and the key gives the cell back', () => {
    for (const bits of [1, 2, 3, 4]) {
      const side = 2 ** bits;
      const seen = new Set<number>();
      for (let x = 0; x < side; x++)
        for (let y = 0; y < side; y++) {
          const z = mortonKey(x, y, bits);
          // Independent: build the key from strings.
          const [a, b] = [x, y].map((v) => v.toString(2).padStart(bits, '0')) as [string, string];
          expect(z).toBe(parseInt([...b].map((c, i) => c + a[i]!).join(''), 2));
          expect(mortonCell(z, bits)).toEqual({ x, y });
          seen.add(z);
        }
      expect(seen.size).toBe(side * side);
    }
  });

  it('runs cover exactly the window for every window of an 8 × 8 map', () => {
    for (let x1 = 0; x1 < 8; x1++)
      for (let x2 = x1; x2 < 8; x2++)
        for (let y1 = 0; y1 < 8; y1++)
          for (let y2 = y1; y2 < 8; y2++) {
            const r = solveZorder({ bits: 3, x: 0, y: 0, x1, x2, y1, y2 });
            const keys = r.runs.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
            const inside = Array.from({ length: 64 }, (_, z) => z).filter((z) => {
              const c = mortonCell(z, 3);
              return c.x >= x1 && c.x <= x2 && c.y >= y1 && c.y <= y2;
            });
            if (keys.join() !== inside.join()) throw new Error(`${x1} ${x2} ${y1} ${y2}`);
            if (inside[0] !== r.zMin || inside.at(-1) !== r.zMax || r.extra !== r.zMax - r.zMin + 1 - inside.length) throw new Error('range');
            if (r.runs.some(([a], i) => i > 0 && a <= r.runs[i - 1]![1] + 1)) throw new Error('runs not maximal');
            if (r.rowRuns.length !== (x1 === 0 && x2 === 7 ? 1 : y2 - y1 + 1)) throw new Error('row runs');
          }
  });

  it('the examples show both sides: a square suits the Z curve and one long row does not', () => {
    const [sq, awk, row, block] = ZORDER_EXAMPLES.map((e) => run(e.bits, e));
    expect(sq!.runs).toEqual([[16, 31]]);
    expect(awk!.runs.length).toBeGreaterThan(3);
    expect(row!.rowPages).toBeLessThan(row!.zPages);
    expect(block!.runs).toHaveLength(1);
    expect(block!.rowRuns).toHaveLength(4);
  });

  it('clear mistakes', () => {
    const ok = { cell: '1 1', xs: '0 1', ys: '0 1' };
    expect(parseZorder(3, { ...ok, cell: '8 1' }).error).toBe('The cell is two whole numbers, x then y, from 0 to 7.');
    expect(parseZorder(3, { ...ok, xs: '1' }).error).toBe('Each side of the window is two whole numbers from 0 to 7, such as 1 3.');
    expect(parseZorder(3, { ...ok, ys: '5 2' }).error).toBe('Give the smaller number of the window first.');
  });
});
