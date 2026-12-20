import { describe, expect, it } from 'vitest';
import { burnsideBrute, fmtBig, parseBurnside, solveBurnside } from '../src/burnside';

const solve = (n: number, k: number, group: 'rotations' | 'dihedral') => solveBurnside({ n, k, group });

describe("Burnside's lemma: necklaces and bracelets", () => {
  it('textbook: 6 beads in 2 colours give 14 necklaces and 13 bracelets', () => {
    const r = solve(6, 2, 'rotations');
    expect(r.answer).toBe(14n);
    expect(r.working).toBe('(1/6)(2^6 + 2^3 + 2·2^2 + 2·2^1) = 84 / 6 = 14');
    expect(r.sentence).toBe(
      'With 2 colours there are 14 different necklaces (turning allowed) of 6 beads, out of 64 colourings of the beads in a fixed row. Burnside’s lemma averages the colourings each of the 6 symmetries leaves unchanged: (1/6)(2^6 + 2^3 + 2·2^2 + 2·2^1) = 84 / 6 = 14.',
    );
    const b = solve(6, 2, 'dihedral');
    expect(b.answer).toBe(13n);
    expect(b.working).toBe('(1/12)(2^6 + 2^3 + 2·2^2 + 2·2^1 + 3·2^4 + 3·2^3) = 156 / 12 = 13');
    expect(b.listed).toHaveLength(13);
  });

  it('4 beads in 3 colours: 24 necklaces and 21 bracelets; odd n has one kind of flip', () => {
    expect(solve(4, 3, 'rotations').answer).toBe(24n);
    expect(solve(4, 3, 'dihedral').answer).toBe(21n);
    const odd = solve(5, 3, 'dihedral');
    expect(odd.elements.at(-1)).toEqual({ label: 'flip on a bead', count: 5, cycles: 3, fixed: 27n });
    expect(odd.answer).toBe(39n);
  });

  it('matches a brute-force count of orbits for every small case', () => {
    for (let n = 1; n <= 8; n++)
      for (let k = 1; k <= 4; k++) {
        if (Math.pow(k, n) > 70000) continue;
        for (const g of ['rotations', 'dihedral'] as const) {
          const r = solve(n, k, g);
          expect(BigInt(burnsideBrute(n, k, g).count)).toBe(r.answer);
          // The sum is always a multiple of the group order.
          expect(r.total % BigInt(r.order)).toBe(0n);
          expect(r.elements.reduce((s, e) => s + e.count, 0)).toBe(r.order);
        }
      }
  });

  it('large answers stay exact', () => {
    const r = solve(30, 10, 'rotations');
    expect(r.all).toBe(10n ** 30n);
    expect(r.listed).toBeNull();
    expect(r.answer * 30n <= r.total).toBe(true);
    expect(fmtBig(1234567n)).toBe('1,234,567');
    expect(solve(1, 3, 'dihedral').answer).toBe(3n);
    expect(solve(3, 1, 'rotations').sentence).toContain('With 1 colour there is 1 different necklace (turning allowed) of 3 beads');
  });

  it('parses and rejects bad input with friendly messages', () => {
    expect(parseBurnside(' 6 ', '2', 'rotations').values).toEqual({ n: 6, k: 2, group: 'rotations' });
    expect(parseBurnside('0', '2', 'rotations').error).toBe('The number of beads is a whole number from 1 to 30.');
    expect(parseBurnside('31', '2', 'rotations').error).toBe('The number of beads is a whole number from 1 to 30.');
    expect(parseBurnside('', '2', 'rotations').error).toBe('The number of beads is a whole number from 1 to 30.');
    expect(parseBurnside('6', '2.5', 'rotations').error).toBe('The number of colours is a whole number from 1 to 10.');
    expect(parseBurnside('6', '', 'dihedral').error).toBe('The number of colours is a whole number from 1 to 10.');
    expect(parseBurnside('6', '2', 'mirror' as never).error).toBe('Choose rotations only, or rotations and flips.');
  });
});
