import { describe, expect, it } from 'vitest';
import { DIOPHANT_EXAMPLES, diophantNum, parseDiophant, solveDiophant } from '../src/diophant';

const run = (a: string, b: string, c: string) => {
  const p = parseDiophant(a, b, c);
  if (!p.values) throw new Error(p.error);
  return solveDiophant(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Linear Diophantine equations', () => {
  it('6x + 9y = 30: Euclid, one solution, the general solution and the two non-negative ones', () => {
    const r = run('6', '9', '30');
    expect(r.equation).toBe('6x + 9y = 30');
    expect(r.g).toBe(3);
    expect(r.rows.map((x) => [x.r, x.q, x.s, x.t])).toEqual([
      [6, null, 1, 0],
      [9, null, 0, 1],
      [6, 0, 1, 0],
      [3, 1, -1, 1],
      [0, 2, 3, -2],
    ]);
    expect([r.x0, r.y0, r.stepX, r.stepY]).toEqual([-10, 10, 3, -2]);
    expect(r.general).toBe('x = −10 + 3t, y = 10 − 2t');
    expect([r.tLo, r.tHi, r.nonNegCount]).toEqual([4, 5, 2]);
    expect(r.nonNeg).toEqual([
      { t: 4, x: 2, y: 2 },
      { t: 5, x: 5, y: 0 },
    ]);
    expect(r.answer).toBe('gcd(6, 9) = 3 divides 30, so 6x + 9y = 30 has whole-number solutions. One is x = −10, y = 10; all of them are x = −10 + 3t, y = 10 − 2t for any whole number t. 2 of them have x ≥ 0 and y ≥ 0: (2, 2), (5, 0).');
    expect(r.frobenius).toBeNull();
    expect(r.frobeniusNote).toBe('With only 6s and 9s, every total that can be made is a multiple of 3, so there is no largest total that cannot be made.');
  });

  it('no solution when the gcd does not divide c', () => {
    const r = run('6', '9', '31');
    expect(r.solvable).toBe(false);
    expect(r.nonNegCount).toBe(0);
    expect(r.shown).toEqual([]);
    expect(r.answer).toBe('gcd(6, 9) = 3 does not divide 31, so 6x + 9y = 31 has no whole-number solutions: the left side is always a multiple of 3.');
  });

  it('coins of 5 and 7: three ways to make 100, and 23 is the largest total that cannot be made', () => {
    const r = run('5', '7', '100');
    expect(r.nonNeg.map((p) => [p.x, p.y])).toEqual([[6, 10], [13, 5], [20, 0]]);
    expect([r.frobenius, r.unpayable]).toEqual([23, 12]);
    expect(r.frobeniusNote).toBe('With only 5s and 7s (no negative amounts), the largest total that cannot be made is 5 × 7 − 5 − 7 = 23, and 12 positive totals cannot be made at all.');
    expect(run('5', '7', '23').nonNegCount).toBe(0);
    for (let c = 24; c < 60; c++) expect(run('5', '7', String(c)).nonNegCount).toBeGreaterThan(0);
  });

  it('opposite signs give infinitely many non-negative solutions', () => {
    const r = run('17', '-5', '4');
    expect(r.equation).toBe('17x − 5y = 4');
    expect(r.nonNegCount).toBe(Infinity);
    expect([r.tLo, r.tHi]).toEqual([null, -2]);
    expect(r.nonNeg[0]).toEqual({ t: -2, x: 2, y: 6 });
    expect(r.nonNeg).toHaveLength(8);
    expect(r.answer).toBe('gcd(17, 5) = 1 divides 4, so 17x − 5y = 4 has whole-number solutions. One is x = −8, y = −28; all of them are x = −8 − 5t, y = −28 − 17t for any whole number t. Infinitely many of them have x ≥ 0 and y ≥ 0, because a and b have opposite signs; the smallest is (2, 6).');
  });

  it('prints coefficients of 1, zero starting values, negatives and long lists cleanly', () => {
    expect(run('1', '1', '3').general).toBe('x = t, y = 3 − t');
    expect(run('1', '1', '3').tLo).toBe(0);
    expect(run('7', '-1', '0').answer).toContain('7x − y = 0 has whole-number solutions. One is x = 0, y = 0; all of them are x = −t, y = −7t');
    expect(run('-3', '-5', '-22').answer).toContain('so −3x − 5y = −22 has whole-number solutions. One is x = 44, y = −22; all of them are x = 44 − 5t, y = −22 + 3t for any whole number t. 1 of them has x ≥ 0 and y ≥ 0: (4, 2).');
    expect(run('4', '6', '-10').answer).toContain('None of them has both x ≥ 0 and y ≥ 0.');
    expect(run('3', '5', '1000').answer).toContain('67 of them have x ≥ 0 and y ≥ 0, from (0, 200) to (330, 2).');
    expect(run('3', '5', '1000').nonNeg).toHaveLength(8);
    expect(diophantNum(-4)).toBe('−4');
    expect(run('−6', '9', '30').equation).toBe('−6x + 9y = 30');
  });

  it('agrees with trying every pair in a box, for every mix of signs', () => {
    const rnd = rng(3);
    const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let n = 0; n < 400; n++) {
      const a = int(1, 12) * (rnd() < 0.3 ? -1 : 1);
      const b = int(1, 12) * (rnd() < 0.3 ? -1 : 1);
      const c = int(-60, 60);
      const r = run(String(a), String(b), String(c));
      const R = 40;
      const brute: string[] = [];
      for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) if (a * x + b * y === c) brute.push(`${x},${y}`);
      expect(r.solvable, `${a} ${b} ${c}`).toBe(brute.length > 0);
      if (!r.solvable) continue;
      expect(a * r.x0 + b * r.y0).toBe(c);
      // Every solution in the box has the form (x0 + stepX·t, y0 + stepY·t), and nothing else does.
      const mine: string[] = [];
      for (let t = -400; t <= 400; t++) {
        const x = r.x0 + r.stepX * t;
        const y = r.y0 + r.stepY * t;
        if (Math.abs(x) <= R && Math.abs(y) <= R) mine.push(`${x},${y}`);
      }
      expect(mine.sort()).toEqual(brute.sort());
      for (const p of [...r.shown, ...r.nonNeg]) expect(a * p.x + b * p.y).toBe(c);
      for (const p of r.nonNeg) expect(p.x >= 0 && p.y >= 0).toBe(true);
      // Count the non-negative solutions directly when there are finitely many.
      if (a > 0 && b > 0) {
        let count = 0;
        for (let x = 0; a * x <= c; x++) if ((c - a * x) % b === 0) count++;
        expect(r.nonNegCount, `${a} ${b} ${c}`).toBe(count);
      } else if (a < 0 && b < 0) {
        let count = 0;
        for (let x = 0; -a * x <= -c; x++) if ((-c + a * x) % -b === 0) count++;
        expect(r.nonNegCount, `${a} ${b} ${c}`).toBe(count);
      } else {
        expect(r.nonNegCount).toBe(Infinity);
        const p = r.nonNeg[0]!;
        // The first one listed is the smallest: one step back leaves the first quadrant.
        const back = r.tLo !== null ? -1 : 1;
        expect(p.x + r.stepX * back < 0 || p.y + r.stepY * back < 0).toBe(true);
      }
    }
  });

  it('the Frobenius number agrees with trying every total', () => {
    for (const [a, b] of [[3, 5], [4, 9], [5, 7], [7, 11], [8, 15], [2, 9]] as const) {
      const r = run(String(a), String(b), '1');
      const can = (n: number) => {
        for (let x = 0; a * x <= n; x++) if ((n - a * x) % b === 0) return true;
        return false;
      };
      const bad = Array.from({ length: a * b }, (_, i) => i + 1).filter((n) => !can(n));
      expect(r.frobenius).toBe(Math.max(...bad));
      expect(r.unpayable).toBe(bad.length);
    }
    expect(run('1', '5', '3').frobenius).toBeNull();
    expect(run('1', '5', '3').frobeniusNote).toBe('');
  });

  it('examples parse and mistakes are explained', () => {
    for (const e of DIOPHANT_EXAMPLES) expect(parseDiophant(e.a, e.b, e.c).values).toBeDefined();
    expect(parseDiophant('0', '9', '30').error).toBe('a must be a whole number from −10000 to 10000, and not 0.');
    expect(parseDiophant('2.5', '9', '30').error).toBe('a must be a whole number from −10000 to 10000, and not 0.');
    expect(parseDiophant('6', '', '30').error).toBe('b must be a whole number from −10000 to 10000, and not 0.');
    expect(parseDiophant('6', '10001', '30').error).toBe('b must be a whole number from −10000 to 10000, and not 0.');
    expect(parseDiophant('6', '9', 'x').error).toBe('c must be a whole number from −1000000 to 1000000.');
    expect(parseDiophant('6', '9', '1000001').error).toBe('c must be a whole number from −1000000 to 1000000.');
  });
});
