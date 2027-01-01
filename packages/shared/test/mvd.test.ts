import { describe, expect, it } from 'vitest';
import { parseMvd, solveMvd } from '../src/mvd';

const run = (...a: Parameters<typeof parseMvd>) => {
  const p = parseMvd(...a);
  if (!p.values) throw new Error(p.error);
  return solveMvd(p.values);
};

const CTB = 'DB, Smith, Korth; DB, Smith, Navathe; DB, Jones, Korth; DB, Jones, Navathe; OS, Galvin, Silberschatz; OS, Galvin, Tanenbaum';

describe('Multivalued dependencies and 4NF', () => {
  it('the course–teacher–book table: the MVD holds and the table breaks 4NF', () => {
    const r = run('Course, Teacher, Book', CTB, 'Course ->> Teacher');
    expect(r.holds).toBe(true);
    expect(r.fd).toBe(false);
    expect(r.violates4nf).toBe(true);
    expect(r.groups.map((g) => [g.key, g.yValues.join('|'), g.zValues.join('|')])).toEqual([
      ['DB', 'Smith|Jones', 'Korth|Navathe'],
      ['OS', 'Galvin', 'Silberschatz|Tanenbaum'],
    ]);
    expect(r.r1).toEqual({ attrs: ['Course', 'Teacher'], rows: [['DB', 'Smith'], ['DB', 'Jones'], ['OS', 'Galvin']] });
    expect(r.r2.rows).toHaveLength(4);
    expect(r.answer).toBe('Course ↠ Teacher holds and is not trivial, and Course is not a superkey, so the table breaks 4NF. Split it into (Course, Teacher) and (Course, Book): the join gives back exactly the 6 rows.');
    // The complement Course ↠ Book holds too.
    expect(run('Course, Teacher, Book', CTB, 'Course ->> Book').holds).toBe(true);
  });

  it('a missing row breaks the MVD and shows up as a spurious join row', () => {
    const r = run('Course, Teacher, Book', 'DB, Smith, Korth; DB, Smith, Navathe; DB, Jones, Korth', 'Course ↠ Teacher');
    expect(r.holds).toBe(false);
    expect(r.missing).toEqual([['DB', 'Jones', 'Navathe']]);
    expect(r.joinRows).toBe(4);
    expect(r.answer).toBe('Course ↠ Teacher does not hold: 1 row is missing, such as (DB, Jones, Navathe). Splitting into (Course, Teacher) and (Course, Book) would join back to 4 rows, 1 of them spurious.');
  });

  it('FDs, superkeys and trivial MVDs', () => {
    const fd = run('Emp, Dept, Skill', 'Ann, CS, Java; Ann, CS, SQL; Bob, EE, VLSI', 'Emp ->> Dept');
    expect(fd.fd).toBe(true);
    expect(fd.answer).toContain('(it is even the functional dependency Emp → Dept)');
    const sk = run('Id, Name, City', '1, Ann, Pune; 2, Bob, Pune', 'Id ->> Name');
    expect(sk.answer).toBe('Id ↠ Name holds, but every Id value appears once, so Id is a superkey of this table and 4NF is not broken.');
    expect(run('A, B', 'x, 1; x, 2', 'A ->> B').answer).toBe('A ↠ B is trivial: X ∪ Y is every attribute, so it holds in any table and never breaks 4NF.');
  });

  it('agrees with the swap definition and the natural join on random tables', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 200; t++) {
      const n = 3 + Math.floor(rnd() * 2);
      const attrs = ['A', 'B', 'C', 'D'].slice(0, n);
      const set = new Map<string, string[]>();
      const count = 1 + Math.floor(rnd() * 10);
      for (let i = 0; i < count; i++) {
        const row = attrs.map((_, j) => String(Math.floor(rnd() * (j === 0 ? 2 : 3))));
        set.set(row.join(','), row);
      }
      const rows = [...set.values()];
      const yCol = 1 + Math.floor(rnd() * (n - 1));
      const r = run(attrs.join(', '), rows.map((x) => x.join(', ')).join('; '), `A ->> ${attrs[yCol]}`);
      // Swap definition: for t1, t2 agreeing on X, (X, Y of t1, Z of t2) is a row.
      const has = (row: string[]) => rows.some((q) => q.join(',') === row.join(','));
      let swapOk = true;
      for (const t1 of rows)
        for (const t2 of rows) {
          if (t1[0] !== t2[0]) continue;
          const t3 = t2.slice();
          t3[yCol] = t1[yCol]!;
          if (!has(t3)) swapOk = false;
        }
      expect(r.holds).toBe(swapOk);
      // The natural join of the projections, by nested loops.
      let joined = 0;
      for (const a of r.r1.rows) for (const b of r.r2.rows) if (a[0] === b[0]) joined++;
      expect(r.joinRows).toBe(joined);
      expect(r.missing.every((m) => !has(m))).toBe(true);
    }
  });

  it('clear mistakes', () => {
    expect(parseMvd('A', 'x', 'A ->> A').error).toBe('List 2 to 6 attributes separated by commas, such as Course, Teacher, Book.');
    expect(parseMvd('A, 2B', 'x, y', 'A ->> 2B').error).toBe('"2B" is not an attribute name. Use a letter followed by letters, digits or _.');
    expect(parseMvd('A, a', 'x, y', 'A ->> a').error).toBe('Each attribute name must be different.');
    expect(parseMvd('A, B', ' ', 'A ->> B').error).toBe('Type at least one row, values separated by commas and rows by semicolons.');
    expect(parseMvd('A, B', 'x', 'A ->> B').error).toBe('Row 1 has 1 value; it needs 2, one per attribute.');
    expect(parseMvd('A, B', 'x, ', 'A ->> B').error).toBe('Row 1: each value needs 1 to 12 characters.');
    expect(parseMvd('A, B', 'x, y; x, y', 'A ->> B').error).toBe('Row 2 repeats row 1; a relation has no duplicate rows.');
    expect(parseMvd('A, B', Array.from({ length: 21 }, (_, i) => `x, ${i}`).join(';'), 'A ->> B').error).toBe('Use at most 20 rows.');
    expect(parseMvd('A, B', 'x, y', 'A -> B').error).toBe('Write the dependency as X ->> Y, such as Course ->> Teacher.');
    expect(parseMvd('A, B', 'x, y', ' ->> B').error).toBe('Name at least one attribute on the left side of ↠.');
    expect(parseMvd('A, B', 'x, y', 'A ->> C').error).toBe('"C" is not one of the attributes A, B.');
    expect(parseMvd('A, B', 'x, y', 'A ->> A, B').error).toBe('Keep X and Y apart: an attribute cannot be on both sides.');
  });
});
