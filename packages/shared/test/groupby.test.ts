import { describe, expect, it } from 'vitest';
import { fmtGroupBy, parseGroupBy, solveGroupBy, type GroupByCell } from '../src/groupby';

const T1 = 'dept, name, salary\nCSE, Asha, 50\nCSE, Ravi, 40\nECE, Meena, 45\nIT, John, 60\nIT, Sara, 25\nECE, Kiran, 30';
const T2 = 'student, course, marks\nS1, DBMS, 80\nS2, DBMS, NULL\nS3, OS, 70\nS4, OS, 90\nS5, CN, NULL';
const T3 = 'name, city, age\nAnu, Pune, 21\nBen, NULL, 23\nCal, Pune, 19\nDev, Delhi, 22\nEva, , 20';

const run = (t: string, g: string, f: string, a: string, h: string) => {
  const p = parseGroupBy(t, g, f, a, h);
  if (!p.values) throw new Error(p.error);
  return solveGroupBy(p.values);
};

describe('GROUP BY and HAVING', () => {
  it('textbook: SUM per department with HAVING > 80', () => {
    const r = run(T1, 'dept', 'sum', 'salary', '> 80');
    expect(r.groups.map((g) => [g.key, g.value, g.kept])).toEqual([
      ['CSE', 90, true],
      ['ECE', 75, false],
      ['IT', 85, true],
    ]);
    expect(r.answer).toBe('SELECT dept, SUM(salary) FROM t GROUP BY dept HAVING SUM(salary) > 80 returns 2 of 3 groups: CSE 90 and IT 85; ECE 75 fails HAVING.');
  });

  it('NULLs: COUNT(col) skips them, AVG of only NULLs is NULL and fails HAVING', () => {
    expect(run(T2, 'course', 'COUNT', 'marks', '').groups.map((g) => g.value)).toEqual([0, 1, 2]);
    expect(run(T2, 'course', 'COUNT', '*', '').groups.map((g) => g.value)).toEqual([1, 2, 2]);
    const r = run(T2, 'course', 'AVG', 'marks', '>= 75');
    expect(r.groups.map((g) => g.value)).toEqual([null, 80, 80]);
    expect(r.answer).toBe('SELECT course, AVG(marks) FROM t GROUP BY course HAVING AVG(marks) >= 75 returns 2 of 3 groups: DBMS 80 and OS 80; CN NULL fails HAVING (NULL is never true).');
  });

  it('NULL and empty keys form one group, listed last', () => {
    const r = run(T3, 'city', 'COUNT', '*', '');
    expect(r.groups.map((g) => [g.key, g.rows])).toEqual([
      ['Delhi', [3]],
      ['Pune', [0, 2]],
      [null, [1, 4]],
    ]);
    expect(r.answer).toBe('SELECT city, COUNT(*) FROM t GROUP BY city returns 3 rows, one per group: Delhi 1, Pune 2 and NULL 2.');
  });

  it('no group passes, MIN, MAX, numeric keys and every operator', () => {
    expect(run(T1, 'dept', 'MAX', 'salary', '< 10').answer).toBe('SELECT dept, MAX(salary) FROM t GROUP BY dept HAVING MAX(salary) < 10 returns no rows: all 3 groups fail HAVING.');
    expect(run(T1, 'dept', 'MIN', 'salary', '').groups.map((g) => g.value)).toEqual([40, 30, 25]);
    const num = run('y, v\n2, 1.5\n10, −2\n2, 3', 'y', 'AVG', 'v', '');
    expect(num.groups.map((g) => g.key)).toEqual([2, 10]);
    expect(fmtGroupBy(num.groups[1]!.value)).toBe('−2');
    expect(fmtGroupBy(1 / 3)).toBe('0.3333');
    const ops: [string, boolean[]][] = [
      ['>= 85', [true, false, true]],
      ['<= 85', [false, true, true]],
      ['= 85', [false, false, true]],
      ['<> 85', [true, true, false]],
      ['!= 85', [true, true, false]],
      ['< 85', [false, true, false]],
    ];
    for (const [h, want] of ops) expect(run(T1, 'dept', 'SUM', 'salary', h).groups.map((g) => g.kept)).toEqual(want);
  });

  it('matches a direct computation on random tables', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 150; t++) {
      const n = 1 + Math.floor(rnd() * 12);
      const rows: GroupByCell[][] = Array.from({ length: n }, () => [['A', 'B', 'C', null][Math.floor(rnd() * 4)]!, rnd() < 0.2 ? null : Math.floor(rnd() * 21) - 5]);
      const fn = (['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'] as const)[Math.floor(rnd() * 5)]!;
      const r = solveGroupBy({ columns: ['g', 'v'], rows, group: 0, fn, agg: 1, having: { op: '>', value: 3 } });
      for (const key of ['A', 'B', 'C', null]) {
        const vs = rows.filter((x) => x[0] === key).map((x) => x[1]);
        const g = r.groups.find((x) => x.key === key);
        if (!vs.length) {
          expect(g).toBeUndefined();
          continue;
        }
        const nn = vs.filter((v): v is number => v !== null);
        const want = fn === 'COUNT' ? nn.length : !nn.length ? null : fn === 'SUM' ? nn.reduce((a, b) => a + b, 0) : fn === 'AVG' ? nn.reduce((a, b) => a + b, 0) / nn.length : fn === 'MIN' ? Math.min(...nn) : Math.max(...nn);
        expect(g!.value).toBe(want);
        expect(g!.kept).toBe(want !== null && want > 3);
      }
      expect(r.kept).toBe(r.groups.filter((g) => g.kept).length);
    }
  });

  it('every error message', () => {
    expect(parseGroupBy('a, b', 'a', 'COUNT', '*', '').error).toBe('Type a header line of column names, then at least one row.');
    expect(parseGroupBy('a\n1', 'a', 'COUNT', '*', '').error).toBe('The header needs 2 to 5 column names separated by commas.');
    expect(parseGroupBy('a, 2b\n1, 2', 'a', 'COUNT', '*', '').error).toBe('“2b” is not a column name: use a letter then letters, digits or _.');
    expect(parseGroupBy('a, A\n1, 2', 'a', 'COUNT', '*', '').error).toBe('The column A appears twice in the header.');
    expect(parseGroupBy('a, b\n' + '1, 2\n'.repeat(21), 'a', 'COUNT', '*', '').error).toBe('Use at most 20 rows.');
    expect(parseGroupBy('a, b\n1, 2\n3', 'a', 'COUNT', '*', '').error).toBe('Row 2 has 1 value; the header has 2 columns.');
    expect(parseGroupBy(T1, 'city', 'COUNT', '*', '').error).toBe('The GROUP BY column “city” is not a column; the columns are dept, name, salary.');
    expect(parseGroupBy(T1, 'dept', 'MEDIAN', 'salary', '').error).toBe('The aggregate is COUNT, SUM, AVG, MIN or MAX.');
    expect(parseGroupBy(T1, 'dept', 'SUM', '*', '').error).toBe('Only COUNT takes *; SUM needs a column.');
    expect(parseGroupBy(T1, 'dept', 'SUM', 'pay', '').error).toBe('The aggregated column “pay” is not a column; the columns are dept, name, salary.');
    expect(parseGroupBy(T1, 'dept', 'AVG', 'name', '').error).toBe('AVG needs numbers, but name in row 1 is “Asha”.');
    expect(parseGroupBy(T1, 'dept', 'COUNT', 'name', '').error).toBeUndefined();
    expect(parseGroupBy(T1, 'dept', 'SUM', 'salary', 'over 80').error).toBe('HAVING is a comparison and a number, such as > 80 or <> 0, or leave it empty.');
  });
});
