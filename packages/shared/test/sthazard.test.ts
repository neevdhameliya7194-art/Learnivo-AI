import { describe, expect, it } from 'vitest';
import { parseSthazard, solveSthazard, sthazardSimulate, sthazardSop } from '../src/sthazard';

const run = (text: string) => {
  const p = parseSthazard(text);
  if (!p.values) throw new Error(p.error);
  return solveSthazard(p.values);
};

let seed = 13;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const bit = (m: number, i: number, n: number) => (m >> (n - 1 - i)) & 1;
const value = (terms: (0 | 1 | null)[][], m: number, n: number) => terms.some((t) => t.every((v, i) => v === null || v === bit(m, i, n)));

describe('Static-1 hazards', () => {
  it("textbook AB' + BC: B changing with A = C = 1, fixed by AC", () => {
    const r = run("AB' + BC");
    expect(r.ones).toEqual([3, 4, 5, 7]);
    expect(r.hazards.length).toBe(1);
    expect(r.answer).toBe("1 static-1 hazard; add AC: F = AB' + BC + AC.");
    expect(r.lines[2]).toBe("Hazard 1: B changes with A = 1, C = 1 (ABC = 111 ↔ 101): BC covers one cell and AB' the other");
    expect(r.before!.output).toEqual([1, 1, 1, 1, 0, 1, 1, 1, 1]);
    expect(r.after!.glitch).toEqual([]);
  });

  it("AB + A'C needs BC; the majority function has no hazard", () => {
    expect(run("AB + A'C").answer).toBe("1 static-1 hazard; add BC: F = AB + A'C + BC.");
    expect(run('AB + BC + AC').answer).toBe('No static-1 hazard in F = AB + BC + AC.');
    const four = run("A'B + AC + BC'D");
    expect(four.hazards.length).toBe(3);
    expect(sthazardSop(four.added, four.input.vars)).toBe('BC + ABD');
  });

  it('parses spacing, primes and lower case', () => {
    const p = parseSthazard("a b' + b’c");
    expect(p.values!.vars).toEqual(['A', 'B', 'C']);
    expect(sthazardSop(p.values!.terms, p.values!.vars)).toBe("AB' + B'C"); // a curly ’ is read as a prime too
    expect(parseSthazard('A + B').values!.vars).toEqual(['A', 'B']);
  });

  it('random SOPs: hazards match the gate simulation, and the fix keeps the function and removes every hazard', () => {
    for (let k = 0; k < 300; k++) {
      const n = 2 + Math.floor(rnd() * 3);
      const count = 1 + Math.floor(rnd() * 5);
      const terms = Array.from({ length: count }, () => Array.from({ length: n }, () => (rnd() < 0.35 ? null : rnd() < 0.5 ? 0 : 1)) as (0 | 1 | null)[]);
      const r = solveSthazard({ vars: ['A', 'B', 'C', 'D'].slice(0, n), terms });
      const ones = [...Array(1 << n).keys()].filter((m) => value(terms, m, n));
      expect(r.ones).toEqual(ones);
      const found = new Set(r.hazards.map((h) => `${h.high}-${h.low}`));
      for (const high of ones) {
        for (let i = 0; i < n; i++) {
          if (bit(high, i, n) !== 1) continue;
          const low = high ^ (1 << (n - 1 - i));
          if (!ones.includes(low)) continue;
          const glitch = sthazardSimulate(terms, n, high, low).glitch.length > 0;
          expect(found.has(`${high}-${low}`)).toBe(glitch);
          // Rising the other way never glitches in this delay model.
          expect(sthazardSimulate(terms, n, low, high).glitch).toEqual([]);
        }
      }
      for (let m = 0; m < 1 << n; m++) expect(value(r.fixed, m, n)).toBe(value(terms, m, n));
      expect(solveSthazard({ vars: r.input.vars, terms: r.fixed }).hazards).toEqual([]);
    }
  });

  it('clear mistakes', () => {
    expect(parseSthazard('  ').error).toBe("Type a sum of products, such as AB' + BC.");
    expect(parseSthazard('AB + E').error).toBe("Use only the variables A to D, ' for NOT and + between terms.");
    expect(parseSthazard('AB +').error).toBe('Every + needs a product term on both sides.');
    expect(parseSthazard('A+B+C+D+AB+AC+AD+BC+BD').error).toBe('Use at most 8 product terms.');
    expect(parseSthazard("'A + B").error).toBe(`"'A": put ' after a variable, as in B'.`);
    expect(parseSthazard("AA'B + C").error).toBe(`"AA'B" has both A and A', so it is always 0. Remove it.`);
  });
});
