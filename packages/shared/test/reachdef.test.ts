import { describe, expect, it } from 'vitest';
import { REACHDEF_EXAMPLES, parseReachDef, reachDefSet, solveReachDef, type ReachDefResult } from '../src/reachdef';

const run = (code: string) => {
  const p = parseReachDef(code);
  if (!p.values) throw new Error(p.error);
  return solveReachDef(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Independent check: d reaches the entry of line t if a walk of the flow graph from d's line
 * gets to t without passing another line that assigns d's variable. */
function bySearch(r: ReachDefResult): string[][] {
  const stmts = r.input.stmts;
  const ins = stmts.map(() => new Set<string>());
  for (const d of r.defs) {
    const seen = new Set<number>();
    const todo = [...stmts[d.line - 1]!.succ];
    while (todo.length) {
      const t = todo.pop()!;
      ins[t - 1]!.add(d.id);
      if (seen.has(t)) continue;
      seen.add(t);
      if (!stmts[t - 1]!.def.includes(d.variable)) todo.push(...stmts[t - 1]!.succ);
    }
  }
  return ins.map((s) => [...s].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))));
}

describe('Reaching definitions', () => {
  it('matches the textbook loop d1 to d7', () => {
    const r = run(REACHDEF_EXAMPLES[0].code);
    expect(r.defs.map((d) => `${d.id}:${d.line}:${d.variable}`)).toEqual(['d1:1:i', 'd2:2:j', 'd3:3:a', 'd4:4:i', 'd5:5:j', 'd6:7:a', 'd7:8:i']);
    expect(r.kill[0]).toEqual(['d4', 'd7']);
    expect(r.preds[3]).toEqual([3, 9]);
    // IN of the loop head and OUT of each block end, as in the textbook.
    expect(r.in[3]).toEqual(['d1', 'd2', 'd3', 'd5', 'd6', 'd7']);
    expect(r.out[5]).toEqual(['d3', 'd4', 'd5', 'd6']);
    expect(r.out[6]).toEqual(['d4', 'd5', 'd6']);
    expect(r.out[7]).toEqual(['d3', 'd5', 'd6', 'd7']);
    expect(r.passes.map((p) => p.changed)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9], [4, 5, 6, 7], []]);
    expect(r.answer).toBe('7 definitions; IN and OUT settle after 2 passes (pass 3 changes nothing). More than one value can reach i at line 4, j at line 5.');
    const i4 = r.uses.find((u) => u.line === 4 && u.variable === 'i')!;
    expect(i4.defs).toEqual(['d1', 'd7']);
    expect(i4.fromEntry).toBe(false);
    expect(r.uses.find((u) => u.line === 8)!.fromEntry).toBe(true);
  });

  it('merges two definitions after an if–else and finds constants', () => {
    const r = run(REACHDEF_EXAMPLES[1].code);
    expect(r.in[4]).toEqual(['d1', 'd2']);
    expect(r.uses.find((u) => u.line === 5 && u.variable === 'x')!.constant).toBeNull();
    expect(r.answer).toBe('3 definitions; IN and OUT settle after 1 pass (pass 2 changes nothing). More than one value can reach x at line 5.');
    const c = run(REACHDEF_EXAMPLES[3].code);
    expect(c.answer).toBe('4 definitions; IN and OUT settle after 1 pass (pass 2 changes nothing). Every use is reached by exactly one value. Constant to propagate: x at line 2 is 5.');
    expect(c.in[3]).toEqual(['d2', 'd3']);
  });

  it('a use that may see the entry value counts as more than one value', () => {
    const r = run('if a goto 3\nx = 1\ny = x + 1\nreturn y');
    const x3 = r.uses.find((u) => u.line === 3 && u.variable === 'x')!;
    expect(x3.defs).toEqual(['d1']);
    expect(x3.fromEntry).toBe(true);
    expect(x3.constant).toBeNull();
    expect(r.answer).toContain('More than one value can reach x at line 3.');
    expect(run('x = -4\ny = x').answer).toContain('Constant to propagate: x at line 2 is −4.');
  });

  it('agrees with a graph search on random programs', () => {
    const r = rng(5);
    const vars = ['a', 'b', 'c'];
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
    for (let k = 0; k < 300; k++) {
      const n = 2 + Math.floor(r() * 9);
      const lines = Array.from({ length: n }, () => {
        const u = r();
        const to = 1 + Math.floor(r() * n);
        if (u < 0.15) return `goto ${to}`;
        if (u < 0.35) return `if ${pick(vars)} < ${pick(vars)} goto ${to}`;
        if (u < 0.45) return `${pick(vars)} = ${Math.floor(r() * 9)}`;
        return `${pick(vars)} = ${pick(vars)} + ${pick(vars)}`;
      });
      const res = run(lines.join('\n'));
      expect(res.in).toEqual(bySearch(res));
      // OUT = gen ∪ (IN − kill) holds at the fixed point.
      res.input.stmts.forEach((_, i) => {
        const want = new Set([...res.gen[i]!, ...res.in[i]!.filter((d) => !res.kill[i]!.includes(d))]);
        expect(new Set(res.out[i])).toEqual(want);
      });
      expect(res.passes.at(-1)!.changed).toEqual([]);
    }
  });

  it('prints sets and handles a program with no assignments', () => {
    expect(reachDefSet([])).toBe('∅');
    expect(reachDefSet(['d1', 'd3'])).toBe('{d1, d3}');
    const r = run('if a < b goto 2\nreturn a');
    expect(r.defs).toEqual([]);
    expect(r.answer).toBe('0 definitions; IN and OUT settle after 0 passes (pass 1 changes nothing). Every use is reached by exactly one value.');
  });

  it('rejects mistakes with the shared friendly messages', () => {
    expect(parseReachDef('').error).toBe('Type some three-address code, one statement per line, like a = b + c.');
    expect(parseReachDef('goto 9').error).toBe('Line 1: "goto 9" must name a line number from 1 to 1.');
    expect(parseReachDef('x = = 2').error).toBe('Line 1: "x = = 2" is not understood. Use x = y op z, x = y, goto N, if x < y goto N or return x.');
    expect(parseReachDef(Array(17).fill('x = 1').join('\n')).error).toBe('Use at most 16 statements.');
  });
});
