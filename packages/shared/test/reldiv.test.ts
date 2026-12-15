import { describe, expect, it } from 'vitest';
import { parseRelDiv, solveRelDiv } from '../src/reldiv';

const run = (r: string, s: string) => {
  const p = parseRelDiv(r, s);
  if (!p.values) throw new Error(p.error);
  return solveRelDiv(p.values);
};

describe('Relational division', () => {
  it('finds the students who took every course (textbook example)', () => {
    const out = run('sid, course\nS1, DBMS\nS1, OS\nS1, CN\nS2, DBMS\nS2, OS\nS3, DBMS\nS3, OS\nS3, CN\nS4, CN', 'course\nDBMS\nOS\nCN');
    expect(out.x).toEqual(['sid']);
    expect(out.result).toEqual(['S1', 'S3']);
    expect(out.answer).toBe('R ÷ S = {S1, S3}: 2 of 4 candidates appear with every row of S.');
    expect(out.steps.map((s) => s.rows.length)).toEqual([4, 12, 3, 2, 2]);
    expect(out.steps[2]!.rows).toEqual(['(S2, CN)', '(S4, DBMS)', '(S4, OS)']);
    expect(out.candidates.find((c) => c.label === 'S4')!.missing).toEqual(['DBMS', 'OS']);
    expect(out.sql).toBe('SELECT DISTINCT r1.sid FROM R r1 WHERE NOT EXISTS (SELECT * FROM S WHERE NOT EXISTS (SELECT * FROM R r2 WHERE r2.sid = r1.sid AND r2.course = S.course));');
    expect(out.shortcutWrong).toBe(false);
    expect(out.notes).toEqual([]);
  });

  it('shows when counting without filtering gives the wrong answer', () => {
    const out = run('sid, course\nS1, DBMS\nS1, OS\nS2, DBMS\nS2, AI\nS3, OS\nS3, DBMS', 'course\nDBMS\nOS');
    expect(out.result).toEqual(['S1', 'S3']);
    expect(out.countShortcut).toEqual(['S1', 'S2', 'S3']);
    expect(out.shortcutWrong).toBe(true);
    expect(out.notes[1]).toBe('Counting alone (GROUP BY sid HAVING COUNT(DISTINCT …) = 2) would give {S1, S2, S3}, which is wrong here: filter R to the values in S before counting.');
  });

  it('divides by a two-column S and keeps multi-column answers as tuples', () => {
    const two = run('sid, course, grade\nS1, DBMS, A\nS1, OS, A\nS2, DBMS, A\nS2, OS, B\nS3, OS, A\nS3, DBMS, A', 'course, grade\nDBMS, A\nOS, A');
    expect(two.result).toEqual(['S1', 'S3']);
    expect(two.sql).toContain('r2.course = S.course AND r2.grade = S.grade');
    const wide = run('sid, sem, course\n1, 3, DB\n1, 3, OS\n1, 4, DB\n2, 3, DB', 'course\nDB\nOS');
    expect(wide.x).toEqual(['sid', 'sem']);
    expect(wide.result).toEqual(['(1, 3)']);
    // S's columns may sit anywhere in R and differ in case.
    const moved = run('course, sid\nDBMS, S1\nOS, S1\nOS, S2', 'COURSE\nDBMS\nOS');
    expect(moved.result).toEqual(['S1']);
  });

  it('an empty S lets every candidate through, and an empty answer is stated', () => {
    const empty = run('sid, course\nS1, DBMS\nS2, OS', 'course');
    expect(empty.result).toEqual(['S1', 'S2']);
    expect(empty.answer).toBe('R ÷ S = {S1, S2}: S is empty, so all 2 candidates pass.');
    expect(empty.notes).toEqual(['S has no rows, so every candidate passes “for every row of S” without checking anything: R ÷ S = π sid (R).']);
    const none = run('sid, course\nS1, DBMS\nS2, OS', 'course\nDBMS\nOS');
    expect(none.answer).toBe('R ÷ S is empty: none of the 2 candidates appears with every row of S.');
  });

  it('treats repeated rows as one', () => {
    const out = run('sid, course\nS1, DBMS\nS1, DBMS\nS2, DBMS', 'course\nDBMS\nDBMS');
    expect(out.input.r.rows).toHaveLength(2);
    expect(out.input.s.rows).toHaveLength(1);
    expect(out.result).toEqual(['S1', 'S2']);
  });

  it('matches the for-all definition and the algebra identity (R ÷ S) × S ⊆ R on random tables', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pickN = (n: number) => Math.floor(rnd() * n);
    for (let t = 0; t < 200; t++) {
      const courses = ['A', 'B', 'C', 'D'];
      const pairs = new Set<string>();
      const n = 1 + pickN(14);
      for (let i = 0; i < n; i++) pairs.add(`S${1 + pickN(4)},${courses[pickN(4)]}`);
      const sRows = courses.filter(() => rnd() < 0.5);
      const out = run(`sid,course\n${[...pairs].join('\n')}`, `course\n${sRows.join('\n')}`);
      const sids = [...new Set([...pairs].map((p) => p.split(',')[0]!))];
      const expected = sids.filter((s) => sRows.every((c) => pairs.has(`${s},${c}`)));
      expect([...out.result].sort()).toEqual(expected.sort());
      // Every answer times every row of S is in R, and the answer is the largest such set.
      for (const s of out.result) for (const c of sRows) expect(pairs.has(`${s},${c}`)).toBe(true);
      expect(out.steps[4]!.rows).toEqual(out.steps[0]!.rows.filter((x) => !out.steps[3]!.rows.includes(x)));
      // The counting method agrees once R is filtered to S's values.
      const filtered = sids.filter((s) => new Set([...pairs].filter((p) => p.startsWith(`${s},`) && sRows.includes(p.split(',')[1]!))).size === sRows.length);
      if (sRows.length) expect(filtered.sort()).toEqual([...out.result].sort());
    }
  });

  it('clear mistakes', () => {
    const R = 'sid, course\nS1, DBMS';
    expect(parseRelDiv('', 'course').error).toBe('Type table R: column names on the first line, then one row per line.');
    expect(parseRelDiv('sid, course', 'course').error).toBe('Table R needs at least one row.');
    expect(parseRelDiv('sid, \nS1, x', 'course').error).toBe('Table R has an empty column name.');
    expect(parseRelDiv('sid, 2nd\nS1, x', 'course').error).toBe('Column names in table R must be short words, like sid or course.');
    expect(parseRelDiv('sid, SID\nS1, x', 'sid').error).toBe('Table R has the same column name twice.');
    expect(parseRelDiv('a, b, c, d, e\n1, 2, 3, 4, 5', 'a').error).toBe('Table R has more than 4 columns.');
    expect(parseRelDiv(`sid, course\n${Array.from({ length: 15 }, (_, i) => `S${i}, X`).join('\n')}`, 'course').error).toBe('Table R has more than 14 rows.');
    expect(parseRelDiv('sid, course\nS1', 'course').error).toBe('Row 1 of table R has 1 value, but there are 2 columns.');
    expect(parseRelDiv('sid, course\nS1, NULL', 'course').error).toBe('Row 1 of table R has a missing value. Division here works on plain values, without NULL.');
    expect(parseRelDiv('sid, course\nS1, ABCDEFGHIJKLMNOP', 'course').error).toBe('A value in row 1 of table R is too long. Keep values under 15 characters.');
    expect(parseRelDiv(R, '').error).toBe('Type table S: column names on the first line, then one row per line.');
    expect(parseRelDiv(R, `course\n${Array.from({ length: 7 }, (_, i) => `C${i}`).join('\n')}`).error).toBe('Table S has more than 6 rows.');
    expect(parseRelDiv(R, 'room\nA1').error).toBe('Column room of S is not a column of R. Every column of S must also be in R.');
    expect(parseRelDiv(R, 'sid, course\nS1, DBMS').error).toBe('S uses every column of R, so nothing is left for the answer. R needs at least one column that S does not have.');
  });
});
