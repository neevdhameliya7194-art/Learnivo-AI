import { describe, expect, it } from 'vitest';
import { parseStuckAt, solveStuckAt, stuckName, stuckValues } from '../src/stuckat';

const run = (text: string) => {
  const p = parseStuckAt(text);
  if (!p.values) throw new Error(p.error);
  return solveStuckAt(p.values);
};
const error = (text: string) => parseStuckAt(text).error;

describe('Stuck-at faults', () => {
  it('a 2-input AND gate: 3 tests, and the three stuck-at-0 faults are equivalent', () => {
    const r = run('Y = AND(A, B)');
    expect(r.faults.map((f) => [stuckName(f), f.tests])).toEqual([['A/0', [3]], ['A/1', [1]], ['B/0', [3]], ['B/1', [2]], ['Y/0', [3]], ['Y/1', [0, 1, 2]]]);
    expect(r.testSet).toEqual([1, 2, 3]);
    expect(r.lines[2]).toBe('Found by exactly the same patterns: A/0 = B/0 = Y/0.');
    expect(r.answer).toBe('3 test patterns (01, 10, 11) find 6 of the 6 stuck-at faults. None is undetectable.');
  });

  it('an n-input AND needs n + 1 tests; an inverter needs both', () => {
    expect(run('Y = AND(A, B, C)').testSet).toEqual([3, 5, 6, 7]);
    expect(run('Y = NOR(A, B, C)').testSet).toEqual([0, 1, 2, 4]);
    expect(run('Y = NOT(A)').testSet).toEqual([0, 1]);
  });

  it('a redundant consensus term hides a fault', () => {
    // F = AB + A′C + BC: the term BC never matters.
    const r = run('N = NOT(A); P = AND(A, B); Q = AND(N, C); R = AND(B, C); F = OR(P, Q, R)');
    expect(r.undetectable.map(stuckName)).toEqual(['R/0']);
    expect(r.lines[3]).toBe('No pattern shows R/0: the output is right with or without the fault, so the circuit has a part it does not need.');
  });

  it('random circuits: tests match the Boolean difference, and no smaller set works', () => {
    let seed = 9;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const ops = ['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'];
    const js: Record<string, (a: boolean, b: boolean) => boolean> = { AND: (a, b) => a && b, OR: (a, b) => a || b, NAND: (a, b) => !(a && b), NOR: (a, b) => !(a || b), XOR: (a, b) => a !== b, XNOR: (a, b) => a === b };
    for (let t = 0; t < 200; t++) {
      const lines = ['A', 'B', 'C'];
      const net: [string, string, string, string][] = [];
      for (let i = 0; i < 2 + rnd(4); i++) {
        const a = lines[rnd(lines.length)]!;
        const b = lines.filter((x) => x !== a)[rnd(lines.length - 1)]!;
        net.push([`G${i}`, ops[rnd(6)]!, a, b]);
        lines.push(`G${i}`);
      }
      const r = run(net.map(([n, o, a, b]) => `${n} = ${o}(${a}, ${b})`).join('; '));
      const n = r.input.inputs.length;
      // A separate simulator that cuts the faulty line out and drives it by hand.
      const out = (pattern: number, line: string, forced: boolean | null) => {
        const v: Record<string, boolean> = {};
        r.input.inputs.forEach((x, i) => (v[x] = Boolean((pattern >> (n - 1 - i)) & 1)));
        if (forced !== null && line in v) v[line] = forced;
        for (const [g, o, a, b] of net) v[g] = g === line && forced !== null ? forced : js[o]!(v[a]!, v[b]!);
        return { seen: r.input.outputs.map((o) => v[o]).join(), at: v[line]! };
      };
      for (const f of r.faults) {
        const want: number[] = [];
        for (let p = 0; p < 1 << n; p++) if (out(p, f.line, true).seen !== out(p, f.line, false).seen && Number(out(p, f.line, null).at) !== f.value) want.push(p);
        expect(f.tests).toEqual(want);
      }
      const lists = r.faults.filter((f) => f.tests.length).map((f) => f.tests);
      const best = Math.min(...Array.from({ length: 1 << (1 << n) }, (_, m) => m).filter((m) => lists.every((l) => l.some((p) => m & (1 << p)))).map((m) => m.toString(2).replace(/0/g, '').length));
      expect(r.testSet.length).toBe(best);
      expect(lists.every((l) => l.some((p) => r.testSet.includes(p)))).toBe(true);
    }
  });

  it('sorts the gates and gives the line values with a fault', () => {
    const p = parseStuckAt('F = OR(D, C); D = AND(A, B)').values!;
    expect(p.gates.map((g) => g.name)).toEqual(['D', 'F']);
    expect(p.outputs).toEqual(['F']);
    expect(stuckValues(p, 0b110)).toEqual({ A: 1, B: 1, C: 0, D: 1, F: 1 });
    expect(stuckValues(p, 0b110, { line: 'D', value: 0 })).toEqual({ A: 1, B: 1, C: 0, D: 0, F: 0 });
  });

  it('explains every mistake', () => {
    expect(error(' ')).toBe('Type at least one gate, such as D = AND(A, B).');
    expect(error(Array.from({ length: 9 }, (_, i) => `G${i} = NOT(A)`).join(';'))).toBe('Use at most 8 gates.');
    expect(error('D = A & B')).toBe('"D = A & B" is not a gate. Write it like D = AND(A, B).');
    expect(error('D = MAJ(A, B, C)')).toBe('MAJ is not a gate type. Use AND, OR, NOT, NAND, NOR, XOR, XNOR.');
    expect(error('D = AND(A, 1)')).toBe('"1" is not a usable name. Use a letter, then up to 3 letters or digits.');
    expect(error('D = AND(A, )')).toBe('D has an empty input.');
    expect(error('D = AND(A, B); D = NOT(A)')).toBe('D is defined twice.');
    expect(error('D = NOT(A, B)')).toBe('D: NOT takes one input.');
    expect(error('D = OR(A)')).toBe('D: OR takes 2 or 3 inputs.');
    expect(error('D = AND(A, E); E = NOT(D)')).toContain('The gates feed each other in a loop.');
    expect(error('D = AND(A, B, C); E = OR(D, F, G)')).toBe('Use at most 4 inputs; this circuit has 5.');
  });
});
