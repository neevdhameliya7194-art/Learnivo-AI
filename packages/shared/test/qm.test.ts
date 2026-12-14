import { describe, expect, it } from 'vitest';
import { parseQm, qmTerm, solveQm } from '../src/qm';

const run = (...a: Parameters<typeof parseQm>) => {
  const p = parseQm(...a);
  if (!p.values) throw new Error(p.error);
  return solveQm(p.values);
};

/** Does the cube "01-1" contain minterm v? */
const inCube = (bits: string, v: number) => [...bits].every((b, i) => b === '-' || Number(b) === ((v >> (bits.length - 1 - i)) & 1));

describe('Quine–McCluskey tabulation', () => {
  it('the classic four-variable example: two essential primes and a one-prime Petrick cover', () => {
    const r = run('4', '0, 1, 2, 5, 6, 7, 8, 9, 10, 14', '');
    expect(r.primes.map((p) => `${p.name} ${p.term}`)).toEqual(["P1 A'C'D", "P2 A'BD", "P3 A'BC", "P4 B'C'", "P5 B'D'", "P6 CD'"]);
    expect(r.essential).toEqual([
      { prime: 'P4', because: 9 },
      { prime: 'P6', because: 14 },
    ]);
    expect(r.left).toEqual([5, 7]);
    expect(r.petrick).toBe('(P1 + P2)(P2 + P3)');
    expect(r.answer).toBe("F = A'BD + B'C' + CD': 6 prime implicants, 2 essential, 3 used, 7 literals.");
    expect(r.columns.map((c) => c.flat().length)).toEqual([10, 13, 3]);
    expect(r.columns[0]![1]!.map((t) => t.bits)).toEqual(['0001', '0010', '1000']);
  });

  it('a cyclic chart with no essential prime has two equally good answers', () => {
    const r = run('3', 'm(0, 1, 2, 5, 6, 7)', '');
    expect(r.essential).toEqual([]);
    expect(r.petrickOptions).toEqual(['P1 P4 P5', 'P2 P3 P6']);
    expect(r.sop).toBe("A'B' + BC' + AC");
  });

  it("don't-cares help form primes but need not be covered", () => {
    const r = run('4', '4 8 10 11 12 15', '9 14');
    expect(r.answer).toBe("F = BC'D' + AB' + AC: 4 prime implicants, 2 essential, 3 used, 7 literals.");
    expect(r.petrickOptions).toEqual(['P2', 'P3']);
    expect(run('2', '0 1 2 3', '').answer).toBe('F = 1: 1 prime implicant, 1 essential, 1 used, 0 literals.');
    expect(run('2', '3', '').sop).toBe('AB');
  });

  it('matches brute force on random functions: same primes, a correct cover, and the fewest primes and literals', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 120; t++) {
      const n = 2 + Math.floor(rnd() * 3);
      const size = 2 ** n;
      const kind = Array.from({ length: size }, () => (rnd() < 0.45 ? 1 : rnd() < 0.2 ? 2 : 0));
      const minterms = kind.flatMap((k, i) => (k === 1 ? [i] : []));
      if (!minterms.length) continue;
      const dontCares = kind.flatMap((k, i) => (k === 2 ? [i] : []));
      const r = solveQm({ n, minterms, dontCares });
      const ok = new Set([...minterms, ...dontCares]);
      // Every cube (3^n) that sits inside the on-set + don't-cares and touches a minterm.
      const cubes: string[] = [];
      for (let c = 0; c < 3 ** n; c++) {
        let bits = '';
        for (let k = 0, x = c; k < n; k++, x = Math.floor(x / 3)) bits = '01-'[x % 3] + bits;
        const cells = [...Array(size).keys()].filter((v) => inCube(bits, v));
        if (cells.every((v) => ok.has(v))) cubes.push(bits);
      }
      const contains = (a: string, b: string) => [...a].every((x, i) => x === '-' || x === b[i]);
      const primes = cubes.filter((b) => !cubes.some((o) => o !== b && contains(o, b)) && minterms.some((m) => inCube(b, m)));
      expect(r.primes.map((p) => p.bits).sort()).toEqual(primes.sort());
      // The chosen cover is exact on the minterms and never covers a 0.
      for (let v = 0; v < size; v++) {
        const covered = r.chosen.some((c) => inCube(r.primes.find((p) => p.name === c)!.bits, v));
        if (minterms.includes(v)) expect(covered).toBe(true);
        else if (!dontCares.includes(v)) expect(covered).toBe(false);
      }
      // Fewest primes, then fewest literals, over every subset of primes.
      let best = [99, 99];
      const P = r.primes;
      for (let mask = 1; mask < 1 << P.length; mask++) {
        const sel = P.filter((_, i) => (mask >> i) & 1);
        if (!minterms.every((m) => sel.some((p) => p.cells.includes(m)))) continue;
        const cost = [sel.length, sel.reduce((s, p) => s + p.literals, 0)];
        if (cost[0]! < best[0]! || (cost[0] === best[0] && cost[1]! < best[1]!)) best = cost;
      }
      expect([r.chosen.length, r.literals]).toEqual(best);
    }
  });

  it('writes terms with primes for complemented variables', () => {
    expect(qmTerm('01-1')).toBe("A'BD");
    expect(qmTerm('---')).toBe('1');
  });

  it('clear mistakes', () => {
    expect(parseQm('6', '1', '').error).toBe('Use 2 to 5 variables.');
    expect(parseQm('3', '', '').error).toBe('Type at least one minterm, such as 0, 1, 2, 5.');
    expect(parseQm('3', '1 x', '').error).toBe('"x" is not a minterm number.');
    expect(parseQm('3', '1 8', '').error).toBe('Minterm 8 is too big: with 3 variables they go from 0 to 7.');
    expect(parseQm('3', '1 1', '').error).toBe('Minterm 1 is listed twice.');
    expect(parseQm('3', '1', '9').error).toBe("Don't-care 9 is too big: with 3 variables they go from 0 to 7.");
    expect(parseQm('3', '1 2', '2').error).toBe("2 cannot be both a minterm and a don't-care.");
    expect(parseQm('3', 'Σm(1, 2)', 'd(3)').values).toEqual({ n: 3, minterms: [1, 2], dontCares: [3] });
  });
});
