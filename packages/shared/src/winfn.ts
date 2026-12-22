/**
 * SQL window functions on a small table: ROW_NUMBER, RANK, DENSE_RANK, LAG, LEAD, a running SUM
 * with a RANGE or ROWS frame, and the partition total. Deterministic, no AI; no SQL is run.
 */

export const WINFN_LIMITS = { maxRows: 12, maxValue: 100000 } as const;

export interface WinFnRowIn {
  name: string;
  group: string;
  value: number;
}

export interface WinFnInput {
  rows: WinFnRowIn[];
  /** PARTITION BY dept, or one window over the whole table. */
  partition: boolean;
  desc: boolean;
  /** Frame of the running total. RANGE is what SQL uses when only ORDER BY is given. */
  frame: 'range' | 'rows';
  /** Keep rows ranked at most this in the "top N" query. */
  top: number;
}

export interface WinFnRow extends WinFnRowIn {
  /** Position in the output, from 0, and the first and last positions of its partition. */
  at: number;
  from: number;
  to: number;
  rowNumber: number;
  rank: number;
  dense: number;
  lag: number | null;
  lead: number | null;
  running: number;
  /** Last position in the running total's frame. */
  frameTo: number;
  total: number;
  note: string;
}

export interface WinFnResult {
  input: WinFnInput;
  rows: WinFnRow[];
  /** Names kept by "≤ top" with each ranking function. */
  kept: { rowNumber: string[]; rank: string[]; dense: string[] };
  sql: string;
  ties: number;
  answer: string;
}

export const showWinFn = (v: number | null): string => (v === null ? 'NULL' : String(Number(v.toFixed(2))).replace('-', '−'));

export function parseWinFn(f: { rows: string; top: string; partition: boolean; desc: boolean; frame: 'range' | 'rows' }): { values?: WinFnInput; error?: string } {
  const L = WINFN_LIMITS;
  const lines = f.rows.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > L.maxRows) return { error: `Type 2 to ${L.maxRows} rows, one on each line, such as Asha CSE 91.` };
  const rows: WinFnRowIn[] = [];
  for (const line of lines) {
    const w = line.split(/[\s,]+/).filter(Boolean);
    if (w.length !== 3) return { error: `"${line}" needs a name, a department and a number.` };
    const t = w[2]!.replace('−', '-');
    if (!/^-?\d+(\.\d{1,2})?$/.test(t) || Math.abs(Number(t)) > L.maxValue) return { error: `"${w[2]}" is not a number up to ${L.maxValue} with at most 2 decimals.` };
    if (w[0]!.length > 10 || w[1]!.length > 8) return { error: 'Keep names to 10 letters and departments to 8.' };
    if (rows.some((r) => r.name === w[0])) return { error: `The name ${w[0]} is used twice. Give each row its own name.` };
    rows.push({ name: w[0]!, group: w[1]!, value: Number(t) + 0 });
  }
  const top = /^\d{1,2}$/.test(f.top.trim()) ? Number(f.top) : NaN;
  if (!(top >= 1 && top <= L.maxRows)) return { error: `N must be a whole number from 1 to ${L.maxRows}.` };
  return { values: { rows, partition: f.partition, desc: f.desc, frame: f.frame, top } };
}

export function solveWinFn(input: WinFnInput): WinFnResult {
  const { partition, desc, frame, top } = input;
  const s = showWinFn;
  const groups = partition ? [...new Set(input.rows.map((r) => r.group))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) : [null];
  const rows: WinFnRow[] = [];
  let ties = 0;
  for (const g of groups) {
    // Array sort is stable, so equal values keep the order in which they were typed.
    const part = input.rows.filter((r) => g === null || r.group === g).sort((a, b) => (desc ? b.value - a.value : a.value - b.value));
    const from = rows.length;
    const total = part.reduce((q, r) => q + r.value, 0);
    let dense = 0;
    part.forEach((r, i) => {
      const first = part.findIndex((p) => p.value === r.value);
      const lastPeer = part.map((p) => p.value).lastIndexOf(r.value);
      if (first === i) dense++;
      else ties++;
      const end = frame === 'range' ? lastPeer : i;
      const running = part.slice(0, end + 1).reduce((q, p) => q + p.value, 0);
      const tied = lastPeer > first;
      rows.push({
        ...r,
        at: from + i,
        from,
        to: from + part.length - 1,
        rowNumber: i + 1,
        rank: first + 1,
        dense,
        lag: part[i - 1]?.value ?? null,
        lead: part[i + 1]?.value ?? null,
        running,
        frameTo: from + end,
        total,
        note:
          `${r.name}: ${first} row${first === 1 ? '' : 's'} come${first === 1 ? 's' : ''} before with a ${desc ? 'higher' : 'lower'} value, so RANK = ${first + 1}. ` +
          `${dense - 1} different value${dense === 2 ? '' : 's'} come${dense === 2 ? 's' : ''} before, so DENSE_RANK = ${dense}.` +
          (tied ? ` ${r.name} ties with ${part.filter((p) => p.value === r.value && p !== r).map((p) => p.name).join(' and ')}, so ROW_NUMBER = ${i + 1} is an arbitrary choice.` : ` ROW_NUMBER = ${i + 1}.`) +
          ` The running total adds ${end + 1} row${end ? 's' : ''}: ${s(running)}.`,
      });
    });
  }
  const over = `${partition ? 'PARTITION BY dept ' : ''}ORDER BY marks${desc ? ' DESC' : ''}`;
  const sql = [
    'SELECT name, dept, marks,',
    '  ROW_NUMBER() OVER w AS row_num,',
    '  RANK()       OVER w AS rnk,',
    '  DENSE_RANK() OVER w AS dense,',
    '  LAG(marks)   OVER w AS prev,',
    '  LEAD(marks)  OVER w AS next,',
    ...(frame === 'range' ? ['  SUM(marks)   OVER w AS running'] : ['  SUM(marks) OVER (w ROWS UNBOUNDED', '    PRECEDING) AS running']),
    'FROM student',
    `WINDOW w AS (${over});`,
  ].join('\n');
  const names = (k: 'rowNumber' | 'rank' | 'dense') => rows.filter((r) => r[k] <= top).map((r) => r.name);
  const kept = { rowNumber: names('rowNumber'), rank: names('rank'), dense: names('dense') };
  const where = partition ? `top ${top} of each department` : `top ${top}`;
  return {
    input,
    rows,
    kept,
    sql,
    ties,
    answer: `For the ${where}, ROW_NUMBER keeps ${kept.rowNumber.length} rows, RANK keeps ${kept.rank.length} and DENSE_RANK keeps ${kept.dense.length}.`.replace(/keeps 1 rows/, 'keeps 1 row'),
  };
}
