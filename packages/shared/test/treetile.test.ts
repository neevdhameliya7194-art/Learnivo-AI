import { describe, expect, it } from 'vitest';
import { TREETILE_EXAMPLES, TREETILE_SET, parseTreeTile, solveTreeTile, treeTileFits, treeTileText, type TreeTileId, type TreeTileNode, type TreeTilePlan } from '../src/treetile';

const run = (expr: string, off: TreeTileId[] = []) => {
  const p = parseTreeTile({ expr, off });
  if (!p.values) throw new Error(p.error);
  return solveTreeTile(p.values);
};
let seed = 21;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const random = (depth: number): string => {
  const k = depth === 0 ? rnd(2) : rnd(7);
  if (k === 0) return ['a', 'b', 'c'][rnd(3)]!;
  if (k === 1) return String([1, 2, 4, 8, 16, 5][rnd(6)]);
  if (k < 4) return `M[${random(depth - 1)}]`;
  return `(${random(depth - 1)} ${['+', '+', '*', '-'][rnd(4)]} ${random(depth - 1)})`;
};
const EXTRA = TREETILE_SET.filter((t) => t.extra).map((t) => t.id);

// A small made-up memory: any address has a value.
const M = (a: number) => ((a * 7919) % 101) - 50;
const REG: Record<string, number> = { a: 13, b: -4, c: 29 };
const value = (n: TreeTileNode): number => {
  if (n.kind === 'reg') return REG[n.name]!;
  if (n.kind === 'const') return n.value;
  if (n.kind === 'mem') return M(value(n.at));
  const [l, r] = [value(n.left), value(n.right)];
  return n.op === '+' ? l + r : n.op === '−' ? l - r : l * r;
};
/** Runs the printed assembly, reading only its text. */
const execute = (plan: TreeTilePlan): number => {
  const R: Record<string, number> = { ...REG };
  let last = '';
  for (const line of plan.code) {
    const [, op, to, rest] = /^(\w+) (\w+), (.*)$/.exec(line.replace(/−/g, '-'))!;
    const v = rest!.match(/-?\w+/g)!.map((w) => (/^-?\d/.test(w) ? Number(w) : R[w]!));
    const [x, y, z] = v as [number, number, number];
    R[to!] = { LI: x, ADD: x + y, SUB: x - y, MUL: x * y, LD: M(x), ADDI: x + y, SLLI: x * 2 ** y, LDO: M(x + y), LDX: M(x + y), SHADD: x + y * z, MADD: x + y * z, ADDM: x + M(y) }[op!]!;
    last = to!;
  }
  return R[last]!;
};

describe('Instruction selection by tree tiling', () => {
  it('an array element: M[a + i × 8] + 5', () => {
    const r = run('M[a + i * 8] + 5');
    expect(r.best.code).toEqual(['SLLI t1, i, 3', 'LDX t2, (a + t1)', 'ADDI t3, t2, 5']);
    expect([r.best.cost, r.simple.cost]).toEqual([4, 9]);
  });

  it('maximal munch is not always the cheapest', () => {
    const r = run('x + M[p + 8]');
    expect(r.best.code).toEqual(['LDO t1, 8(p)', 'ADD t2, x, t1']);
    expect(r.munch.code).toEqual(['ADDI t1, p, 8', 'ADDM t2, x, (t1)']);
    expect([r.best.cost, r.munch.cost]).toEqual([3, 4]);
  });

  it('all three kinds of code compute the right value, on random trees and machines', () => {
    for (let t = 0; t < 600; t++) {
      const expr = random(3);
      const off = EXTRA.filter(() => rnd(3) === 0);
      const p = parseTreeTile({ expr, off });
      if (!p.values) continue;
      const r = solveTreeTile(p.values);
      const want = value(p.values.tree);
      for (const plan of [r.best, r.munch, r.simple]) {
        expect(execute(plan)).toBeCloseTo(want, 6);
        // Every node but the names is covered exactly once.
        const seen = plan.tiles.flatMap((q) => q.covers).sort((a, b) => a - b);
        expect(seen).toEqual(r.steps.map((s) => s.node).sort((a, b) => a - b));
        expect(plan.tiles.some((q) => off.includes(q.tile))).toBe(false);
      }
    }
  });

  it('no cover is cheaper: every possible cover of small trees is priced', () => {
    const all = (n: TreeTileNode, off: TreeTileId[]): number[] => (n.kind === 'reg' ? [0] : treeTileFits(n, off).flatMap((f) => f.inputs.reduce<number[]>((sums, q) => sums.flatMap((s) => all(q, off).map((v) => s + v)), [TREETILE_SET.find((x) => x.id === f.tile)!.cost])));
    let beaten = 0;
    for (let t = 0; t < 300; t++) {
      const off = EXTRA.filter(() => rnd(4) === 0);
      const p = parseTreeTile({ expr: random(3), off });
      if (!p.values || p.values.tree.id > 9) continue;
      const r = solveTreeTile(p.values);
      const costs = all(p.values.tree, off);
      expect(r.best.cost).toBe(costs.reduce((a, b) => Math.min(a, b)));
      expect(costs).toContain(r.munch.cost);
      if (r.munch.cost > r.best.cost) beaten++;
    }
    expect(beaten).toBeGreaterThan(3);
  });

  it('text and tree agree', () => {
    for (const e of ['a − (b − c)', 'a − b − c', '(a + b) × c', 'a × (b × c)', 'a + b × c', 'a − b × (c + 1)', 'M[a + 4] × 2']) expect(treeTileText(parseTreeTile({ expr: e, off: [] }).values!.tree)).toBe(e);
  });

  it('examples work and mistakes are explained', () => {
    for (const e of TREETILE_EXAMPLES) expect(parseTreeTile(e.fields).error).toBeUndefined();
    const err = (expr: string) => parseTreeTile({ expr, off: [] }).error;
    expect(err(' ')).toBe('Type an expression, such as M[a + i * 8] + 5.');
    expect(err('a / 2')).toBe('Cannot read "/ 2". Use names of up to 3 characters, whole numbers, + - * ( ) and M[ ].');
    expect(err('a +')).toBe('The expression stops too early.');
    expect(err('(a + 2')).toBe('A ")" is missing.');
    expect(err('a b')).toBe('"b" cannot stand there.');
    expect(err('a + * 2')).toBe('"*" cannot stand there.');
    expect(err('a + 1000')).toBe('Constants go up to 999.');
    expect(err('a')).toBe('A single name is already in a register. Add an operation.');
    expect(err(Array(12).fill('a').join('+'))).toBe('Use at most 21 names, numbers and operations.');
  });
});
