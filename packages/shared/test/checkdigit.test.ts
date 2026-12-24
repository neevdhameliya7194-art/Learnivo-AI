import { describe, expect, it } from 'vitest';
import { checkSum, checkWeights, parseCheckdigit, solveCheckdigit, type CheckScheme } from '../src/checkdigit';

const run = (...a: Parameters<typeof parseCheckdigit>) => {
  const p = parseCheckdigit(...a);
  if (!p.values) throw new Error(p.error);
  return solveCheckdigit(p.values);
};

let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const digit = () => Math.floor(rnd() * 10);

/** Luhn written the other common way: reverse, double the odd indexes, add the digits of each product. */
function luhnPlain(digits: number[]): number {
  return digits
    .slice()
    .reverse()
    .reduce((s, d, i) => {
      if (i % 2 === 0) return s + d;
      const p = d * 2;
      return s + Math.floor(p / 10) + (p % 10);
    }, 0);
}

describe('Check digits', () => {
  it('the textbook Luhn number 79927398713 passes with sum 70', () => {
    const r = run('luhn', '7992 7398 713');
    expect(r.cells.map((x) => x.weight)).toEqual([1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1]);
    expect(r.cells.map((x) => x.term)).toEqual([7, 9, 9, 4, 7, 6, 9, 7, 7, 2, 3]);
    expect(r.sum).toBe(70);
    expect(r.valid).toBe(true);
    expect(r.expected).toBe(3);
    expect(r.answer).toBe('79927398713 passes the Luhn check: the sum is 70, a multiple of 10.');
    // The famous blind spot: 09 ↔ 90 is the only neighbouring swap Luhn misses. This number has none.
    expect(r.missed).toEqual([]);
    expect(r.swaps).toBe(9);
  });

  it('a wrong check digit fails and the right one is named', () => {
    const r = run('luhn', '79927398710');
    expect(r.valid).toBe(false);
    expect(r.remainder).toBe(7);
    expect(r.answer).toBe('79927398710 fails the Luhn check: the sum is 67, which leaves remainder 7 when divided by 10. The check digit should be 3.');
  });

  it('Luhn misses the swap 09 ↔ 90', () => {
    const r = run('luhn', '10900');
    expect(r.valid).toBe(true);
    expect(r.missed).toEqual([
      { at: 2, a: 0, b: 9 },
      { at: 3, a: 9, b: 0 },
    ]);
    expect(run('luhn', '19000').valid).toBe(true);
    expect(run('luhn', '10090').valid).toBe(true);
    expect(r.steps[4]).toBe('Swaps of neighbours it would miss here: 09 ↔ 90 at places 2 and 3; 90 ↔ 09 at places 3 and 4.');
  });

  it('ISBN-10 0-306-40615-2 and an X check character', () => {
    const r = run('ISBN-10', '0-306-40615-2');
    expect(r.cells.map((x) => x.weight)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(r.sum).toBe(132);
    expect(r.modulus).toBe(11);
    expect(r.valid).toBe(true);
    const x = run('isbn10', '080442957x');
    expect(x.valid).toBe(true);
    expect(x.number).toBe('080442957X');
    expect(x.expectedShown).toBe('X');
    expect(x.steps[3]).toContain('= 10, written X');
  });

  it('ISBN-13 978-0-306-40615-7', () => {
    const r = run('isbn13', '978-0-306-40615-7');
    expect(r.sum).toBe(100);
    expect(r.valid).toBe(true);
    expect(r.answer).toBe('9780306406157 passes the ISBN-13 check: the sum is 100, a multiple of 10.');
    // 0↔5 style swaps (digits five apart) are invisible to weights 1 and 3: here 6,1 at places 10, 11.
    expect(r.missed).toEqual([{ at: 10, a: 6, b: 1 }]);
    expect(run('isbn13', '9780306401657').valid).toBe(true);
  });

  it('agrees with the plain Luhn method on random numbers', () => {
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 18);
      const d = Array.from({ length: n }, digit);
      expect(checkSum('luhn', d)).toBe(luhnPlain(d));
      const r = solveCheckdigit({ scheme: 'luhn', digits: d });
      expect(r.valid).toBe(luhnPlain(d) % 10 === 0);
    }
  });

  it('the expected check digit always makes the number pass, and no other does', () => {
    const lens: Record<CheckScheme, () => number> = { luhn: () => 2 + Math.floor(rnd() * 18), isbn10: () => 10, isbn13: () => 13 };
    for (const scheme of ['luhn', 'isbn10', 'isbn13'] as const) {
      for (let t = 0; t < 150; t++) {
        const d = Array.from({ length: lens[scheme]() }, digit);
        const r = solveCheckdigit({ scheme, digits: d });
        const top = scheme === 'isbn10' ? 10 : 9;
        for (let c = 0; c <= top; c++) {
          const fixed = [...d.slice(0, -1), c];
          expect(solveCheckdigit({ scheme, digits: fixed }).valid).toBe(c === r.expected);
        }
      }
    }
  });

  it('every single-digit error is caught; missed swaps follow the known rules', () => {
    for (const scheme of ['luhn', 'isbn10', 'isbn13'] as const) {
      const n = scheme === 'luhn' ? 16 : scheme === 'isbn10' ? 10 : 13;
      const m = scheme === 'isbn10' ? 11 : 10;
      for (let t = 0; t < 60; t++) {
        const d = Array.from({ length: n }, digit);
        const base = checkSum(scheme, d) % m;
        for (let i = 0; i < n; i++)
          for (let v = 0; v <= 9; v++) {
            if (v === d[i]) continue;
            const e = d.slice();
            e[i] = v;
            expect(checkSum(scheme, e) % m).not.toBe(base);
          }
        const r = solveCheckdigit({ scheme, digits: d });
        for (const s of r.missed) {
          if (scheme === 'luhn') expect([s.a, s.b].sort()).toEqual([0, 9]);
          if (scheme === 'isbn13') expect(Math.abs(s.a - s.b)).toBe(5);
        }
        if (scheme === 'isbn10') expect(r.missed).toEqual([]);
      }
    }
    expect(checkWeights('isbn13', 4)).toEqual([1, 3, 1, 3]);
  });

  it('clear mistakes', () => {
    expect(parseCheckdigit('upc', '123').error).toBe('Choose Luhn, ISBN-10 or ISBN-13.');
    expect(parseCheckdigit('luhn', ' - ').error).toBe('Type the number, check digit included. Spaces and hyphens are fine.');
    expect(parseCheckdigit('luhn', '12a4').error).toBe('A Luhn number has only the digits 0 to 9 (spaces and hyphens are ignored).');
    expect(parseCheckdigit('luhn', '7').error).toBe('Use 2 to 19 digits, check digit included.');
    expect(parseCheckdigit('luhn', '12345678901234567890').error).toBe('Use 2 to 19 digits, check digit included.');
    expect(parseCheckdigit('isbn10', '030640615').error).toBe('An ISBN-10 has exactly 10 characters: nine digits and a check character. You typed 9.');
    expect(parseCheckdigit('isbn10', '03064X6152').error).toBe('An ISBN-10 is nine digits and then a check character, which is 0 to 9 or X for ten.');
    expect(parseCheckdigit('isbn13', '97803064061X7').error).toBe('An ISBN-13 has only the digits 0 to 9 (spaces and hyphens are ignored).');
    expect(parseCheckdigit('isbn13', '978030640615').error).toBe('An ISBN-13 has exactly 13 digits. You typed 12.');
  });
});
