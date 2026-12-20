import { describe, expect, it } from 'vitest';
import { parseAc3, solveAc3, type Ac3Input, type Ac3Op } from '../src/arcconsistency';

const run = (...a: Parameters<typeof parseAc3>) => {
  const p = parseAc3(...a);
  if (!p.values) throw new Error(p.error);
  return solveAc3(p.values);
};

const AU = 'WA ≠ NT, WA ≠ SA, NT ≠ SA, NT ≠ Q, SA ≠ Q, SA ≠ NSW, SA ≠ V, Q ≠ NSW, NSW ≠ V';
const test2 = (x: string, op: Ac3Op, y: string) =>
  op === '≠' ? x !== y : op === '=' ? x === y : op === '<' ? +x < +y : op === '>' ? +x > +y : op === '≤' ? +x <= +y : +x >= +y;

/** Every full assignment that satisfies all constraints. */
function allSolutions(inp: Ac3Input): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  const rec = (i: number, acc: Record<string, string>) => {
    if (i === inp.vars.length) {
      if (inp.constraints.every((c) => test2(acc[c.a]!, c.op, acc[c.b]!))) out.push({ ...acc });
      return;
    }
    for (const v of inp.domains[i]!) rec(i + 1, { ...acc, [inp.vars[i]!]: v });
  };
  rec(0, {});
  return out;
}

describe('AC-3 arc consistency', () => {
  it('Australia with WA red: NT and SA lose red, then backtracking colours the map', () => {
    const r = run('WA: r; NT: r g b; SA: r g b; Q: r g b; NSW: r g b; V: r g b; T: r g b', AU);
    expect(r.domains.slice(0, 3)).toEqual([['r'], ['g', 'b'], ['g', 'b']]);
    expect(r.steps[1]!.note).toBe('Revise NT → WA: r has no support in WA = {r}, so NT = {g, b}.');
    expect(r.answer).toBe('AC-3 makes every arc consistent in 18 revisions, removing 2 values. Backtracking then finds WA = r, NT = g, SA = b, Q = r, NSW = g, V = r, T = r after trying 9 values.');
  });

  it('WA red and Q green: AC-3 alone proves there is no colouring', () => {
    const r = run('WA: r; NT: r g b; SA: r g b; Q: g; NSW: r g b; V: r g b; T: r g b', AU);
    expect(r.wiped).toBe('SA');
    expect(r.steps[6]!.note).toBe('Revise NT → Q: g has no support in Q = {g}, so NT = {b}. Recheck WA → NT, SA → NT.');
    expect(r.answer).toBe('AC-3 empties the domain of SA after 20 arc revisions, so the problem has no solution.');
  });

  it('A < B < C shrinks every domain to one value', () => {
    const r = run('A: 1 2 3; B: 1 2 3; C: 1 2 3', 'A < B, B < C');
    expect(r.domains).toEqual([['1'], ['2'], ['3']]);
    expect(r.steps[2]!.added).toEqual([['A', 'B']]);
    expect(r.solution).toEqual({ A: '1', B: '2', C: '3' });
  });

  it('a triangle with two colours is arc consistent yet has no solution', () => {
    const r = run('X: r g; Y: r g; Z: r g', 'X ≠ Y, Y ≠ Z, X ≠ Z');
    expect(r.removedCount).toBe(0);
    expect(r.solution).toBeUndefined();
    expect(r.answer).toBe('AC-3 makes every arc consistent in 6 revisions, removing 0 values. Backtracking still finds no solution (10 values tried): arc consistency alone could not show it.');
  });

  it('agrees with brute force on random problems', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const ops: Ac3Op[] = ['≠', '=', '<', '>', '≤', '≥'];
    for (let t = 0; t < 250; t++) {
      const nv = 2 + Math.floor(rnd() * 4);
      const vars = Array.from({ length: nv }, (_, i) => `V${i}`);
      const domains = vars.map(() => [1, 2, 3, 4].filter(() => rnd() < 0.75).map(String));
      domains.forEach((d) => d.length || d.push('2'));
      const constraints = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => {
        const a = Math.floor(rnd() * nv);
        let b = Math.floor(rnd() * (nv - 1));
        if (b >= a) b++;
        return { a: vars[a]!, op: ops[Math.floor(rnd() * ops.length)]!, b: vars[b]! };
      });
      const inp = { vars, domains, constraints };
      const r = solveAc3(inp);
      const sols = allSolutions(inp);
      // Sound: AC-3 never removes a value used by some solution.
      for (const s of sols) for (const [i, v] of vars.entries()) if (!r.wiped) expect(r.domains[i]).toContain(s[v]);
      if (r.wiped) expect(sols).toEqual([]);
      // Complete search: a solution exists exactly when one is found, and it is valid.
      expect(r.solution !== undefined).toBe(sols.length > 0);
      if (r.solution) expect(constraints.every((c) => test2(r.solution![c.a]!, c.op, r.solution![c.b]!))).toBe(true);
      // Every arc is consistent at the end.
      if (!r.wiped) {
        for (const c of constraints) {
          const da = r.domains[vars.indexOf(c.a)]!;
          const db = r.domains[vars.indexOf(c.b)]!;
          for (const x of da) expect(db.some((y) => constraints.filter((d) => d.a === c.a && d.b === c.b).every((d) => test2(x, d.op, y)))).toBe(true);
        }
      }
    }
  });

  it('reads several operator spellings', () => {
    const p = parseAc3('A: 1 2; B: {1, 2}', 'A != B; A <= B\nB >= A, A <> B');
    expect(p.values!.constraints.map((c) => c.op)).toEqual(['≠', '≤', '≥', '≠']);
    expect(p.values!.domains[1]).toEqual(['1', '2']);
  });

  it('explains every mistake', () => {
    expect(parseAc3(' ', 'A ≠ B').error).toBe('Give each variable and its values, such as WA: r g b; NT: r g b.');
    expect(parseAc3(Array.from({ length: 11 }, (_, i) => `V${i}: 1`).join(';'), 'V0 ≠ V1').error).toBe('Use at most 10 variables.');
    expect(parseAc3('A 1 2', 'A ≠ B').error).toBe('"A 1 2" needs a colon between the variable and its values, such as X: 1 2 3.');
    expect(parseAc3('1A: 1 2', 'A ≠ B').error).toBe('"1A" is not a variable name. Start with a letter; use letters, digits or _.');
    expect(parseAc3('A: 1; A: 2', 'A ≠ B').error).toBe('Variable A is listed twice.');
    expect(parseAc3('A: ; B: 1', 'A ≠ B').error).toBe('Variable A has no values.');
    expect(parseAc3('A: 1 2 3 4 5 6 7 8 9 10 11', 'A ≠ B').error).toBe('Give A at most 10 values.');
    expect(parseAc3('A: 1 1', 'A ≠ B').error).toBe('A value is repeated in the domain of A.');
    expect(parseAc3('A: 1; B: 2', ' ').error).toBe('Give at least one constraint, such as WA ≠ NT.');
    expect(parseAc3('A: 1; B: 2', Array(31).fill('A ≠ B').join(',')).error).toBe('Use at most 30 constraints.');
    expect(parseAc3('A: 1; B: 2', 'A ~ B').error).toBe('"A ~ B" is not a constraint. Write two variables with ≠, =, <, >, ≤ or ≥ between them, such as A < B.');
    expect(parseAc3('A: 1; B: 2', 'A ≠ C').error).toBe('The constraint "A ≠ C" uses C, which has no domain.');
    expect(parseAc3('A: 1; B: 2', 'A ≠ A').error).toBe('The constraint "A ≠ A" compares A with itself.');
    expect(parseAc3('A: r g; B: 1 2', 'A < B').error).toBe('"A < B" compares sizes, so the values of A must be numbers.');
  });
});
