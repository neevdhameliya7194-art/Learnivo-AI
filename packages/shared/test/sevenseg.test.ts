import { describe, expect, it } from 'vitest';
import { parseSevenSeg, sevenSegDigit, solveSevenSeg, SEVENSEG_NAMES, type SevenSegInput } from '../src/sevenseg';

const STD: SevenSegInput = { tail6: true, tail7: false, tail9: true, activeLow: false, dontCares: true, code: 6 };

/** All minimal SOP costs (fewest terms, then fewest literals) by brute force over every cover. */
function bruteLiterals(on: number[], dc: number[]): number {
  // Every product term over 4 variables: each variable 0, 1 or absent.
  const terms: { cells: number[]; lits: number }[] = [];
  for (let t = 0; t < 81; t++) {
    const pat = [0, 1, 2, 3].map((i) => Math.floor(t / 3 ** i) % 3);
    const cells: number[] = [];
    for (let v = 0; v < 16; v++) if (pat.every((p, i) => p === 2 || ((v >> (3 - i)) & 1) === p)) cells.push(v);
    if (cells.every((c) => on.includes(c) || dc.includes(c))) terms.push({ cells, lits: pat.filter((p) => p !== 2).length });
  }
  // Keep only maximal terms (prime implicants).
  const primes = terms.filter((a) => !terms.some((b) => b !== a && b.cells.length > a.cells.length && a.cells.every((c) => b.cells.includes(c))));
  let best = [Infinity, Infinity];
  const n = primes.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const pick = primes.filter((_, i) => (mask >> i) & 1);
    if (pick.length > best[0]!) continue;
    if (!on.every((m) => pick.some((p) => p.cells.includes(m)))) continue;
    const lits = pick.reduce((s, p) => s + p.lits, 0);
    if (pick.length < best[0]! || lits < best[1]!) best = [pick.length, lits];
  }
  return best[1]!;
}

describe('seven-segment decoder', () => {
  it('the textbook common-cathode decoder with don’t-cares: 42 literals', () => {
    const r = solveSevenSeg(STD);
    const lits = Object.fromEntries(r.segs.map((s) => [s.seg, s.literals]));
    expect(lits).toEqual({ a: 6, b: 5, c: 3, d: 10, e: 4, f: 7, g: 7 });
    expect(r.segs[2]!.sop).toBe("C' + D + B");
    expect(r.segs[4]!.sop).toBe("B'D' + CD'");
    expect(r.totalLiterals).toBe(42);
    expect(r.answer).toBe('7 output equations with 42 literals in all. Code 0110 shows 6: segments a c d e f g.');
  });

  it('every output gives the right segments for 0 to 9, in all 32 option sets', () => {
    for (let k = 0; k < 32; k++) {
      const opts = { tail6: !!(k & 1), tail7: !!(k & 2), tail9: !!(k & 4), activeLow: !!(k & 8), dontCares: !!(k & 16) };
      for (let code = 0; code < 16; code++) {
        const r = solveSevenSeg({ ...opts, code });
        if (code <= 9) {
          expect(r.shown).toEqual(sevenSegDigit(code, opts));
          expect(r.shownDigit).toBe(code);
        } else if (!opts.dontCares) expect(r.shown).toEqual([]);
        if (code === 0) {
          for (const s of r.segs) {
            const on = s.minterms;
            expect(s.literals).toBe(bruteLiterals(on, s.dontCares));
            for (let v = 0; v < 16; v++) if (!s.dontCares.includes(v)) expect(s.outputs[v]).toBe(on.includes(v) ? 1 : 0);
          }
        }
      }
    }
  });

  it('active-low outputs are minimised from the dark digits, and invalid codes show garbage', () => {
    const r = solveSevenSeg({ ...STD, activeLow: true, code: 2 });
    expect(r.segs[2]!.minterms).toEqual([2]);
    expect(r.segs[2]!.sop).toBe("B'CD'");
    expect(r.lines[2]).toBe("c' = Σm(2) + d(10, 11, 12, 13, 14, 15) = B'CD'  [3 literals]");
    const g = solveSevenSeg({ ...STD, code: 15 });
    expect(g.shown.length).toBeGreaterThan(0);
    expect(g.answer).toContain('Code 1111 is not BCD; this circuit lights');
    const blank = solveSevenSeg({ ...STD, dontCares: false, code: 12 });
    expect(blank.answer).toContain('Code 1100 is not BCD and the display stays blank.');
    expect(SEVENSEG_NAMES).toHaveLength(7);
  });

  it('reads codes and explains mistakes', () => {
    expect(parseSevenSeg('0110').values).toBe(6);
    expect(parseSevenSeg(' 9 ').values).toBe(9);
    expect(parseSevenSeg('15').values).toBe(15);
    expect(parseSevenSeg('').error).toBe('Type a 4-bit input code such as 0110, or a number from 0 to 15.');
    expect(parseSevenSeg('16').error).toBe('"16" is not a 4-bit code (A B C D, such as 0110) or a number from 0 to 15.');
    expect(parseSevenSeg('01102').error).toBe('"01102" is not a 4-bit code (A B C D, such as 0110) or a number from 0 to 15.');
  });
});
