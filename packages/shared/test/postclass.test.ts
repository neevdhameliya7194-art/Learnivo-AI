import { describe, expect, it } from 'vitest';
import { parsePost, postAnf, postBuild, postRow, solvePost, type PostGate } from '../src/postclass';

const run = (t: string) => {
  const p = parsePost(t);
  if (!p.values) throw new Error(p.error);
  return solvePost(p.values);
};

describe('functional completeness', () => {
  it('sets from the textbook', () => {
    for (const s of ['NAND', 'NOR', 'AND NOT', 'OR NOT', 'IMPLIES 0', 'IMPLIES NOT', 'XOR AND 1', 'MUX 0 1', 'INHIBIT 1', 'MAJ NOT 0']) expect([s, run(s).complete]).toEqual([s, true]);
    for (const s of ['AND OR', 'AND OR 0 1', 'XOR NOT', 'XOR XNOR 0 1', 'IMPLIES', 'IMPLIES AND OR', 'MAJ NOT', 'NOT', 'XOR AND', 'MUX', 'INHIBIT OR']) expect([s, run(s).complete]).toEqual([s, false]);
    expect(run('AND OR').traps).toEqual(['zero', 'one', 'mono']);
    expect(run('XOR AND 1').lines[0]).toBe('T0 (keeps 0): 1 is not in it. The constant 1 is always 1, so it does not keep 0.');
    expect(run('MAJ NOT').traps).toEqual(['dual']);
    expect(run('XOR NOT').traps).toEqual(['linear']);
  });

  it('smallest formulas', () => {
    const f = Object.fromEntries(run('NAND').formulas.map((x) => [x.name, x]));
    expect(f['NOT x']).toMatchObject({ formula: 'NAND(x, x)', gates: 1 });
    expect(f['x AND y']!.gates).toBe(3);
    expect(f['x OR y']).toMatchObject({ formula: 'NAND(NAND(x, x), NAND(y, y))', gates: 3 });
    // As a tree, without sharing a gate, XOR needs 5 NANDs (4 with sharing).
    expect(f['x XOR y']!.gates).toBe(5);
    expect(run('AND OR').formulas[0]!.formula).toBeNull();
  });

  it('the five classes against their definitions, for all 256 functions of three inputs', () => {
    const count = { zero: 0, one: 0, dual: 0, mono: 0, linear: 0 };
    for (let n = 0; n < 256; n++) {
      const table = n.toString(2).padStart(8, '0').split('').map(Number);
      const r = postRow({ name: 'f', inputs: 3, table });
      const dual = table.every((v, i) => v === 1 - table[7 - i]!);
      let mono = true;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i & j) === i && table[i]! > table[j]!) mono = false;
      const linear = Array.from({ length: 16 }, (_, k) => k).some((k) => table.every((v, i) => v === (((k >> 3) & 1) ^ [0, 1, 2].reduce((a, b) => a ^ ((k >> b) & (i >> b) & 1), 0))));
      expect(r.in).toEqual({ zero: table[0] === 0, one: table[7] === 1, dual, mono, linear });
      for (const k of Object.keys(count) as (keyof typeof count)[]) if (r.in[k]) count[k]++;
      // The XOR form gives back the table.
      const anf = postAnf(table);
      expect(table.map((_, i) => anf.reduce((a, c, j) => a ^ (c && (i & j) === j ? 1 : 0), 0))).toEqual(table);
    }
    // Known sizes: 2⁷, 2⁷, 2⁴, the Dedekind number 20, and 2⁴.
    expect(count).toEqual({ zero: 128, one: 128, dual: 16, mono: 20, linear: 16 });
  });

  it('the theorem agrees with building everything, and every formula is right', () => {
    let seed = 3;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const sets: PostGate[][] = [];
    for (let a = 0; a < 16; a++) for (let b = a; b < 16; b++) sets.push([a, ...(b === a ? [] : [b])].map((n) => ({ name: `g${n}`, inputs: 2, table: n.toString(2).padStart(4, '0').split('').map(Number) })));
    for (let k = 0; k < 60; k++) sets.push(Array.from({ length: 1 + rnd(2) }, (_, i) => ({ name: `h${i}`, inputs: 3, table: Array.from({ length: 8 }, () => rnd(2)) })));
    const seen = [0, 0];
    for (const gates of sets) {
      const r = solvePost(gates);
      // All 16 functions of two inputs can be built exactly when the set is complete.
      expect(r.reach === 16).toBe(r.complete);
      seen[r.complete ? 1 : 0]!++;
      for (const [f, { formula, cost }] of postBuild(gates)) {
        const fn = new Function('x', 'y', ...gates.map((g) => g.name), `return ${formula}`);
        const calls = gates.map((g) => (...v: number[]) => g.table[v.reduce((p, q) => p * 2 + q, 0)]!);
        for (let p = 0; p < 4; p++) if (fn(p >> 1, p & 1, ...calls) !== ((f >> p) & 1)) throw new Error(formula);
        expect((formula.match(/\(/g) ?? []).length).toBe(cost);
      }
    }
    expect(Math.min(...seen)).toBeGreaterThan(20);
  });

  it('clear mistakes', () => {
    const e = (t: string) => parsePost(t).error;
    expect(e(' ')).toBe('Type at least one gate, such as NAND, or AND NOT.');
    expect(e('AND OR NOT NOR NAND XOR XNOR')).toBe('Use at most 6 gates.');
    expect(e('AND BUT')).toBe('"BUT" is not a gate that the lab knows. Use NOT, AND, OR, NAND, NOR, XOR, XNOR, IMPLIES, INHIBIT, MAJ, MUX, 0, 1, or a truth table such as 0111.');
    expect(e('011')).toBe('The truth table 011 has 3 values. It must have 2, 4 or 8.');
    expect(e('OR 0111')).toBe('0111 is there twice (the same truth table).');
    expect(run('0111').answer).toContain('{f0111}');
  });
});
