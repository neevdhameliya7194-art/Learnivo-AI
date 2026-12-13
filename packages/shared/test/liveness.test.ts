import { describe, expect, it } from 'vitest';
import { parseLiveness, solveLiveness, type LivenessInput } from '../src/liveness';

const run = (code: string, exit = '') => {
  const p = parseLiveness(code, exit);
  if (!p.values) throw new Error(p.error);
  return solveLiveness(p.values);
};
const LOOP = 'i = 1\ns = 0\nif i > n goto 7\ns = s + i\ni = i + 1\ngoto 3\nreturn s';

/** v is live on entry to line k if some path from k reaches a use of v before any definition of v (or the exit, if v is live there). */
function liveByPaths(input: LivenessInput, k: number, v: string): boolean {
  const seen = new Set<number>();
  const stack = [k];
  while (stack.length) {
    const line = stack.pop()!;
    if (seen.has(line)) continue;
    seen.add(line);
    const s = input.stmts[line - 1]!;
    if (s.use.includes(v)) return true;
    if (s.def.includes(v)) continue;
    if (!s.succ.length && input.exitLive.includes(v)) return true;
    stack.push(...s.succ);
  }
  return false;
}

describe('Live-variable analysis', () => {
  it('a loop: IN and OUT of every line, converging in two passes', () => {
    const r = run(LOOP);
    expect(r.in).toEqual([['n'], ['i', 'n'], ['i', 'n', 's'], ['i', 'n', 's'], ['i', 'n', 's'], ['i', 'n', 's'], ['s']]);
    expect(r.out[2]).toEqual(['i', 'n', 's']);
    expect(r.passes.map((p) => p.changed)).toEqual([[1, 2, 3, 4, 5, 7], [3, 4, 5, 6], []]);
    expect(r.answer).toBe('IN and OUT settle after 2 passes (pass 3 changes nothing). At most 3 variables are live at once (first at line 2), so keeping them all in registers needs 3. No assignment is dead.');
  });

  it('finds a dead assignment in straight-line code', () => {
    const r = run('t1 = a + b\nt2 = t1 * c\nt3 = a - b\nx = t2 + t1\nreturn x');
    expect(r.dead).toEqual([{ line: 3, variable: 't3' }]);
    expect(r.answer).toBe('IN and OUT settle after 1 pass (pass 2 changes nothing). At most 4 variables are live at once (first at line 1), so keeping them all in registers needs 4. Dead assignment: line 3 (t3).');
  });

  it('variables live at the end keep the last assignment alive', () => {
    expect(run('x = a + b\ny = x * 2\nz = y + x').dead.map((d) => d.variable)).toEqual(['z']);
    expect(run('x = a + b\ny = x * 2\nz = y + x', 'z').dead).toEqual([]);
  });

  it('parses statements and their successors', () => {
    const p = parseLiveness('x = -y\nif x goto 1\nif x != 3 goto 4\nreturn', '').values!;
    expect(p.stmts.map((s) => [s.def, s.use, s.succ])).toEqual([
      [['x'], ['y'], [2]],
      [[], ['x'], [3, 1]],
      [[], ['x'], [4]],
      [[], [], []],
    ]);
  });

  it('agrees with a path search on random programs', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const V = ['a', 'b', 'c', 'd'];
    const pickV = () => V[Math.floor(rnd() * V.length)]!;
    for (let t = 0; t < 150; t++) {
      const n = 3 + Math.floor(rnd() * 10);
      const lines = Array.from({ length: n }, () => {
        const k = rnd();
        if (k < 0.15) return `if ${pickV()} < ${pickV()} goto ${1 + Math.floor(rnd() * n)}`;
        if (k < 0.2) return `goto ${1 + Math.floor(rnd() * n)}`;
        if (k < 0.25) return `return ${pickV()}`;
        return rnd() < 0.5 ? `${pickV()} = ${pickV()} + ${pickV()}` : `${pickV()} = ${Math.floor(rnd() * 9)}`;
      });
      const exit = rnd() < 0.5 ? pickV() : '';
      const p = parseLiveness(lines.join('\n'), exit).values!;
      const r = solveLiveness(p);
      for (let k = 1; k <= n; k++) for (const v of V) expect(r.in[k - 1]!.includes(v)).toBe(liveByPaths(p, k, v));
      expect(r.passes.at(-1)!.changed).toEqual([]);
    }
  });

  it('clear mistakes', () => {
    expect(parseLiveness('  ', '').error).toBe('Type some three-address code, one statement per line, like a = b + c.');
    expect(parseLiveness(Array.from({ length: 17 }, () => 'a = 1').join('\n'), '').error).toBe('Use at most 16 statements.');
    expect(parseLiveness('a = 1\ngoto 9', '').error).toBe('Line 2: "goto 9" must name a line number from 1 to 2.');
    expect(parseLiveness('if a < b goto x', '').error).toBe('Line 1: "goto x" must name a line number from 1 to 1.');
    expect(parseLiveness('if = 2', '').error).toBe('Line 1: "if" is a keyword, not a variable.');
    expect(parseLiveness('a = b ^ c', '').error).toBe('Line 1: "a = b ^ c" is not understood. Use x = y op z, x = y, goto N, if x < y goto N or return x.');
    expect(parseLiveness('a = 1', '2x').error).toBe('"2x" is not a variable name, so it cannot be live at the end.');
  });
});
