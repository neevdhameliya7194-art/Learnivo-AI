import { describe, expect, it } from 'vitest';
import { aptitudeRng } from '../src/aptitude';
import { COMP_COLS, COMP_EXAMPLES, compHolds, parseComp, solveComp, type CompCol, type CompCond, type CompRow } from '../src/compindex';

const run = (index: string, where: string, order = '') => {
  const p = parseComp({ index, where, order });
  if (!p.values) throw new Error(p.error);
  return solveComp(p.values);
};

describe('composite index', () => {
  it('the leftmost prefix rule', () => {
    expect(run('city, branch, marks', 'city = Pune, branch = CSE')).toMatchObject({ seekCols: ['city', 'branch'], readCount: 3, matchCount: 3 });
    expect(run('city, branch, marks', 'branch = CSE')).toMatchObject({ seekCols: [], readCount: 16, matchCount: 7, uses: ['filter'] });
    expect(run('city, branch, marks', 'city = Pune, marks > 65')).toMatchObject({ seekCols: ['city'], readCount: 6, matchCount: 4, uses: ['find', 'filter'] });
    expect(run('city, marks', 'year = 1, city = Pune')).toMatchObject({ uses: ['row', 'find'], fetched: 6 });
  });

  it('a range ends the search, so equality columns belong first', () => {
    const [bad, good] = [run('marks, city', 'marks >= 60, city = Delhi'), run('city, marks', 'marks >= 60, city = Delhi')];
    expect(bad.matchCount).toBe(good.matchCount);
    expect(bad.readCount).toBeGreaterThan(good.readCount);
    expect(good.readCount).toBe(good.matchCount);
  });

  it('ORDER BY', () => {
    expect(run('city, branch, marks', 'city = Pune, branch = CSE', 'marks').sorted).toBe(true);
    expect(run('city, branch, marks', 'city = Pune', 'marks').sorted).toBe(false);
    expect(run('city, branch, marks', 'city = Pune', 'city, branch').sorted).toBe(true);
    expect(run('city, marks', 'branch = CSE', 'branch').sorted).toBe(true);
    expect(run('city, marks', '', 'city, marks').answer).toBe('There is no condition, so all 16 entries are read. No sorting is needed.');
    expect(run('city', 'city = Pune').sorted).toBeNull();
  });

  it('random indexes, queries and tables', () => {
    const r = aptitudeRng(3);
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
    const some = (n: number) => [...COMP_COLS].sort(() => r() - 0.5).slice(0, n);
    const row = (): CompRow => ({ city: pick(['A', 'B', 'C']), branch: pick(['P', 'Q']), year: pick([1, 2, 3]), marks: pick([10, 20, 30, 40]) });
    for (let n = 0; n < 400; n++) {
      const index = some(1 + Math.floor(r() * 4)) as CompCol[];
      const where = some(Math.floor(r() * 4)).map((col): CompCond => ({ col, op: col === 'city' || col === 'branch' || r() < 0.4 ? '=' : pick(['<', '>', '<=', '>='] as const), value: row()[col] }));
      const order = some(1 + Math.floor(r() * 2)) as CompCol[];
      let unsorted = false;
      for (let k = 0; k < 40; k++) {
        const rows = Array.from({ length: 80 }, row);
        const o = solveComp({ index, where, order }, rows);
        // One unbroken run that holds every match.
        const on = o.read.flatMap((v, i) => (v ? [i] : []));
        if (on.length) expect(on.at(-1)! - on[0]! + 1).toBe(on.length);
        expect(o.match.every((m, i) => !m || o.read[i])).toBe(true);
        expect(o.matchCount).toBe(rows.filter((x) => where.every((q) => compHolds(x, q))).length);
        expect(o.fetched).toBeGreaterThanOrEqual(o.matchCount);
        const key = (x: CompRow) => order.map((c) => String(x[c])).join('|');
        const got = o.entries.filter((_, i) => o.match[i]).map(key);
        const ok = got.every((v, i) => i === 0 || got[i - 1]! <= v);
        if (o.sorted) expect(ok).toBe(true);
        else if (!ok) unsorted = true;
      }
      // “Must be sorted” is really needed for some table, unless a tight range leaves one value.
      const sorted = solveComp({ index, where, order }).sorted;
      const narrow = where.some((q) => q.op !== '=');
      if (!sorted && !narrow) expect(unsorted, JSON.stringify({ index, where, order })).toBe(true);
    }
  }, 30000);

  it('examples parse, and text is matched to the table', () => {
    for (const e of COMP_EXAMPLES) expect(parseComp(e).error).toBeUndefined();
    expect(run('city', 'CITY = pune').matchCount).toBe(6);
    expect(run('city', 'city = Goa').matchCount).toBe(0);
    expect(run('marks', 'marks >= 60, marks < 70').readCount).toBe(4);
  });

  it('clear mistakes', () => {
    const bad = (index: string, where: string, order = '') => parseComp({ index, where, order }).error;
    expect(bad('', 'city = Pune')).toBe('Give the index at least one column.');
    expect(bad('town', 'city = Pune')).toBe('“town” is not a column. The columns are city, branch, year and marks.');
    expect(bad('city, city', 'city = Pune')).toBe('The index names city twice.');
    expect(bad('city', 'city = Pune', 'year, year')).toBe('ORDER BY names year twice.');
    expect(bad('city', 'city Pune')).toBe('“city Pune” should look like city = Pune or marks > 60.');
    expect(bad('city', 'town = Pune')).toBe('“town” is not a column. The columns are city, branch, year and marks.');
    expect(bad('city', 'city > Pune')).toBe('Use = with city.');
    expect(bad('city', 'marks > many')).toBe('Compare marks with a whole number.');
    expect(bad('city', 'marks > 50, marks > 60')).toBe('marks has two conditions that overlap. Use one =, or one lower and one upper limit.');
    expect(bad('city', '')).toBe('Give at least one condition or an ORDER BY column.');
  });
});
