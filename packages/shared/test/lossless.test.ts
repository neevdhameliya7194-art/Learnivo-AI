import { describe, expect, it } from 'vitest';
import { closure, type Fd } from '../src/dblab';
import { parseLossless, solveLossless, tableauCell } from '../src/lossless';

const run = (...a: Parameters<typeof parseLossless>) => {
  const p = parseLossless(...a);
  if (!p.values) throw new Error(p.error);
  return solveLossless(p.values);
};
const show = (t: number[][]) => t.map((row) => row.map(tableauCell).join(' '));

/** Seeded random numbers so failures can be replayed. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Brute force: X⁺ under the union of the projections of F⁺ onto each relation. */
function preservedBrute(attrs: string[], fds: Fd[], rels: string[][], f: Fd): boolean {
  const g: Fd[] = [];
  for (const r of rels) {
    for (let mask = 1; mask < 1 << r.length; mask++) {
      const x = r.filter((_, i) => mask & (1 << i));
      const rhs = closure(x, fds).result.filter((a) => r.includes(a));
      g.push({ lhs: x, rhs });
    }
  }
  const reach = closure(f.lhs, g, attrs).result;
  return f.rhs.every((a) => reach.includes(a));
}

describe('Lossless join and dependency preservation', () => {
  it('textbook two-relation cases match the R1 ∩ R2 rule', () => {
    const good = run('A B C', 'A -> B', 'AB; AC');
    expect(good.lossless).toBe(true);
    expect(good.answer).toBe('Lossless: row 2 of the tableau becomes all a. Dependency preserving.');
    expect(good.binary).toBe('R1 ∩ R2 = A and (A)⁺ = AB, which contains all of R1, so the common attributes are a key of it: lossless.');
    expect(good.steps.map((s) => s.note)).toEqual(['A → B: rows 1 and 2 agree on A, so B: b2 becomes a.']);
    expect(show(good.start)).toEqual(['a a b1', 'a b2 a']);
    const bad = run('A B C', 'A -> B', 'AB; BC');
    expect(bad.lossless).toBe(false);
    expect(bad.steps).toEqual([]);
    expect(bad.binary).toBe('R1 ∩ R2 = B and (B)⁺ = B, which contains neither R1 nor R2: lossy.');
    expect(run('A B C D', 'A -> B\nC -> D', 'AB; CD').binary).toBe('R1 and R2 share no attribute, so their join is a cross product: lossy.');
  });

  it('solves the classic five-relation chase example', () => {
    const r = run('A B C D E', 'A -> C\nB -> C\nC -> D\nDE -> C\nCE -> A', 'AD; AB; BE; CDE; AE');
    expect(r.lossless).toBe(true);
    expect(r.fullRow).toBe(2);
    expect(show(r.final)[2]).toBe('a a a a a');
    expect(r.steps).toHaveLength(9);
    expect(r.steps[6]!.note).toBe('DE → C: rows 3 and 4 agree on DE, so C: b1 becomes a.');
    expect(r.lost).toEqual(['A → C', 'B → C', 'CE → A']);
    expect(r.answer).toBe('Lossless: row 3 of the tableau becomes all a. Not dependency preserving: A → C, B → C, CE → A are lost.');
  });

  it('finds a dependency preserved only through several projections', () => {
    const r = run('A B C D', 'A -> B\nB -> C\nC -> D\nD -> A', 'AB; BC; CD');
    expect(r.preserving).toBe(true);
    expect(r.checks[3]!.note).toBe('No single relation holds D → A, but following the projections from D reaches ABCD, which includes A: preserved.');
    expect(r.checks[0]!.inside).toBe(0);
    expect(r.lossless).toBe(true);
  });

  it('agrees with the R1 ∩ R2 rule and a brute-force F⁺ projection on random cases', () => {
    const attrs = ['A', 'B', 'C', 'D', 'E'];
    const r = rng(42);
    const pickSet = () => attrs.filter(() => r() < 0.4);
    for (let t = 0; t < 300; t++) {
      const fds: Fd[] = [];
      for (let k = 0; k < 1 + Math.floor(r() * 4); k++) {
        const lhs = pickSet();
        const rhs = pickSet().filter((a) => !lhs.includes(a));
        if (lhs.length && rhs.length) fds.push({ lhs, rhs });
      }
      const n = 2 + Math.floor(r() * 2);
      const rels = Array.from({ length: n }, () => pickSet());
      rels[0] = [...new Set([...rels[0]!, ...attrs.filter((a) => !rels.some((x) => x.includes(a)))])];
      if (rels.some((x) => !x.length)) continue;
      const fdText = fds.map((f) => `${f.lhs.join('')} -> ${f.rhs.join('')}`).join('\n');
      const out = run(attrs.join(' '), fdText, rels.map((x) => x.join('')).join('; '));
      if (n === 2) expect(out.lossless).toBe(out.binary!.endsWith('lossless.'));
      for (const [i, f] of fds.entries()) expect(out.checks[i]!.preserved).toBe(preservedBrute(attrs, fds, out.input.rels, f));
    }
  });

  it('accepts named relations and multi-letter attributes', () => {
    const r = run('R(id, name, dept, head)', 'id -> name, dept\ndept -> head', 'R1(id, name, dept); R2(dept, head)');
    expect(r.input.rels).toEqual([['id', 'name', 'dept'], ['dept', 'head']]);
    expect(r.lossless).toBe(true);
    expect(r.preserving).toBe(true);
  });

  it('explains every mistake', () => {
    expect(parseLossless('', 'A -> B', 'AB; BC').error).toBe('List the attributes of the relation, for example A B C D.');
    expect(parseLossless('A B C', 'A B', 'AB; BC').error).toBe('Line 1: write a dependency as "AB -> C".');
    expect(parseLossless('A B C', 'A -> B', 'ABC').error).toBe('A decomposition needs at least 2 relations, separated by ";", for example AB; BC.');
    expect(parseLossless('A B C', 'A -> B', 'A; B; C; A; B; C; A').error).toBe('Use at most 6 relations.');
    expect(parseLossless('A B C', 'A -> B', 'AB; R2()').error).toBe('Relation 2 has no attributes.');
    expect(parseLossless('A B C', 'A -> B', 'AB; CX').error).toBe('Relation 2: "X" is not one of the attributes (ABC).');
    expect(parseLossless('A B C D', 'A -> B', 'AB; BC').error).toBe('The relations must together contain every attribute; D is missing.');
  });
});
