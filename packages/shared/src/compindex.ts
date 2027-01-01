/**
 * Composite (multi-column) index: which conditions of a query can use it. The index is sorted by its
 * first column, then the second, and so on. Equality conditions on the leading columns, and then
 * range conditions on one more column, mark one unbroken run of entries. Any later condition only
 * filters entries that were read. Deterministic, no AI.
 */

export type CompCol = 'city' | 'branch' | 'year' | 'marks';
export type CompOp = '=' | '<' | '>' | '<=' | '>=';
export type CompRow = Record<CompCol, string | number>;

export interface CompCond {
  col: CompCol;
  op: CompOp;
  value: string | number;
}

export interface CompInput {
  index: CompCol[];
  where: CompCond[];
  order: CompCol[];
}

export type CompUse = 'find' | 'filter' | 'row';

export interface CompResult {
  input: CompInput;
  /** All rows, in index order. */
  entries: CompRow[];
  /** Entries read from the index, and entries that also match everything. */
  read: boolean[];
  match: boolean[];
  readCount: number;
  matchCount: number;
  /** How each condition is used: to find the run, to filter in the index, or on the fetched row. */
  uses: CompUse[];
  seekCols: CompCol[];
  /** Rows fetched from the table: entries left after the filters in the index. */
  fetched: number;
  /** null without ORDER BY. */
  sorted: boolean | null;
  why: string[];
  answer: string;
}

export const COMP_COLS: CompCol[] = ['city', 'branch', 'year', 'marks'];
const TEXT: CompCol[] = ['city', 'branch'];

export const COMP_ROWS: CompRow[] = (
  [
    ['Pune', 'CSE', 2, 71], ['Delhi', 'ECE', 1, 64], ['Kochi', 'CSE', 3, 88], ['Pune', 'ME', 1, 55],
    ['Delhi', 'CSE', 2, 92], ['Pune', 'CSE', 1, 83], ['Kochi', 'ECE', 2, 47], ['Delhi', 'ME', 3, 76],
    ['Pune', 'ECE', 3, 68], ['Delhi', 'CSE', 1, 59], ['Kochi', 'ME', 1, 73], ['Pune', 'CSE', 3, 62],
    ['Delhi', 'ECE', 3, 81], ['Kochi', 'CSE', 1, 66], ['Pune', 'ME', 2, 90], ['Kochi', 'ECE', 1, 79],
  ] as const
).map(([city, branch, year, marks]) => ({ city, branch, year, marks }));

export const COMP_EXAMPLES: { label: string; index: string; where: string; order: string }[] = [
  { label: 'First two columns', index: 'city, branch, marks', where: 'city = Pune, branch = CSE', order: 'marks' },
  { label: 'First column missing', index: 'city, branch, marks', where: 'branch = CSE', order: '' },
  { label: 'A gap in the middle', index: 'city, branch, marks', where: 'city = Pune, marks > 65', order: 'marks' },
  { label: 'Range too early', index: 'marks, city', where: 'marks >= 60, city = Delhi', order: '' },
  { label: 'Same query, better order', index: 'city, marks', where: 'marks >= 60, city = Delhi', order: 'marks' },
];

export const compCond = (q: CompCond) => `${q.col} ${q.op} ${q.value}`;

const cmp = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);

export function compHolds(row: CompRow, q: CompCond): boolean {
  const d = cmp(row[q.col], q.value);
  return q.op === '=' ? d === 0 : q.op === '<' ? d < 0 : q.op === '>' ? d > 0 : q.op === '<=' ? d <= 0 : d >= 0;
}

export function parseComp(t: { index: string; where: string; order: string }): { values?: CompInput; error?: string } {
  const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const isCol = (s: string): s is CompCol => (COMP_COLS as string[]).includes(s);
  const cols = (s: string, what: string): { cols: CompCol[]; error?: string } => {
    const out: CompCol[] = [];
    for (const w of list(s.toLowerCase())) {
      if (!isCol(w)) return { cols: [], error: `“${w}” is not a column. The columns are city, branch, year and marks.` };
      if (out.includes(w)) return { cols: [], error: `${what} names ${w} twice.` };
      out.push(w);
    }
    return { cols: out };
  };
  const index = cols(t.index, 'The index');
  if (index.error) return { error: index.error };
  if (!index.cols.length) return { error: 'Give the index at least one column.' };
  const order = cols(t.order, 'ORDER BY');
  if (order.error) return { error: order.error };
  const where: CompCond[] = [];
  for (const w of list(t.where)) {
    const m = /^(\w+)\s*(<=|>=|=|<|>)\s*(\w+)$/.exec(w);
    if (!m) return { error: `“${w}” should look like city = Pune or marks > 60.` };
    const col = m[1]!.toLowerCase();
    if (!isCol(col)) return { error: `“${m[1]}” is not a column. The columns are city, branch, year and marks.` };
    const op = m[2] as CompOp;
    const text = TEXT.includes(col);
    if (text && op !== '=') return { error: `Use = with ${col}.` };
    if (!text && !/^\d{1,3}$/.test(m[3]!)) return { error: `Compare ${col} with a whole number.` };
    const same = where.filter((q) => q.col === col);
    if (same.some((q) => q.op === '=' || op === '=' || q.op[0] === op[0])) return { error: `${col} has two conditions that overlap. Use one =, or one lower and one upper limit.` };
    // Text is matched to the spelling in the table.
    const value = text ? (COMP_ROWS.map((r) => String(r[col])).find((v) => v.toLowerCase() === m[3]!.toLowerCase()) ?? m[3]!) : Number(m[3]);
    where.push({ col, op, value });
  }
  if (!where.length && !order.cols.length) return { error: 'Give at least one condition or an ORDER BY column.' };
  return { values: { index: index.cols, where, order: order.cols } };
}

export function solveComp(input: CompInput, rows: CompRow[] = COMP_ROWS): CompResult {
  const { index, where, order } = input;
  const entries = [...rows].sort((a, b) => {
    for (const k of index) {
      const d = cmp(a[k], b[k]);
      if (d) return d;
    }
    return 0;
  });
  const fixed = (k: CompCol) => where.some((q) => q.col === k && q.op === '=');
  const seekCols: CompCol[] = [];
  const why: string[] = [];
  for (const [i, k] of index.entries()) {
    if (fixed(k)) {
      seekCols.push(k);
      why.push(`${k}: an exact value, so the run gets narrower and the next column is still in order.`);
      continue;
    }
    const later = index.slice(i + 1).filter((x) => where.some((q) => q.col === x));
    const blocked = later.length ? ` ${later.join(' and ')} can only filter.` : '';
    if (where.some((q) => q.col === k)) {
      seekCols.push(k);
      why.push(`${k}: a range, so it can end the run, but the columns after it are no longer in one order.${blocked}`);
    } else why.push(`${k}: no condition, so the search stops here.${blocked}`);
    break;
  }
  const uses = where.map((q): CompUse => (seekCols.includes(q.col) ? 'find' : index.includes(q.col) ? 'filter' : 'row'));
  const by = (use: CompUse[]) => where.filter((_, i) => use.includes(uses[i]!));
  const all = (row: CompRow, qs: CompCond[]) => qs.every((q) => compHolds(row, q));
  const read = entries.map((e) => all(e, by(['find'])));
  const match = entries.map((e) => all(e, where));
  const count = (xs: boolean[]) => xs.filter(Boolean).length;
  // Skip columns held to one value; the rest of ORDER BY must follow the index without a gap.
  let sorted: boolean | null = null;
  const wanted = order.filter((k) => !fixed(k));
  if (order.length) {
    const free = index.filter((k) => !fixed(k));
    sorted = wanted.every((k, i) => free[i] === k);
  }
  const [readCount, matchCount] = [count(read), count(match)];
  const n = entries.length;
  const how = seekCols.length ? `The index finds its place by ${seekCols.join(' and ')} and reads ${readCount} of ${n} entries; ${matchCount} match.` : where.length ? `The index cannot find a starting place, so all ${n} entries are read; ${matchCount} match.` : `There is no condition, so all ${n} entries are read.`;
  return {
    input,
    entries,
    read,
    match,
    readCount,
    matchCount,
    uses,
    seekCols,
    fetched: count(entries.map((e) => all(e, by(['find', 'filter'])))),
    sorted,
    why,
    answer: `${how}${sorted === null ? '' : sorted ? ' No sorting is needed.' : ' The result must still be sorted.'}`,
  };
}
