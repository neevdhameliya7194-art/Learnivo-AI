import { describe, expect, it } from 'vitest';
import { VERYBUSY_EXAMPLES, parseVeryBusy, solveVeryBusy, veryBusySet, type VeryBusyResult } from '../src/verybusy';

const run = (code: string) => {
  const p = parseVeryBusy(code);
  if (!p.values) throw new Error(p.error);
  return solveVeryBusy(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Independent check: e is NOT very busy at the start of line t when some walk from t reaches,
 * without computing e first, either a line that assigns one of its operands or the end of the
 * program. A plain search for such a bad walk instead of iterating the equations. */
function bySearch(r: VeryBusyResult): string[][] {
  const stmts = r.input.stmts;
  return stmts.map((_, t) =>
    r.exprs
      .filter((e) => {
        const seen = new Set<number>();
        const todo = [t];
        while (todo.length) {
          const i = todo.pop()!;
          if (seen.has(i)) continue;
          seen.add(i);
          if (r.computes[i] === e.id) continue; // computed in time on this walk
          const s = stmts[i]!;
          if (s.def.length && e.vars.includes(s.def[0]!)) return false;
          if (!s.succ.length) return false;
          todo.push(...s.succ.map((x) => x - 1));
        }
        return true;
      })
      .map((e) => e.id),
  );
}

describe('Very busy expressions', () => {
  it('both branches compute a + b, and a - b follows either way: both can be hoisted', () => {
    const r = run(VERYBUSY_EXAMPLES[0].code);
    expect(r.exprs.map((e) => `${e.id}: ${e.text}`)).toEqual(['e1: a + b', 'e2: a - b']);
    expect(r.in.map(veryBusySet)).toEqual(['{e1, e2}', '{e1, e2}', '{e2}', '{e1, e2}', '{e2}', '∅']);
    expect(r.out.map(veryBusySet)).toEqual(['{e1, e2}', '{e2}', '{e2}', '{e2}', '∅', '∅']);
    expect(r.hoist).toEqual([
      { line: 1, id: 'e1', text: 'a + b' },
      { line: 1, id: 'e2', text: 'a - b' },
    ]);
    expect(r.answer).toBe('2 expressions; IN and OUT settle after 1 pass (pass 2 changes nothing). Very busy just after a branch, so worth computing once before it: a + b and a - b at line 1.');
  });

  it('a branch that assigns an operand first stops the expression being very busy', () => {
    const r = run(VERYBUSY_EXAMPLES[1].code);
    expect(r.in.map(veryBusySet)).toEqual(['∅', '∅', '{e1}', '{e1}', '{e1}', '∅']);
    expect(r.kill[1]).toEqual(['e1']);
    expect(r.hoist).toEqual([]);
    expect(r.answer).toBe('1 expression; IN and OUT settle after 1 pass (pass 2 changes nothing). No expression is very busy just after a branch, so nothing can be hoisted.');
  });

  it('a back edge takes a second pass to remove what the full starting set let through', () => {
    const r = run(VERYBUSY_EXAMPLES[2].code);
    expect(r.exprs.map((e) => e.text)).toEqual(['i - 1', 'i + b']);
    expect(r.passes.map((p) => p.changed)).toEqual([[1, 2, 3, 4], [1, 2], []]);
    expect(r.passes[0]!.out.map(veryBusySet)).toEqual(['{e2}', '{e2}', '∅', '∅']);
    expect(r.out.map(veryBusySet)).toEqual(['∅', '∅', '∅', '∅']);
    expect(r.in.map(veryBusySet)).toEqual(['{e1}', '∅', '{e2}', '∅']);
    expect(r.answer).toBe('2 expressions; IN and OUT settle after 2 passes (pass 3 changes nothing). No expression is very busy just after a branch, so nothing can be hoisted.');
  });

  it('a line uses its own expression even when it then assigns an operand', () => {
    const r = run(VERYBUSY_EXAMPLES[3].code);
    expect(r.exprs.map((e) => e.text)).toEqual(['i * 4', 's + t', 'i + 1']);
    expect(r.use[3]).toEqual(['e3']);
    expect(r.kill[3]).toEqual(['e1', 'e3']);
    expect(r.in.map(veryBusySet)).toEqual(['∅', '{e1, e3}', '{e2, e3}', '{e3}', '∅', '∅']);
  });

  it('lines that can never finish are named, and never offered for hoisting', () => {
    const r = run('x = a + b\nif x > 0 goto 1\ngoto 1');
    expect(r.endless).toEqual([1, 2, 3]);
    expect(r.hoist).toEqual([]);
    expect(r.answer).toBe('1 expression; IN and OUT settle after 0 passes (pass 1 changes nothing). No expression is very busy just after a branch, so nothing can be hoisted. Lines 1, 2, 3 can never reach the end of the program, so every expression counts as very busy there.');
    expect(run('goto 1').answer).toContain('Line 1 can never reach the end of the program');
  });

  it('agrees with a plain search for a bad path on random programs', () => {
    const rnd = rng(11);
    const vars = ['a', 'b', 'c', 'd'];
    const ops = ['+', '-', '*'];
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]!;
    for (let t = 0; t < 400; t++) {
      const n = 3 + Math.floor(rnd() * 8);
      const lines: string[] = [];
      for (let i = 1; i <= n; i++) {
        const k = rnd();
        if (i === n) lines.push(`return ${pick(vars)}`);
        else if (k < 0.55) lines.push(`${pick(vars)} = ${pick(vars)} ${pick(ops)} ${pick(vars)}`);
        else if (k < 0.65) lines.push(`${pick(vars)} = ${pick(vars)}`);
        else if (k < 0.9) lines.push(`if ${pick(vars)} < ${pick(vars)} goto ${1 + Math.floor(rnd() * n)}`);
        else lines.push(`goto ${1 + Math.floor(rnd() * n)}`);
      }
      const r = run(lines.join('\n'));
      expect(r.in, lines.join(' | ')).toEqual(bySearch(r));
      // OUT of a line is what is very busy at the start of every successor.
      r.input.stmts.forEach((s, i) => {
        for (const id of r.out[i]!) for (const x of s.succ) expect(r.in[x - 1]).toContain(id);
        if (!s.succ.length) expect(r.out[i]).toEqual([]);
      });
      for (const h of r.hoist) expect(r.endless).not.toContain(h.line);
    }
  });

  it('prints sets and reports mistakes', () => {
    expect(veryBusySet([])).toBe('∅');
    expect(veryBusySet(['e1', 'e3'])).toBe('{e1, e3}');
    expect(parseVeryBusy('').error).toBe('Type some three-address code, one statement per line, like a = b + c.');
    expect(parseVeryBusy('x = a + b\ngoto 9').error).toBe('Line 2: "goto 9" must name a line number from 1 to 2.');
    expect(parseVeryBusy('x = a +').error).toBe('Line 1: "x = a +" is not understood. Use x = y op z, x = y, goto N, if x < y goto N or return x.');
    expect(parseVeryBusy(Array.from({ length: 17 }, () => 'a = b').join('\n')).error).toBe('Use at most 16 statements.');
  });
});
