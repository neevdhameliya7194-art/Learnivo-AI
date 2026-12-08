import { describe, expect, it } from 'vitest';
import { JOIN_KINDS, joinTables, parseRelTable, type JoinKind } from '../src/joins';

const EMP = 'id, name, dept\n1, Asha, 10\n2, Ravi, 20\n3, Meena, 30\n4, John, NULL';
const DEPT = 'dept, dname\n10, CSE\n20, ECE\n40, Civil';
const t = (text: string, name: string) => parseRelTable(text, name).table!;
const join = (kind: JoinKind, l = EMP, r = DEPT) => joinTables(t(l, 'E'), t(r, 'D'), kind).result!;

describe('SQL joins', () => {
  it('inner join keeps only matching pairs', () => {
    const j = join('inner');
    expect(j.shared).toEqual(['dept']);
    expect(j.header).toEqual(['id', 'name', 'E.dept', 'D.dept', 'dname']);
    expect(j.rows).toEqual([['1', 'Asha', '10', '10', 'CSE'], ['2', 'Ravi', '20', '20', 'ECE']]);
    expect(j.leftAlone).toEqual([3, 4]);
    expect(j.rightAlone).toEqual([3]);
    expect(j.sql).toBe('SELECT * FROM E INNER JOIN D ON E.dept = D.dept;');
    expect(j.algebra).toBe('E ⋈ (E.dept = D.dept) D');
    expect(j.count).toBe('2 matching pairs = 2 rows');
    expect(j.sizes).toEqual({ inner: 2, left: 4, right: 3, full: 5, natural: 2, cross: 12 });
    expect(j.notes).toEqual(['A NULL in a join column never matches anything, not even another NULL.']);
  });
  it('outer joins pad the unmatched rows with NULL', () => {
    const l = join('left');
    expect(l.rows).toEqual([
      ['1', 'Asha', '10', '10', 'CSE'],
      ['2', 'Ravi', '20', '20', 'ECE'],
      ['3', 'Meena', '30', 'NULL', 'NULL'],
      ['4', 'John', 'NULL', 'NULL', 'NULL'],
    ]);
    expect(l.count).toBe('2 matching pairs + 2 unmatched left rows = 4 rows');
    expect(l.sql).toBe('SELECT * FROM E LEFT OUTER JOIN D ON E.dept = D.dept;');
    const r = join('right');
    expect(r.rows[2]).toEqual(['NULL', 'NULL', 'NULL', '40', 'Civil']);
    expect(r.count).toBe('2 matching pairs + 1 unmatched right row = 3 rows');
    const f = join('full');
    expect(f.rows).toHaveLength(5);
    expect(f.rows[4]).toEqual(['NULL', 'NULL', 'NULL', '40', 'Civil']);
    expect(f.count).toBe('2 matching pairs + 2 unmatched left rows + 1 unmatched right row = 5 rows');
    expect(f.algebra).toBe('E ⟗ (E.dept = D.dept) D');
  });
  it('natural join shows the shared column once; cross product compares nothing', () => {
    const n = join('natural');
    expect(n.header).toEqual(['id', 'name', 'dept', 'dname']);
    expect(n.rows).toEqual([['1', 'Asha', '10', 'CSE'], ['2', 'Ravi', '20', 'ECE']]);
    expect(n.sql).toBe('SELECT * FROM E NATURAL JOIN D;');
    const c = join('cross');
    expect(c.rows).toHaveLength(12);
    expect(c.rows[0]).toEqual(['1', 'Asha', '10', '10', 'CSE']);
    expect(c.rows[11]).toEqual(['4', 'John', 'NULL', '40', 'Civil']);
    expect(c.count).toBe('4 × 3 = 12 rows');
    expect(c.algebra).toBe('E × D');
  });
  it('repeated values, two shared columns and no shared column', () => {
    const many = join('inner', 'sid, course\n1, DB\n1, OS\n2, DB', 'course, room\nDB, A1\nDB, A2');
    expect(many.rows).toHaveLength(4);
    expect(many.notes).toEqual(['A value is repeated in a join column, so some rows have more than one partner.']);
    const two = join('natural', 'a, b, x\n1, 2, p\n1, 3, q', 'A, B, y\n1, 2, m\n1, 9, n');
    expect(two.shared).toEqual(['a', 'b']);
    expect(two.rows).toEqual([['1', '2', 'p', 'm']]);
    expect(two.notes).toEqual(['The tables share 2 columns (a, b), so a pair of rows must agree on all of them.']);
    expect(joinTables(t('a\n1', 'E'), t('b\n1', 'D'), 'inner').error).toBe('Tables E and D share no column name, so there is nothing to join on. Only the cross product is possible.');
    const cross = joinTables(t('a\n1\n2', 'E'), t('b\n7', 'D'), 'cross').result!;
    expect(cross.header).toEqual(['a', 'b']);
    expect(cross.rows).toEqual([['1', '7'], ['2', '7']]);
    const empty = join('left', 'dept, x', DEPT);
    expect(empty.rows).toEqual([]);
    expect(empty.sizes.right).toBe(3);
  });
  it('explains mistakes', () => {
    expect(parseRelTable(' ', 'E').error).toBe('Type table E: column names on the first line, then one row per line.');
    expect(parseRelTable('id,,x\n1,2,3', 'E').error).toBe('Table E has an empty column name.');
    expect(parseRelTable('id, first name\n1, a', 'E').error).toBe('Column names in table E must be short words, like id or dept_name.');
    expect(parseRelTable('id, ID\n1, 2', 'D').error).toBe('Table D has the same column name twice.');
    expect(parseRelTable('a,b,c,d,e,f\n1,2,3,4,5,6', 'E').error).toBe('Table E has more than 5 columns.');
    expect(parseRelTable('a\n1\n2\n3\n4\n5\n6\n7\n8\n9', 'E').error).toBe('Table E has more than 8 rows.');
    expect(parseRelTable('a, b\n1', 'E').error).toBe('Row 1 of table E has 1 value, but there are 2 columns.');
    expect(parseRelTable('a\nabcdefghijklmnop', 'E').error).toBe('A value in row 1 of table E is too long. Keep values under 15 characters.');
    expect(parseRelTable('a | b\n1 | \n null | 2', 'E').table!.rows).toEqual([['1', null], [null, '2']]);
  });
  it('random tables: sizes agree, outer joins contain the inner join, and brute force gives the same pairs', () => {
    let seed = 5;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    for (let k = 0; k < 300; k++) {
      const val = () => (rnd(8) === 0 ? 'NULL' : String(rnd(4)));
      const l = ['k, a', ...Array.from({ length: rnd(7) }, (_, i) => `${val()}, l${i}`)].join('\n');
      const r = ['k, b', ...Array.from({ length: rnd(7) }, (_, i) => `${val()}, r${i}`)].join('\n');
      const L = t(l, 'E');
      const R = t(r, 'D');
      let brute = 0;
      for (const x of L.rows) for (const y of R.rows) if (x[0] !== null && x[0] === y[0]) brute++;
      const all = Object.fromEntries(JOIN_KINDS.map((kind) => [kind, joinTables(L, R, kind).result!])) as Record<JoinKind, ReturnType<typeof join>>;
      for (const kind of JOIN_KINDS) expect(all[kind].rows.length).toBe(all[kind].sizes[kind]);
      expect(all.inner.rows.length).toBe(brute);
      expect(all.full.rows.length).toBe(all.left.rows.length + all.right.rows.length - all.inner.rows.length);
      expect(all.cross.rows.length).toBe(L.rows.length * R.rows.length);
      const key = (row: string[]) => row.join('|');
      const leftSet = new Set(all.left.rows.map(key));
      const fullSet = new Set(all.full.rows.map(key));
      for (const row of all.inner.rows) expect(leftSet.has(key(row))).toBe(true);
      for (const row of [...all.left.rows, ...all.right.rows]) expect(fullSet.has(key(row))).toBe(true);
      // Every left row appears in the left join, every right row in the right join.
      expect(new Set(all.left.rows.map((row) => row[1])).size).toBe(L.rows.length);
      expect(new Set(all.right.rows.map((row) => row[3])).size).toBe(R.rows.length);
      expect(all.inner.leftAlone.length + new Set(all.inner.rows.map((row) => row[1])).size).toBe(L.rows.length);
    }
  });
});
