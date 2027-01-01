import { describe, expect, it } from 'vitest';
import { parseNulls, solveNulls, tvAnd, tvNot, tvOr, type Tv } from '../src/nulls';

const TABLE = 'name, dept, salary, bonus\nAsha, CS, 60000, 5000\nRavi, EE, 45000, NULL\nMeera, NULL, 52000, 2000\nKiran, CS, NULL, NULL\nSara, ME, 38000, 0\nDev, EE, 70000, 1000';
const run = (where: string, table = TABLE) => {
  const p = parseNulls(table, where);
  if (!p.values) throw new Error(p.error);
  return solveNulls(p.values);
};
const results = (r: ReturnType<typeof solveNulls>) => r.rows.map((x) => x.result).join('');

describe('NULLs and three-valued logic', () => {
  it('Kleene truth tables for AND, OR and NOT', () => {
    const v: Tv[] = ['T', 'U', 'F'];
    expect(v.map((a) => v.map((b) => tvAnd(a, b)).join('')).join(' ')).toBe('TUF UUF FFF');
    expect(v.map((a) => v.map((b) => tvOr(a, b)).join('')).join(' ')).toBe('TTT TUU TUF');
    expect(v.map(tvNot).join('')).toBe('FUT');
  });

  it('OR with a TRUE side is TRUE even when the other side is UNKNOWN', () => {
    const r = run("salary > 50000 OR dept = 'CS'");
    expect(results(r)).toBe('TFTTFT');
    expect(r.answer).toBe('WHERE keeps 4 of 6 rows: 2 rows are FALSE and 0 rows UNKNOWN. WHERE NOT (…) keeps only the 2 FALSE, so every row is in one result or the other.');
  });

  it('a row with a NULL is in neither WHERE c nor WHERE NOT c', () => {
    const r = run("NOT (dept = 'CS')");
    expect(results(r)).toBe('FTUFTT');
    expect(r.answer).toBe('WHERE keeps 3 of 6 rows: 2 rows are FALSE and 1 row UNKNOWN. WHERE NOT (…) keeps only the 2 FALSE, so 1 row is in neither.');
  });

  it('IS NULL is never UNKNOWN; = NULL always is', () => {
    expect(results(run('bonus IS NULL'))).toBe('FTFTFF');
    expect(results(run('bonus IS NOT NULL'))).toBe('TFTFTT');
    expect(results(run('bonus = NULL'))).toBe('UUUUUU');
  });

  it('the NOT IN trap: a NULL in the list means no row is ever kept', () => {
    const r = run("dept NOT IN ('CS', NULL)");
    expect(results(r)).toBe('FUUFUU');
    expect(r.kept).toBe(0);
    expect(results(run("dept NOT IN ('CS')"))).toBe('FTUFTT');
    expect(results(run("dept IN ('CS', 'EE') AND bonus > 500"))).toBe('TUUUFT');
  });

  it('agrees with min/max on 0, ½ and 1 for random conditions, and every row is TRUE, FALSE or UNKNOWN once', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const atoms = ["salary > 50000", "dept = 'CS'", 'bonus IS NULL', 'bonus < 1500', "dept <> 'EE'", "dept IN ('ME', NULL)"];
    const num = (t: Tv) => (t === 'T' ? 1 : t === 'U' ? 0.5 : 0);
    for (let t = 0; t < 80; t++) {
      const pickA = () => Math.floor(rnd() * atoms.length);
      const a = pickA();
      const b = pickA();
      const c = pickA();
      const shape = Math.floor(rnd() * 3);
      const where = shape === 0 ? `${atoms[a]} AND (${atoms[b]} OR NOT ${atoms[c]})` : shape === 1 ? `NOT (${atoms[a]} OR ${atoms[b]}) OR ${atoms[c]}` : `(${atoms[a]} OR ${atoms[b]}) AND ${atoms[c]}`;
      const r = run(where);
      for (const row of r.rows) {
        const [x, y, z] = row.atoms.map(num) as [number, number, number];
        const want = shape === 0 ? Math.min(x, Math.max(y, 1 - z)) : shape === 1 ? Math.max(1 - Math.max(x, y), z) : Math.min(Math.max(x, y), z);
        expect(num(row.result)).toBe(want);
      }
      expect(r.kept + r.falseRows + r.unknown).toBe(6);
      const neg = run(`NOT (${where})`);
      expect(neg.kept).toBe(r.falseRows);
      expect(neg.unknown).toBe(r.unknown);
    }
  });

  it('clear mistakes', () => {
    expect(parseNulls('a, b', 'a = 1').error).toBe('Type a header row of column names, then one row per line.');
    expect(parseNulls('a, b c\n1, 2', 'a = 1').error).toBe('"b c" is not a column name: use one word of letters, digits and _.');
    expect(parseNulls('a, A\n1, 2', 'a = 1').error).toBe('Column a appears twice.');
    expect(parseNulls('a, b\n1, 2, 3', 'a = 1').error).toBe('Row 1 has 3 values but there are 2 columns.');
    expect(parseNulls('a\n' + '1\n'.repeat(13), 'a = 1').error).toBe('Use at most 12 rows.');
    expect(parseNulls(TABLE, '  ').error).toBe('Type a condition such as salary > 50000.');
    expect(parseNulls(TABLE, "dept = 'CS").error).toBe("A string is not closed with '.");
    expect(parseNulls(TABLE, 'age > 3').error).toBe('Unknown column "age". The columns are name, dept, salary, bonus.');
    expect(parseNulls(TABLE, 'salary 5').error).toBe('After salary put a comparison (=, <>, <, <=, >, >=), IS NULL or IN.');
    expect(parseNulls(TABLE, 'bonus IS 5').error).toBe('IS must be followed by NULL or NOT NULL.');
    expect(parseNulls(TABLE, '(salary > 5').error).toBe('A bracket is not closed.');
    expect(parseNulls(TABLE, 'salary > 5 AND').error).toBe('The condition ends too early: a comparison is missing.');
    expect(parseNulls(TABLE, "dept IN 'CS'").error).toBe("IN needs a list in brackets, such as dept IN ('CS', 'EE').");
    expect(parseNulls(TABLE, 'salary > 5 salary').error).toBe('"salary" is out of place.');
  });
});
