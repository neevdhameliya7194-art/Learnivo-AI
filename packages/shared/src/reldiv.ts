/**
 * Relational division R ÷ S on two small tables: which values of R's other columns appear with
 * every row of S. Worked three ways: directly (a tick grid), with the textbook algebra
 * π_X(R) − π_X((π_X(R) × S) − R), and with SQL's double NOT EXISTS. Also shows when the
 * popular GROUP BY … HAVING COUNT shortcut gives a different answer. Deterministic, no AI.
 */

export const RELDIV_LIMITS = { maxColumns: 4, maxRowsR: 14, maxRowsS: 6 } as const;

export interface RelDivTable {
  columns: string[];
  rows: string[][];
}

export interface RelDivInput {
  r: RelDivTable;
  s: RelDivTable;
}

function parseTable(text: string, name: 'R' | 'S', maxRows: number): { table?: RelDivTable; error?: string } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: `Type table ${name}: column names on the first line, then one row per line.` };
  const split = (l: string) => l.split(/[,\t|]/).map((x) => x.trim());
  const columns = split(lines[0]!);
  if (columns.some((c) => !c)) return { error: `Table ${name} has an empty column name.` };
  if (columns.some((c) => !/^[A-Za-z_][A-Za-z0-9_]{0,11}$/.test(c))) return { error: `Column names in table ${name} must be short words, like sid or course.` };
  if (new Set(columns.map((c) => c.toLowerCase())).size !== columns.length) return { error: `Table ${name} has the same column name twice.` };
  if (columns.length > RELDIV_LIMITS.maxColumns) return { error: `Table ${name} has more than ${RELDIV_LIMITS.maxColumns} columns.` };
  if (lines.length - 1 > maxRows) return { error: `Table ${name} has more than ${maxRows} rows.` };
  const rows: string[][] = [];
  const seen = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const cells = split(lines[i]!);
    if (cells.length !== columns.length) return { error: `Row ${i} of table ${name} has ${cells.length} value${cells.length === 1 ? '' : 's'}, but there are ${columns.length} column${columns.length === 1 ? '' : 's'}.` };
    if (cells.some((c) => c === '' || c.toLowerCase() === 'null')) return { error: `Row ${i} of table ${name} has a missing value. Division here works on plain values, without NULL.` };
    if (cells.some((c) => c.length > 14)) return { error: `A value in row ${i} of table ${name} is too long. Keep values under 15 characters.` };
    const key = cells.join('\u0000');
    // A relation is a set: a repeated row counts once.
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(cells);
  }
  return { table: { columns, rows } };
}

/** R is the dividend, S the divisor. Every column of S must also be a column of R, and R must keep at least one more. */
export function parseRelDiv(rText: string, sText: string): { values?: RelDivInput; error?: string } {
  const a = parseTable(rText, 'R', RELDIV_LIMITS.maxRowsR);
  if (!a.table) return { error: a.error };
  if (!a.table.rows.length) return { error: 'Table R needs at least one row.' };
  const b = parseTable(sText, 'S', RELDIV_LIMITS.maxRowsS);
  if (!b.table) return { error: b.error };
  const lower = a.table.columns.map((c) => c.toLowerCase());
  const stray = b.table.columns.find((c) => !lower.includes(c.toLowerCase()));
  if (stray) return { error: `Column ${stray} of S is not a column of R. Every column of S must also be in R.` };
  if (b.table.columns.length === a.table.columns.length) return { error: 'S uses every column of R, so nothing is left for the answer. R needs at least one column that S does not have.' };
  return { values: { r: a.table, s: b.table } };
}

export interface RelDivCandidate {
  /** The values of R's own columns (the X part), as typed. */
  tuple: string[];
  label: string;
  /** For each row of S: does R hold this candidate together with it? */
  has: boolean[];
  inResult: boolean;
  /** Labels of the rows of S this candidate lacks. */
  missing: string[];
  /** Distinct values of S's columns this candidate has in R, counting ones that are not in S. */
  countAll: number;
}

export interface RelDivResult {
  input: RelDivInput;
  /** Result columns: R's columns that S does not have, in R's order. */
  x: string[];
  /** S's columns, named as in S. */
  y: string[];
  sLabels: string[];
  candidates: RelDivCandidate[];
  result: string[];
  /** The algebra worked out: π_X(R), then × S, then − R, then π_X, then the final difference. */
  steps: { name: string; formula: string; rows: string[] }[];
  sql: string;
  /** Candidates that GROUP BY X HAVING COUNT(DISTINCT Y) = |S| would return without first filtering R to S's values. */
  countShortcut: string[];
  shortcutWrong: boolean;
  answer: string;
  notes: string[];
}

const label = (t: readonly string[]) => (t.length === 1 ? t[0]! : `(${t.join(', ')})`);

export function solveRelDiv(input: RelDivInput): RelDivResult {
  const { r, s } = input;
  const lowerR = r.columns.map((c) => c.toLowerCase());
  const yIdx = s.columns.map((c) => lowerR.indexOf(c.toLowerCase()));
  const xIdx = r.columns.map((_, i) => i).filter((i) => !yIdx.includes(i));
  const x = xIdx.map((i) => r.columns[i]!);
  const y = s.columns;
  const key = (t: readonly string[]) => t.join('\u0000');

  // Every pair (X, Y) that R holds.
  const held = new Set(r.rows.map((row) => key([...xIdx.map((i) => row[i]!), ...yIdx.map((i) => row[i]!)])));
  const sLabels = s.rows.map(label);

  const seen = new Set<string>();
  const candidates: RelDivCandidate[] = [];
  for (const row of r.rows) {
    const tuple = xIdx.map((i) => row[i]!);
    if (seen.has(key(tuple))) continue;
    seen.add(key(tuple));
    const has = s.rows.map((sr) => held.has(key([...tuple, ...sr])));
    const ys = new Set(r.rows.filter((q) => key(xIdx.map((i) => q[i]!)) === key(tuple)).map((q) => key(yIdx.map((i) => q[i]!))));
    candidates.push({ tuple, label: label(tuple), has, inResult: has.every(Boolean), missing: sLabels.filter((_, j) => !has[j]), countAll: ys.size });
  }
  const result = candidates.filter((c) => c.inResult).map((c) => c.label);

  // The algebra: T1 = π_X(R); T2 = T1 × S; T3 = T2 − R; T4 = π_X(T3); answer = T1 − T4.
  const t1 = candidates.map((c) => c.label);
  const t2 = candidates.flatMap((c) => s.rows.map((sr) => label([...c.tuple, ...sr])));
  const t3 = candidates.flatMap((c) => s.rows.filter((_, j) => !c.has[j]).map((sr) => label([...c.tuple, ...sr])));
  const t4 = candidates.filter((c) => !c.inResult).map((c) => c.label);
  const X = x.join(', ');
  const steps = [
    { name: 'T1', formula: `π ${X} (R): every candidate`, rows: t1 },
    { name: 'T2', formula: 'T1 × S: every pair a candidate would need', rows: t2 },
    { name: 'T3', formula: 'T2 − R: the needed pairs R does not have', rows: t3 },
    { name: 'T4', formula: `π ${X} (T3): candidates missing something`, rows: t4 },
    { name: 'R ÷ S', formula: 'T1 − T4: candidates missing nothing', rows: result },
  ];

  const join = (alias: string) => [...x.map((c) => `${alias}.${c} = r1.${c}`), ...y.map((c) => `${alias}.${r.columns[lowerR.indexOf(c.toLowerCase())]} = S.${c}`)].join(' AND ');
  const sql = `SELECT DISTINCT ${x.map((c) => `r1.${c}`).join(', ')} FROM R r1 WHERE NOT EXISTS (SELECT * FROM S WHERE NOT EXISTS (SELECT * FROM R r2 WHERE ${join('r2')}));`;

  // GROUP BY X HAVING COUNT(DISTINCT Y) = |S|, applied to R as it is.
  const countShortcut = s.rows.length ? candidates.filter((c) => c.countAll === s.rows.length).map((c) => c.label) : [];
  const shortcutWrong = s.rows.length > 0 && key(countShortcut) !== key(result);

  const notes: string[] = [];
  if (!s.rows.length) notes.push(`S has no rows, so every candidate passes “for every row of S” without checking anything: R ÷ S = π ${X} (R).`);
  const extra = candidates.some((c) => c.countAll > c.has.filter(Boolean).length);
  if (extra && s.rows.length) notes.push('R pairs some candidates with values that are not in S. Those rows do not help or hurt: division only asks about the rows of S.');
  if (shortcutWrong) notes.push(`Counting alone (GROUP BY ${X} HAVING COUNT(DISTINCT …) = ${s.rows.length}) would give {${countShortcut.join(', ')}}, which is wrong here: filter R to the values in S before counting.`);

  const n = result.length;
  const answer = !s.rows.length
    ? `R ÷ S = {${result.join(', ')}}: S is empty, so all ${n} candidate${n === 1 ? '' : 's'} pass.`
    : n
      ? `R ÷ S = {${result.join(', ')}}: ${n} of ${candidates.length} candidate${candidates.length === 1 ? '' : 's'} appear${n === 1 ? 's' : ''} with every row of S.`
      : `R ÷ S is empty: none of the ${candidates.length} candidate${candidates.length === 1 ? '' : 's'} appears with every row of S.`;
  return { input, x, y, sLabels, candidates, result, steps, sql, countShortcut, shortcutWrong, answer, notes };
}
