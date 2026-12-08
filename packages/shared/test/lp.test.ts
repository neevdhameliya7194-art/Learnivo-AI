import { describe, expect, it } from 'vitest';
import { parseLp, solveLp } from '../src/lp';

const solve = (objective: string, constraints: string) => solveLp(parseLp(objective, constraints).problem!);
const pts = (r: ReturnType<typeof solve>) => r.corners.map((p) => [p.x, p.y, p.z]);

describe('linear programming, graphical method', () => {
  it('the classic maximisation: z = 3x + 5y', () => {
    const p = parseLp('max 3x + 5y', 'x <= 4\n2y <= 12\n3x + 2y <= 18').problem!;
    expect(p.objectiveText).toBe('Maximise z = 3x + 5y');
    expect(p.constraints.map((c) => c.text)).toEqual(['x ≤ 4', '2y ≤ 12', '3x + 2y ≤ 18']);
    const r = solveLp(p);
    expect(r.status).toBe('optimal');
    expect(pts(r)).toEqual([[0, 0, 0], [0, 6, 30], [2, 6, 36], [4, 0, 12], [4, 3, 27]]);
    expect(r.answer).toBe('Maximum z = 36 at (2, 6)');
    expect(r.notes).toEqual([]);
    const outside = r.points.find((q) => q.x === 4 && q.y === 6)!;
    expect(outside.feasible).toBe(false);
    expect(outside.breaks).toBe('(3)');
    expect(outside.from).toBe('(1) and (2)');
  });
  it('a minimisation over an open region', () => {
    const r = solve('minimise z = 2x + 3y', 'x + y >= 4; x + 3y >= 6');
    expect(pts(r)).toEqual([[0, 4, 12], [3, 1, 9], [6, 0, 12]]);
    expect(r.answer).toBe('Minimum z = 9 at (3, 1)');
    expect(r.notes).toEqual(['The feasible region is open (it has no boundary on one side), but z gets worse in that direction, so the minimum is still at a corner.']);
  });
  it('unbounded, infeasible and many optimal points', () => {
    const u = solve('max x + y', 'x - y <= 2');
    expect(u.status).toBe('unbounded');
    expect(u.answer).toBe('Unbounded: z can be made as large as you like, so there is no maximum.');
    const same = solve('min x + y', 'x - y <= 2');
    expect(same.answer).toBe('Minimum z = 0 at (0, 0)');
    const i = solve('max x + y', 'x + y <= 2\nx + y >= 5');
    expect(i.status).toBe('infeasible');
    expect(i.answer).toBe('No feasible solution: no point satisfies every constraint at once.');
    const m = solve('max 2x + 2y', 'x + y <= 4\nx <= 3');
    expect(m.answer).toBe('Maximum z = 8 at (0, 4) and (3, 1)');
    expect(m.notes).toEqual(['Two corners give the same value, so every point on the edge between them is also optimal (the objective line is parallel to that edge).']);
  });
  it('equalities, fractions and negative coefficients', () => {
    const e = solve('max x + 2y', 'x + y = 4\nx <= 3');
    expect(pts(e)).toEqual([[0, 4, 8], [3, 1, 5]]);
    expect(e.answer).toBe('Maximum z = 8 at (0, 4)');
    const f = solve('max 5x + 4y', '6x + 4y <= 24\nx + 2y <= 6');
    expect(f.answer).toBe('Maximum z = 21 at (3, 1.5)');
    const n = parseLp('min -x - 0.5y', '-x + y ≥ -2\n x ≤ 3').problem!;
    expect(n.objectiveText).toBe('Minimise z = −x − 0.5y');
    expect(n.constraints[0]!.text).toBe('−x + y ≥ −2');
    expect(solveLp(n).status).toBe('unbounded');
  });
  it('explains mistakes', () => {
    expect(parseLp('3x + 5y', 'x <= 4').error).toBe('Start the objective with max or min, like max 3x + 5y.');
    expect(parseLp('max 3a + 5b', 'x <= 4').error).toBe('Write the objective in x and y, like max 3x + 5y.');
    expect(parseLp('max 0x + 0y', 'x <= 4').error).toBe('The objective is 0 everywhere. Give x or y a coefficient.');
    expect(parseLp('max x', '').error).toBe('Type at least one constraint, like x + 2y <= 14.');
    expect(parseLp('max x', 'x + y').error).toBe('"x + y" is not a constraint. Write it like x + 2y <= 14, with a number on the right.');
    expect(parseLp('max x', 'x + y < 4').error).toBe('Use <= or >= (strict < and > have no corner points to test).');
    expect(parseLp('max x', 'x + 2 <= 4').error).toBe('"x + 2" should use only x and y, like x + 2y.');
    expect(parseLp('max x', 'x + x <= 4').error).toBe('"x + x" should use only x and y, like x + 2y.');
    expect(parseLp('max x', 'x<=1\nx<=2\nx<=3\nx<=4\nx<=5\nx<=6\nx<=7').error).toBe('Use at most 6 constraints. (x ≥ 0 and y ≥ 0 are already included.)');
  });
  it('random bounded problems: no feasible grid point beats the answer, and the answer is feasible', () => {
    let seed = 17;
    const rnd = (lo: number, hi: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return lo + (seed % (hi - lo + 1));
    };
    for (let t = 0; t < 200; t++) {
      const sense = rnd(0, 1) ? 'max' : 'min';
      const [p, q] = [rnd(-5, 9), rnd(-5, 9)];
      if (p === 0 && q === 0) continue;
      const cons = [{ a: 1, b: 0, rel: '<=', c: rnd(3, 12) }, { a: 0, b: 1, rel: '<=', c: rnd(3, 12) }];
      for (let k = rnd(1, 3); k > 0; k--) cons.push({ a: rnd(-3, 5), b: rnd(1, 5), rel: rnd(0, 3) ? '<=' : '>=', c: rnd(2, 30) });
      const term = (v: number, name: string) => `${v < 0 ? '-' : '+'} ${Math.abs(v)}${name}`;
      const text = cons.map((k) => `${term(k.a, 'x')} ${term(k.b, 'y')} ${k.rel} ${k.c}`.replace(/^\+ /, '')).join('\n');
      const r = solve(`${sense} ${term(p, 'x')} ${term(q, 'y')}`.replace(`${sense} + `, `${sense} `), text);
      expect(r.status).not.toBe('unbounded');
      const ok = (x: number, y: number) => cons.every((k) => (k.rel === '<=' ? k.a * x + k.b * y <= k.c + 1e-6 : k.a * x + k.b * y >= k.c - 1e-6));
      let bestGrid: number | null = null;
      for (let x = 0; x <= 12; x += 0.25) for (let y = 0; y <= 12; y += 0.25) if (ok(x, y)) {
        const z = p * x + q * y;
        if (bestGrid === null || (sense === 'max' ? z > bestGrid : z < bestGrid)) bestGrid = z;
      }
      if (r.status === 'infeasible') {
        expect(bestGrid).toBeNull();
        continue;
      }
      for (const c of r.corners) expect(ok(c.x, c.y)).toBe(true);
      if (bestGrid !== null) expect(sense === 'max' ? r.value! >= bestGrid - 1e-6 : r.value! <= bestGrid + 1e-6).toBe(true);
      expect(r.best.length).toBeGreaterThan(0);
      expect(Math.abs(p * r.best[0]!.x + q * r.best[0]!.y - r.value!)).toBeLessThan(1e-6);
    }
  });
});
