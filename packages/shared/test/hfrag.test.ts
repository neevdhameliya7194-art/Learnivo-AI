import { describe, expect, it } from 'vitest';
import { hfHolds, hfNot, hfPossible, parseHf, solveHf, type HfPred } from '../src/hfrag';

const table = 'id, city, salary\n1, Pune, 30000\n2, Delhi, 52000\n3, Pune, 61000\n4, Surat, 28000';
const run = (preds: string, query = '', t = table) => {
  const p = parseHf({ table: t, preds, query });
  if (!p.values) throw new Error(p.error);
  return solveHf(p.values);
};

describe('Horizontal fragmentation', () => {
  it('two independent predicates', () => {
    const r = run('city = Pune\nsalary > 50000');
    expect(r.fragments.map((f) => [f.name, f.condition, f.rows])).toEqual([
      ['F1', 'city = Pune and salary > 50000', [2]],
      ['F2', 'city = Pune and salary ≤ 50000', [0]],
      ['F3', 'city ≠ Pune and salary > 50000', [1]],
      ['F4', 'city ≠ Pune and salary ≤ 50000', [3]],
    ]);
    expect(r.answer).toBe('2 predicates give 4 minterms. The table splits into 4 fragments.');
  });

  it('drops contradictions and shortens what is left', () => {
    const r = run('city = Pune; city = Delhi', "city = 'Pune'");
    expect(r.impossible.map((m) => m.full)).toEqual(['city = Pune and city = Delhi']);
    expect(r.fragments.map((f) => f.condition)).toEqual(['city = Pune', 'city = Delhi', 'city ≠ Pune and city ≠ Delhi']);
    expect(r.fragments.map((f) => f.needed)).toEqual([true, false, false]);
    const s = run('salary < 30000; salary < 60000', 'salary >= 60000');
    expect(s.fragments.map((f) => f.condition)).toEqual(['salary < 30000', 'salary ≥ 30000 and salary < 60000', 'salary ≥ 60000']);
    expect(s.fragments.map((f) => f.needed)).toEqual([false, false, true]);
    expect(run('salary > 90000').answer).toBe('1 predicate gives 2 minterms. The table splits into 2 fragments, 1 of them empty now.');
  });

  it('random tables: every row in exactly one fragment, and queries find all their rows', () => {
    let seed = 13;
    const rnd = (n: number) => ((seed = (seed * 16807) % 2147483647), seed % n);
    const pred = () => (rnd(2) ? `a ${['<', '<=', '>', '>=', '=', '<>'][rnd(6)]} ${rnd(8)}` : `b ${rnd(2) ? '=' : '!='} ${'xyz'[rnd(3)]}`);
    let ran = 0;
    for (let t = 0; t < 600; t++) {
      const rows = Array.from({ length: 1 + rnd(12) }, () => `${rnd(8)}, ${'xyzw'[rnd(4)]}`);
      const p = parseHf({ table: `a, b\n${rows.join('\n')}`, preds: Array.from({ length: 1 + rnd(4) }, pred).join('\n'), query: pred() });
      if (!p.values) continue;
      ran++;
      const r = solveHf(p.values);
      expect(r.fragments.length + r.impossible.length).toBe(r.minterms);
      expect(r.fragments.flatMap((f) => f.rows).sort((x, y) => x - y)).toEqual(rows.map((_, i) => i));
      rows.forEach((row, i) => {
        const [a, b] = row.split(', ');
        const f = r.fragments[r.home[i]!]!;
        const value = (q: HfPred) => (q.col ? b! : Number(a));
        expect(f.signs).toEqual(p.values!.preds.map((q) => hfHolds(q, value(q))));
        if (p.values!.query.every((q) => hfHolds(q, value(q)))) expect(f.needed).toBe(true);
      });
      // Brute force over a fine grid of rows: possible exactly when some row fits, and the short form means the same.
      const grid = Array.from({ length: 41 }, (_, i) => (i - 4) / 4).flatMap((a) => ['x', 'y', 'z', 'w'].map((b) => [a, b] as const));
      const fits = (signs: boolean[]) => grid.filter(([a, b]) => p.values!.preds.every((q, i) => hfHolds(q, q.col ? b : a) === signs[i])).length;
      r.impossible.forEach((m) => expect(fits(m.signs)).toBe(0));
      r.fragments.forEach((f) => {
        expect(fits(f.signs)).toBeGreaterThan(0);
        const short = f.condition.split(' and ').map((s) => (parseHf({ table: 'a, b\n1, x', preds: s, query: '' }).values!.preds[0]!));
        expect(grid.filter(([a, b]) => short.every((q) => hfHolds(q, q.col ? b : a))).length).toBe(fits(f.signs));
      });
    }
    expect(ran).toBeGreaterThan(300);
  }, 30_000);

  it('opposites and contradictions', () => {
    const p = parseHf({ table, preds: 'salary >= 10', query: '' }).values!.preds[0]!;
    expect(hfNot(p).text).toBe('salary < 10');
    expect(hfPossible([p, hfNot(p)])).toBe(false);
  });

  it('clear mistakes', () => {
    const e = (o: { table?: string; preds?: string; query?: string }) => parseHf({ table, preds: 'city = Pune', query: '', ...o }).error;
    expect(e({ table: 'a, b' })).toBe('Type the column names in the first line and at least one row below it.');
    expect(e({ table: 'a, b c\n1, 2' })).toBe('"b c" is not a column name. Use letters, digits and _ only.');
    expect(e({ table: 'a, A\n1, 2' })).toBe('Two columns have the same name.');
    expect(e({ table: 'a, city\n1, x\n2' })).toBe('Row 2 needs 2 values with commas between them.');
    expect(e({ table: 'a, b, c, d, e, f\n1, 2, 3, 4, 5, 6' })).toBe('Use at most 5 columns and 12 rows.');
    expect(e({ preds: 'town = Pune' })).toBe('"town = Pune" is not a condition on a column. Type one such as salary = 30000.');
    expect(e({ preds: 'salary > much' })).toBe('salary holds numbers, so "much" does not fit.');
    expect(e({ preds: 'city > Pune' })).toBe('city holds text. Use = or ≠ with it.');
    expect(e({ preds: '' })).toBe('Type 1 to 4 predicates, one per line.');
    expect(e({ preds: 'salary > 5; salary <= 5' })).toBe('"salary ≤ 5" says the same as an earlier predicate, or its opposite. Leave it out.');
    expect(e({ query: 'salary > 5 and salary < 5' })).toBe('The query contradicts itself, so it needs no fragment at all.');
  });
});
