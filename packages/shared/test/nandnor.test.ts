import { describe, expect, it } from 'vitest';
import { parseNandNor, solveNandNor, type NandNorMode } from '../src/nandnor';

const run = (mode: NandNorMode, e: string, comp = true) => {
  const p = parseNandNor(mode, e, comp);
  if (!p.values) throw new Error(p.error);
  return solveNandNor(p.values);
};

describe('NAND-only and NOR-only circuits', () => {
  it("AB' + CD + E as NAND–NAND", () => {
    const r = run('nand', "AB' + CD + E");
    expect(r.firstLevel).toBe(2);
    expect(r.gates.find((g) => g.id === 'out')!.inputs).toEqual(['g1', 'g2', "E'"]);
    expect(r.demorgan).toBe("F = ((AB')' · (CD)' · E')'");
    expect(r.total).toBe(3);
    expect(r.gateInputs).toBe(7);
    expect(r.matches).toBe(true);
    expect(r.answer).toBe("F = AB' + CD + E as NAND–NAND: 2 first-level NAND gates and 1 output NAND. 3 NAND gates, 7 gate inputs; it matches the expression on all 32 rows.");
    const n = run('nand', "AB' + CD + E", false);
    expect(n.inverters).toEqual(['B', 'E']);
    expect(n.total).toBe(5);
    expect(n.levels).toBe(3);
    expect(n.answer).toContain("plus 2 NAND gates as inverters for B', E'");
    expect(n.matches).toBe(true);
  });

  it('(A + B)(C + D\')E as NOR–NOR, and a lone sum', () => {
    const r = run('nor', "(A + B)(C + D')E", false);
    expect(r.expr).toBe("(A + B)(C + D')E");
    expect(r.demorgan).toBe("F = ((A + B)' + (C + D')' + E')'");
    expect(r.inverters).toEqual(['D', 'E']);
    expect(r.total).toBe(5);
    expect(r.matches).toBe(true);
    const s = run('nor', "A + B'");
    expect(s.firstLevel).toBe(1);
    expect(s.gates.find((g) => g.id === 'out')!.inputs).toEqual(['g1']);
    expect(s.total).toBe(2);
  });

  it('the gate network equals the expression on random expressions', () => {
    let seed = 17;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const V = ['A', 'B', 'C', 'D', 'E'];
    for (let t = 0; t < 300; t++) {
      const mode: NandNorMode = rnd() < 0.5 ? 'nand' : 'nor';
      const terms = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => {
        const vs = V.filter(() => rnd() < 0.45);
        if (!vs.length) vs.push(V[Math.floor(rnd() * 5)]!);
        return vs.map((v) => `${v}${rnd() < 0.4 ? "'" : ''}`);
      });
      const e = mode === 'nand' ? terms.map((x) => x.join('')).join(' + ') : terms.map((x) => (x.length > 1 ? `(${x.join(' + ')})` : x[0])).join('');
      for (const comp of [true, false]) {
        const r = run(mode, e, comp);
        expect(r.matches, e).toBe(true);
        // An independent truth table straight from the typed text.
        for (const row of r.table) {
          const val = (lit: string) => row.values[r.vars.indexOf(lit[0]!)]! ^ (lit.endsWith("'") ? 1 : 0);
          const want = mode === 'nand' ? terms.some((x) => x.every((l) => val(l) === 1)) : terms.every((x) => x.some((l) => val(l) === 1));
          expect(row.net).toBe(want ? 1 : 0);
        }
        expect(r.total).toBe(r.firstLevel + 1 + r.inverters.length);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseNandNor('nand', ' ', true).error).toBe("Type a sum of products, such as AB' + CD + E.");
    expect(parseNandNor('nor', '', true).error).toBe("Type a product of sums, such as (A + B')(C + D)E.");
    expect(parseNandNor('nand', '(A + B)C', true).error).toBe("NAND–NAND needs a sum of products without brackets, such as AB' + CD.");
    expect(parseNandNor('nand', 'AB + ', true).error).toBe('An empty term: check for a doubled + or empty brackets.');
    expect(parseNandNor('nand', 'A1 + B', true).error).toBe('"A1" is not a term. Use single-letter variables, with \' for NOT, such as AB\'C.');
    expect(parseNandNor('nand', "AA' + B", true).error).toBe("A term contains both A and A', so it is always 0. Remove it first.");
    expect(parseNandNor('nor', "(A + A')B", true).error).toBe("A term contains both A and A', so it is always 1. Remove it first.");
    expect(parseNandNor('nor', '(AB + C)', true).error).toBe('"AB" inside a sum term must be one literal, such as (A + B\' + C).');
    expect(parseNandNor('nor', '(A + B) - C', true).error).toBe('"-" does not fit a product of sums. Write each sum in brackets, such as (A + B\')(C + D).');
    expect(parseNandNor('nand', 'A + B + C + D + E + F + G', true).error).toBe('Use at most 6 terms.');
    expect(parseNandNor('nand', 'ABCDEFG', true).error).toBe('Use at most 6 literals in a term.');
    expect(parseNandNor('nand', 'ABC + DEF + G', true).error).toBe('Use at most 6 different variables.');
  });
});
