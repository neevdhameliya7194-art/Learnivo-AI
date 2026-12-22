import { describe, expect, it } from 'vitest';
import { mex, nimGrundy, parseNim, solveNim } from '../src/nim';

const run = (h: string, t = 'any') => {
  const p = parseNim(h, t);
  if (!p.values) throw new Error(p.error);
  return solveNim(p.values);
};

describe('Nim and Grundy numbers', () => {
  it('the classic 3, 4, 5: XOR 2, and the only winning move takes 2 from the heap of 3', () => {
    const r = run('3 4 5');
    expect(r.xor).toBe(2);
    expect(r.winning).toEqual([{ heap: 0, take: 2 }]);
    expect(r.lines[1]).toBe('XOR in binary: 011 ⊕ 100 ⊕ 101 = 010 = 2.');
    expect(r.answer).toBe('The XOR of the Grundy numbers is 2, so the first player wins with best play.');
    expect(r.steps[1]!.note).toBe('A takes 2 from heap 1, leaving 1, 4, 5. The XOR is 0 again.');
    expect(run('1 2 3').answer).toBe('The XOR of the Grundy numbers is 0, so the second player wins with best play.');
  });

  it('subtraction games: taking 1 to 3 has period 4, and taking 1, 3 or 4 has period 7', () => {
    expect(mex([0, 1, 3])).toBe(2);
    expect(mex([])).toBe(0);
    expect(nimGrundy(12, [1, 2, 3])).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0]);
    expect(nimGrundy(13, [1, 3, 4])).toEqual([0, 1, 0, 1, 2, 3, 2, 0, 1, 0, 1, 2, 3, 2]);
    // The 21-counter game: leave a multiple of 4.
    expect(run('21', '1 2 3').winning).toEqual([{ heap: 0, take: 1 }]);
  });

  it('agrees with a full search of the game tree', () => {
    const memo = new Map<string, boolean>();
    const wins = (h: number[], takes: number[] | null): boolean => {
      const key = `${[...h].sort().join()}|${takes}`;
      const known = memo.get(key);
      if (known !== undefined) return known;
      const out = h.some((v, i) => Array.from({ length: v }, (_, k) => k + 1).some((t) => (!takes || takes.includes(t)) && !wins(h.map((q, j) => (j === i ? q - t : q)), takes)));
      memo.set(key, out);
      return out;
    };
    for (const takes of [null, [1, 2, 3], [1, 3, 4], [2, 5], [2, 3]]) {
      for (let a = 0; a <= 7; a++) for (let b = 0; b <= 7; b++) for (let c = 0; c <= 6; c++) {
        if (a + b + c === 0) continue;
        const heaps = [a, b, c];
        const r = solveNim({ heaps, takes });
        expect(r.xor !== 0).toBe(wins(heaps, takes));
        const good = heaps.flatMap((v, heap) => Array.from({ length: v }, (_, k) => k + 1).filter((t) => (!takes || takes.includes(t)) && !wins(heaps.map((q, j) => (j === heap ? q - t : q)), takes)).map((take) => ({ heap, take })));
        expect(r.winning).toEqual(good);
        // The game that is played out is legal and won by the predicted player.
        const moves = r.steps.length - 1;
        expect(moves % 2 === 1).toBe(r.xor !== 0);
        r.steps.slice(1).forEach((s, i) => {
          const before = r.steps[i]!.heaps;
          expect(before[s.move!.heap]! - s.move!.take).toBe(s.heaps[s.move!.heap]);
          if (takes) expect(takes).toContain(s.move!.take);
        });
      }
    }
  });

  it('a position with no legal move at all is lost at once', () => {
    const r = run('1 1', '2');
    expect(r.steps).toHaveLength(1);
    expect(r.xor).toBe(0);
  });

  it('explains every mistake', () => {
    expect(parseNim('', 'any').error).toBe('Give 1 to 6 heaps, such as 3 4 5.');
    expect(parseNim('3 x', '').error).toBe('"x" is not a heap size. Use whole numbers from 0 to 31.');
    expect(parseNim('0 0', '').error).toBe('Every heap is empty, so the game is already over.');
    expect(parseNim('3', '0 1').error).toBe('"0" cannot be taken. Use whole numbers from 1 to 31, or write any.');
    expect(parseNim('3', '1 2 3 4 5 6 7 8 9').error).toBe('List at most 8 numbers that may be taken, or write any.');
  });
});
