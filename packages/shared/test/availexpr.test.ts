import { describe, expect, it } from 'vitest';
import { AVAILEXPR_EXAMPLES, availExprSet, parseAvailExpr, solveAvailExpr, type AvailExprResult } from '../src/availexpr';

const run = (code: string) => {
  const p = parseAvailExpr(code);
  if (!p.values) throw new Error(p.error);
  return solveAvailExpr(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Independent check: e is NOT available at the start of line t when some walk from the start
 * reaches t with e "off" (never computed, or killed after its last computation). Search over
 * (line, on/off) pairs instead of iterating the equations. */
function bySearch(r: AvailExprResult): string[][] {
  const stmts = r.input.stmts;
  return stmts.map((_, t) =>
    !reachable(r).has(t) ? r.in[t]! :
    r.exprs
      .filter((e) => {
        const seen = new Set<string>();
        const todo: [number, boolean][] = [[0, false]];
        while (todo.length) {
          const [i, on] = todo.pop()!;
          const key = `${i}:${on}`;
          if (seen.has(key)) continue;
          seen.add(key);
          if (i === t && !on) return false;
          const after = r.gen[i]!.includes(e.id) ? true : r.kill[i]!.includes(e.id) ? false : on;
          for (const s of stmts[i]!.succ) todo.push([s - 1, after]);
        }
        return true;
      })
      .map((e) => e.id),
  );
}

/** Lines a walk from the start can reach; the equations give unreachable lines no meaning. */
function reachable(r: AvailExprResult): Set<number> {
  const seen = new Set<number>();
  const todo = [0];
  while (todo.length) {
    const i = todo.pop()!;
    if (seen.has(i)) continue;
    seen.add(i);
    for (const s of r.input.stmts[i]!.succ) todo.push(s - 1);
  }
  return seen;
}

describe('Available expressions', () => {
  it('finds the common subexpression and the one killed by b = a - d', () => {
    const r = run(AVAILEXPR_EXAMPLES[0].code);
    expect(r.exprs.map((e) => `${e.id}:${e.text}`)).toEqual(['e1:b + c', 'e2:a - d']);
    expect(r.computes).toEqual(['e1', 'e1', 'e2', 'e1', 'e2', null]);
    expect(r.gen).toEqual([['e1'], ['e1'], ['e2'], ['e1'], ['e2'], []]);
    // b = a - d kills b + c; a = b + c kills a - d.
    expect(r.kill[2]).toEqual(['e1']);
    expect(r.kill[0]).toEqual(['e2']);
    expect(r.in).toEqual([[], ['e1'], ['e1'], ['e2'], ['e1', 'e2'], ['e1', 'e2']]);
    expect(r.redundant).toEqual([
      { line: 2, id: 'e1', text: 'b + c' },
      { line: 5, id: 'e2', text: 'a - d' },
    ]);
    expect(r.answer).toBe('2 expressions; IN and OUT settle after 1 pass (pass 2 changes nothing). Already available, so the earlier value can be reused: b + c at line 2, a - d at line 5.');
  });

  it('keeps an expression computed on both arms of an if–else', () => {
    const r = run(AVAILEXPR_EXAMPLES[1].code);
    expect(r.preds[4]).toEqual([3, 4]);
    expect(r.in[4]).toEqual(['e1']);
    expect(r.redundant.map((x) => x.line)).toEqual([5]);
  });

  it('needs a second pass round the loop and loses 4 * i when i changes', () => {
    const r = run(AVAILEXPR_EXAMPLES[2].code);
    expect(r.exprs.map((e) => e.text)).toEqual(['4 * i', 'a + u', 'i + 1']);
    // i = i + 1 computes i + 1 but kills it at once, so it does not generate it.
    expect(r.gen[3]).toEqual([]);
    expect(r.kill[3]).toEqual(['e1', 'e3']);
    // Pass 1 still believes 4 * i is available at line 2; the back edge from line 5 removes it.
    expect(r.passes[0]!.in[1]).toEqual(['e1']);
    expect(r.passes.map((p) => p.changed)).toEqual([[1, 2, 3, 4, 5, 6, 7], [2], []]);
    expect(r.in[1]).toEqual([]);
    expect(r.in[5]).toEqual(['e2']);
    expect(r.redundant).toEqual([]);
    expect(r.answer).toBe('3 expressions; IN and OUT settle after 2 passes (pass 3 changes nothing). No line recomputes an available expression.');
  });

  it('drops an expression when only one path kills it', () => {
    const r = run(AVAILEXPR_EXAMPLES[3].code);
    expect(r.in[3]).toEqual([]);
    expect(r.redundant).toEqual([]);
  });

  it('matches a path search on every example and on random programs', () => {
    for (const e of AVAILEXPR_EXAMPLES) {
      const r = run(e.code);
      expect(r.in).toEqual(bySearch(r));
    }
    const rand = rng(41);
    const vars = ['a', 'b', 'c', 'x'];
    const v = () => vars[Math.floor(rand() * vars.length)]!;
    for (let k = 0; k < 300; k++) {
      const n = 3 + Math.floor(rand() * 8);
      const lines: string[] = [];
      for (let i = 1; i <= n; i++) {
        const t = rand();
        const target = 1 + Math.floor(rand() * n);
        if (t < 0.12) lines.push(`goto ${target}`);
        else if (t < 0.3) lines.push(`if ${v()} < ${v()} goto ${target}`);
        else if (t < 0.38) lines.push(`${v()} = ${v()}`);
        else lines.push(`${v()} = ${v()} ${rand() < 0.5 ? '+' : '*'} ${v()}`);
      }
      const r = run(lines.join('\n'));
      expect(r.in, lines.join(' | ')).toEqual(bySearch(r));
      expect(r.passes.at(-1)!.changed).toEqual([]);
      // OUT always follows from IN.
      r.out.forEach((o, i) => expect(o).toEqual([...new Set([...r.gen[i]!, ...r.in[i]!.filter((e) => !r.kill[i]!.includes(e))])].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))));
    }
  });

  it('treats copies, unary minus and constants correctly', () => {
    const r = run('x = y\nz = -y\nw = 2 * 3\nq = 2*3\nreturn q');
    expect(r.exprs.map((e) => e.text)).toEqual(['2 * 3']);
    expect(r.exprs[0]!.vars).toEqual([]);
    expect(r.redundant.map((x) => x.line)).toEqual([4]);
    expect(run('return x').answer).toBe('0 expressions; IN and OUT settle after 0 passes (pass 1 changes nothing). No line recomputes an available expression.');
  });

  it('leaves unreachable lines out of the intersections', () => {
    const r = run('x = a + b\ngoto 4\na = 1\ny = a + b\nreturn y');
    expect(r.unreachable).toEqual([3]);
    expect(r.in[3]).toEqual(['e1']);
    expect(r.redundant.map((x) => x.line)).toEqual([4]);
    expect(r.answer).toBe('1 expression; IN and OUT settle after 1 pass (pass 2 changes nothing). Already available, so the earlier value can be reused: a + b at line 4. Line 3 can never run, so it is left out of the intersections.');
  });

  it('keeps line 1 empty even when a loop jumps back to it', () => {
    const r = run('t = a + b\nif t < n goto 1\nreturn t');
    expect(r.preds[0]).toEqual([2]);
    expect(r.in[0]).toEqual([]);
    expect(r.redundant).toEqual([]);
  });

  it('formats sets', () => {
    expect(availExprSet([])).toBe('∅');
    expect(availExprSet(['e1', 'e3'])).toBe('{e1, e3}');
  });

  it('reports mistakes', () => {
    expect(parseAvailExpr('').error).toBe('Type some three-address code, one statement per line, like a = b + c.');
    expect(parseAvailExpr('x = 1\ngoto 9').error).toBe('Line 2: "goto 9" must name a line number from 1 to 2.');
    expect(parseAvailExpr('x = = 1').error).toBe('Line 1: "x = = 1" is not understood. Use x = y op z, x = y, goto N, if x < y goto N or return x.');
    expect(parseAvailExpr(Array.from({ length: 17 }, () => 'x = 1').join('\n')).error).toBe('Use at most 16 statements.');
    expect(parseAvailExpr('if = a + b').error).toBe('Line 1: "if" is a keyword, not a variable.');
  });
});
