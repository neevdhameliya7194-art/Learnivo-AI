import { describe, expect, it } from 'vitest';
import { parseFdEquiv, solveFdEquiv } from '../src/fdequiv';
import type { Fd } from '../src/dblab';

const run = (...a: Parameters<typeof parseFdEquiv>) => {
  const p = parseFdEquiv(...a);
  if (!p.values) throw new Error(p.error);
  return solveFdEquiv(p.values);
};

// Independent check by two-row relations: F implies X → Y exactly when every agreement set S
// (the attributes on which two tuples agree) that satisfies all of F also satisfies X → Y.
function impliesByTwoRows(attrs: string[], fds: Fd[], fd: Fd): boolean {
  const n = attrs.length;
  const ok = (s: Set<string>, d: Fd) => !d.lhs.every((a) => s.has(a)) || d.rhs.every((a) => s.has(a));
  for (let mask = 0; mask < 1 << n; mask++) {
    const s = new Set(attrs.filter((_, i) => mask & (1 << i)));
    if (fds.every((d) => ok(s, d)) && !ok(s, fd)) return false;
  }
  return true;
}

describe('Equivalence of functional dependency sets', () => {
  it('textbook pair: F = {A→C, AC→D, E→AD, E→H} and G = {A→CD, E→AH} are equivalent', () => {
    const r = run('A C D E H', 'A -> C\nAC -> D\nE -> AD\nE -> H', 'A -> CD\nE -> AH');
    expect(r.equivalent).toBe(true);
    expect(r.answer).toBe('F and G are equivalent: each set implies every dependency of the other, so F⁺ = G⁺.');
    expect(r.rows[0]!.note).toBe('A → CD from G: (A)⁺ under F = ACD, which contains CD, so F implies it.');
    expect(r.rows.map((x) => x.from)).toEqual(['G', 'G', 'F', 'F', 'F', 'F']);
    expect(r.rows[1]!.closure).toEqual(['A', 'C', 'D', 'E', 'H']);
  });

  it('one-way cover: F = {A→B, B→C} covers G = {A→B, A→C} but not the other way', () => {
    const r = run('A B C', 'A -> B; B -> C', 'A -> B; A -> C');
    expect([r.fCoversG, r.gCoversF, r.equivalent]).toEqual([true, false, false]);
    expect(r.answer).toBe('F covers G, but G does not cover F (G cannot derive B → C), so they are not equivalent.');
    const bc = r.rows.find((x) => x.fd === 'B → C')!;
    expect(bc.note).toBe('B → C from F: (B)⁺ under G = B, which lacks C, so G does not imply it.');
    expect(bc.missing).toEqual(['C']);
    const swapped = run('A B C', 'A -> B; A -> C', 'A -> B; B -> C');
    expect(swapped.answer).toBe('G covers F, but F does not cover G (F cannot derive B → C), so they are not equivalent.');
  });

  it('neither covers the other, and multi-letter attribute names work', () => {
    const r = run('A B C', 'A -> B', 'B -> C');
    expect(r.answer).toBe('Neither set covers the other: F cannot derive B → C and G cannot derive A → B.');
    const named = run('R(id, name, dept, head)', 'id -> dept\ndept -> head', 'id -> dept, head\ndept -> head');
    expect(named.equivalent).toBe(true);
    expect(named.rows[0]!.fd).toBe('id → dept, head');
  });

  it('agrees with the two-row relation test on random sets', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const attrs = ['A', 'B', 'C', 'D', 'E'];
    const randFd = (): Fd => {
      const lhs = attrs.filter(() => rnd() < 0.35);
      if (!lhs.length) lhs.push(attrs[Math.floor(rnd() * 5)]!);
      const rhs = [attrs[Math.floor(rnd() * 5)]!];
      return { lhs, rhs };
    };
    let equal = 0;
    for (let t = 0; t < 150; t++) {
      const f = Array.from({ length: 1 + Math.floor(rnd() * 4) }, randFd);
      const g = Array.from({ length: 1 + Math.floor(rnd() * 4) }, randFd);
      const r = solveFdEquiv({ attrs, f, g });
      for (const row of r.rows) {
        const other = row.under === 'F' ? f : g;
        expect(row.implied).toBe(impliesByTwoRows(attrs, other, { lhs: row.lhs, rhs: row.rhs }));
      }
      expect(r.equivalent).toBe(g.every((d) => impliesByTwoRows(attrs, f, d)) && f.every((d) => impliesByTwoRows(attrs, g, d)));
      if (r.equivalent) equal++;
    }
    expect(equal).toBeGreaterThan(0);
  });

  it('clear mistakes', () => {
    expect(parseFdEquiv('A B', '', 'A -> B').error).toBe('Set F needs at least one dependency, such as A -> B.');
    expect(parseFdEquiv('A B', 'A -> B', ' ').error).toBe('Set G needs at least one dependency, such as A -> B.');
    expect(parseFdEquiv('', 'A -> B', 'A -> B').error).toBe('List the attributes of the relation, for example A B C D.');
    expect(parseFdEquiv('A B', 'A B', 'A -> B').error).toBe('F: Line 1: write a dependency as "AB -> C".');
    expect(parseFdEquiv('A B', 'A -> B', 'A -> Z').error).toBe('G: Line 1: "Z" is not one of the attributes (AB).');
    const many = Array.from({ length: 13 }, () => 'A -> B').join('\n');
    expect(parseFdEquiv('A B', many, 'A -> B').error).toBe('Use at most 12 dependencies in each set.');
  });
});
