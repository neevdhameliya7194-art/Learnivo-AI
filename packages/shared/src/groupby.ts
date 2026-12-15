/**
 * SQL GROUP BY with one aggregate and an optional HAVING filter, on a small table typed as comma-separated
 * lines (header first):
 *   SELECT g, F(c) FROM t GROUP BY g [HAVING F(c) op v]
 * F is COUNT(*), COUNT(c), SUM, AVG, MIN or MAX. As in SQL, NULL values are skipped by every aggregate
 * except COUNT(*), an aggregate over no non-NULL values is NULL (COUNT gives 0), NULL group keys form one
 * group, and a HAVING test on NULL is unknown, so that group is dropped. Deterministic, no AI.
 */

export const GROUPBY_LIMITS = { minCols: 2, maxCols: 5, maxRows: 20 } as const;
export const GROUPBY_FUNCS = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'] as const;
export type GroupByFunc = (typeof GROUPBY_FUNCS)[number];
export type GroupByCell = number | string | null;
export type GroupByOp = '>' | '>=' | '<' | '<=' | '=' | '<>';

export interface GroupByInput {
  columns: string[];
  rows: GroupByCell[][];
  /** Index of the GROUP BY column. */
  group: number;
  fn: GroupByFunc;
  /** Index of the aggregated column, or −1 for COUNT(*). */
  agg: number;
  having: { op: GroupByOp; value: number } | null;
}

export interface GroupByGroup {
  key: GroupByCell;
  /** Row indices in the group, in table order. */
  rows: number[];
  /** Values the aggregate used (NULLs skipped), or all rows for COUNT(*). */
  used: number;
  value: number | null;
  /** True when the group passes HAVING (always true with no HAVING). */
  kept: boolean;
}

export interface GroupByResult {
  input: GroupByInput;
  sql: string;
  groups: GroupByGroup[];
  kept: number;
  answer: string;
}

const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,15}$/;
const NUM = /^[-−]?\d+(\.\d+)?$/;

export function fmtGroupBy(v: GroupByCell): string {
  if (v === null) return 'NULL';
  if (typeof v === 'string') return v;
  const s = Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)));
  return s.replace('-', '−');
}

export function parseGroupBy(table: string, group: string, fn: string, agg: string, having: string): { values?: GroupByInput; error?: string } {
  const L = GROUPBY_LIMITS;
  const lines = table
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { error: 'Type a header line of column names, then at least one row.' };
  const columns = lines[0]!.split(',').map((c) => c.trim());
  if (columns.length < L.minCols || columns.length > L.maxCols) return { error: `The header needs ${L.minCols} to ${L.maxCols} column names separated by commas.` };
  for (const c of columns) if (!NAME.test(c)) return { error: `“${c}” is not a column name: use a letter then letters, digits or _.` };
  const lower = columns.map((c) => c.toLowerCase());
  for (let i = 0; i < lower.length; i++) if (lower.indexOf(lower[i]!) !== i) return { error: `The column ${columns[i]} appears twice in the header.` };
  if (lines.length - 1 > L.maxRows) return { error: `Use at most ${L.maxRows} rows.` };
  const rows: GroupByCell[][] = [];
  for (let r = 1; r < lines.length; r++) {
    const cells = lines[r]!.split(',').map((c) => c.trim());
    if (cells.length !== columns.length) return { error: `Row ${r} has ${cells.length} value${cells.length === 1 ? '' : 's'}; the header has ${columns.length} columns.` };
    rows.push(cells.map((c) => (c === '' || c.toUpperCase() === 'NULL' ? null : NUM.test(c) ? Number(c.replace('−', '-')) : c)));
  }
  const col = (name: string, what: string): number | string => {
    const i = lower.indexOf(name.trim().toLowerCase());
    return i < 0 ? `${what} “${name.trim()}” is not a column; the columns are ${columns.join(', ')}.` : i;
  };
  const g = col(group, 'The GROUP BY column');
  if (typeof g === 'string') return { error: g };
  const f = fn.trim().toUpperCase() as GroupByFunc;
  if (!GROUPBY_FUNCS.includes(f)) return { error: 'The aggregate is COUNT, SUM, AVG, MIN or MAX.' };
  let a = -1;
  if (agg.trim() === '*') {
    if (f !== 'COUNT') return { error: `Only COUNT takes *; ${f} needs a column.` };
  } else {
    const ai = col(agg, 'The aggregated column');
    if (typeof ai === 'string') return { error: ai };
    a = ai;
    if (f !== 'COUNT') {
      const bad = rows.findIndex((row) => row[a] !== null && typeof row[a] !== 'number');
      if (bad >= 0) return { error: `${f} needs numbers, but ${columns[a]} in row ${bad + 1} is “${rows[bad]![a]}”.` };
    }
  }
  let h: GroupByInput['having'] = null;
  const ht = having.trim();
  if (ht) {
    const m = ht.match(/^(>=|<=|<>|!=|>|<|=)\s*([-−]?\d+(\.\d+)?)$/);
    if (!m) return { error: 'HAVING is a comparison and a number, such as > 80 or <> 0, or leave it empty.' };
    h = { op: (m[1] === '!=' ? '<>' : m[1]) as GroupByOp, value: Number(m[2]!.replace('−', '-')) };
  }
  return { values: { columns, rows, group: g, fn: f, agg: a, having: h } };
}

function compareKeys(a: GroupByCell, b: GroupByCell): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

function test(v: number, op: GroupByOp, x: number): boolean {
  switch (op) {
    case '>':
      return v > x;
    case '>=':
      return v >= x;
    case '<':
      return v < x;
    case '<=':
      return v <= x;
    case '=':
      return v === x;
    default:
      return v !== x;
  }
}

export function solveGroupBy(input: GroupByInput): GroupByResult {
  const { columns, rows, group, fn, agg, having } = input;
  const aggText = `${fn}(${agg < 0 ? '*' : columns[agg]})`;
  const sql = `SELECT ${columns[group]}, ${aggText} FROM t GROUP BY ${columns[group]}${having ? ` HAVING ${aggText} ${having.op} ${fmtGroupBy(having.value)}` : ''}`;
  const keys: GroupByCell[] = [];
  for (const row of rows) if (!keys.some((k) => k === row[group])) keys.push(row[group]!);
  keys.sort(compareKeys);
  const groups: GroupByGroup[] = keys.map((key) => {
    const idx = rows.map((_, i) => i).filter((i) => rows[i]![group] === key);
    const vals = agg < 0 ? idx.map(() => 1) : idx.map((i) => rows[i]![agg]!).filter((v) => v !== null);
    const nums = vals as number[];
    let value: number | null;
    if (fn === 'COUNT') value = vals.length;
    else if (!nums.length) value = null;
    else if (fn === 'SUM') value = nums.reduce((s, v) => s + v, 0);
    else if (fn === 'AVG') value = nums.reduce((s, v) => s + v, 0) / nums.length;
    else if (fn === 'MIN') value = Math.min(...nums);
    else value = Math.max(...nums);
    const kept = !having || (value !== null && test(value, having.op, having.value));
    return { key, rows: idx, used: vals.length, value, kept };
  });
  const kept = groups.filter((g) => g.kept);
  const list = (gs: GroupByGroup[]) => {
    const parts = gs.map((g) => `${fmtGroupBy(g.key)} ${fmtGroupBy(g.value)}`);
    return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
  };
  const dropped = groups.filter((g) => !g.kept);
  const nul = dropped.filter((g) => g.value === null);
  let answer: string;
  if (!kept.length) answer = `${sql} returns no rows: all ${groups.length} group${groups.length === 1 ? ' fails' : 's fail'} HAVING.`;
  else if (!having) answer = `${sql} returns ${groups.length} row${groups.length === 1 ? '' : 's'}, one per group: ${list(groups)}.`;
  else
    answer = `${sql} returns ${kept.length} of ${groups.length} group${groups.length === 1 ? '' : 's'}: ${list(kept)}${dropped.length ? `; ${list(dropped)} ${dropped.length === 1 ? 'fails' : 'fail'} HAVING${nul.length ? ' (NULL is never true)' : ''}` : ''}.`;
  return { input, sql, groups, kept: kept.length, answer };
}
