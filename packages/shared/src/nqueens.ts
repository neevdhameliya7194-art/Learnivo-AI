/**
 * N-Queens by backtracking. Rows are filled top to bottom; in each row the leftmost safe column is
 * tried first. A square is safe when no queen already placed shares its column or either diagonal
 * (row − column and row + column). When a row has no safe column left, the queen of the row above
 * is lifted and moved to its next safe column. The trace runs until the k-th solution is found.
 * Rows and columns are numbered from 1 in all text. Deterministic, no AI.
 */

export const NQUEENS_LIMITS = { maxN: 10, maxEvents: 3000 } as const;

export interface NQueensInput {
  n: number;
  /** Which solution (in backtracking order) the trace stops at. */
  k: number;
}

export interface NQueensEvent {
  kind: 'start' | 'place' | 'lift' | 'solution' | 'end';
  /** Column (0-based) of the queen in each filled row, top row first. */
  board: number[];
  /** 0-based row and column of the queen placed or lifted (−1 when none). */
  row: number;
  col: number;
  note: string;
}

export interface NQueensResult {
  input: NQueensInput;
  events: NQueensEvent[];
  placed: number;
  lifted: number;
  /** Squares tried and found attacked. */
  rejected: number;
  total: number;
  /** Solutions that differ by more than a rotation or reflection. */
  distinct: number;
  /** The k-th solution as 1-based columns, row by row (empty when there is none). */
  solution: number[];
  /** Every solution found up to and including the k-th, as 1-based columns. */
  found: number[][];
  answer: string;
}

/** Column (0-based) of the queen of each row, for every solution, in backtracking order. */
export function nQueensSolutions(n: number): number[][] {
  const out: number[][] = [];
  const cols: number[] = [];
  const go = (row: number) => {
    if (row === n) {
      out.push([...cols]);
      return;
    }
    for (let c = 0; c < n; c++) {
      if (cols.some((q, r) => q === c || r - q === row - c || r + q === row + c)) continue;
      cols.push(c);
      go(row + 1);
      cols.pop();
    }
  };
  go(0);
  return out;
}

/** The 8 symmetries of the square applied to a solution; the smallest string is its shape. */
function canonical(sol: number[]): string {
  const n = sol.length;
  const pts = sol.map((c, r) => [r, c] as const);
  const maps: ((r: number, c: number) => [number, number])[] = [
    (r, c) => [r, c],
    (r, c) => [c, n - 1 - r],
    (r, c) => [n - 1 - r, n - 1 - c],
    (r, c) => [n - 1 - c, r],
    (r, c) => [r, n - 1 - c],
    (r, c) => [n - 1 - r, c],
    (r, c) => [c, r],
    (r, c) => [n - 1 - c, n - 1 - r],
  ];
  const forms = maps.map((m) => {
    const b = new Array<number>(n).fill(0);
    for (const [r, c] of pts) {
      const [r2, c2] = m(r, c);
      b[r2] = c2;
    }
    return b.join(',');
  });
  return forms.sort()[0]!;
}

export function nQueensDistinct(n: number): number {
  return new Set(nQueensSolutions(n).map(canonical)).size;
}

const list = (xs: number[]) => (xs.length === 1 ? String(xs[0]) : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const attackedText = (xs: number[]) => (xs.length === 0 ? '' : `column${xs.length === 1 ? '' : 's'} ${list(xs.map((x) => x + 1))} ${xs.length === 1 ? 'is' : 'are'} attacked; `);

/** Runs the search; when `record` is false only the counts are kept (used to check the size first). */
function trace(n: number, k: number, record: boolean) {
  const events: NQueensEvent[] = [];
  let count = 0;
  const push = (e: NQueensEvent) => {
    count++;
    if (record) events.push(e);
  };
  const cols: number[] = [];
  const found: number[][] = [];
  let placed = 0;
  let lifted = 0;
  let rejected = 0;
  let stop = false;
  push({ kind: 'start', board: [], row: -1, col: -1, note: `Empty ${n} × ${n} board. Rows are filled from the top; in each row the leftmost safe column is tried first.` });
  /** Returns the attacked columns tried after the last queen of this row was lifted (or all of them). */
  const go = (row: number): number[] => {
    if (row === n) {
      found.push(cols.map((c) => c + 1));
      push({ kind: 'solution', board: [...cols], row: -1, col: -1, note: `Solution ${found.length}: every row has a queen and none attacks another (columns ${cols.map((c) => c + 1).join(' ')}).` });
      if (found.length === k) stop = true;
      return [];
    }
    let skipped: number[] = [];
    for (let c = 0; c < n; c++) {
      if (cols.some((q, r) => q === c || r - q === row - c || r + q === row + c)) {
        rejected++;
        skipped.push(c);
        continue;
      }
      cols.push(c);
      placed++;
      push({ kind: 'place', board: [...cols], row, col: c, note: `Row ${row + 1}: ${attackedText(skipped)}queen in column ${c + 1}.` });
      skipped = [];
      const tail = go(row + 1);
      if (stop) return [];
      cols.pop();
      lifted++;
      const why =
        row + 1 === n
          ? 'Look for the next solution'
          : `Row ${row + 2}: ${attackedText(tail)}no safe column left. Backtrack`;
      push({ kind: 'lift', board: [...cols], row, col: c, note: `${why}: lift the queen in row ${row + 1}, column ${c + 1}.` });
    }
    return skipped;
  };
  const tail = go(0);
  if (!stop) {
    push({ kind: 'end', board: [], row: -1, col: -1, note: `Row 1: ${attackedText(tail)}every column has been tried, so the search is over: ${found.length === 0 ? 'no solution exists' : `${found.length} solution${found.length === 1 ? '' : 's'} in all`}.` });
  }
  return { events, count, found, placed, lifted, rejected };
}

export function parseNQueens(nText: string, kText: string): { values?: NQueensInput; error?: string } {
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < 1 || n > NQUEENS_LIMITS.maxN) return { error: `The board size n must be a whole number from 1 to ${NQUEENS_LIMITS.maxN}.` };
  const k = Number(kText.trim());
  if (!kText.trim() || !Number.isInteger(k) || k < 1) return { error: 'The solution number must be a whole number from 1 up.' };
  const total = nQueensSolutions(n).length;
  if (total === 0 && k > 1) return { error: `The ${n} × ${n} board has no solution at all; use solution number 1 to watch the search fail.` };
  if (total > 0 && k > total) return { error: `The ${n} × ${n} board has only ${total} solution${total === 1 ? '' : 's'}; choose a solution number from 1 to ${total}.` };
  const size = trace(n, k, false).count;
  if (size > NQUEENS_LIMITS.maxEvents) return { error: `Reaching solution ${k} takes ${size} steps, more than ${NQUEENS_LIMITS.maxEvents}; choose an earlier solution.` };
  return { values: { n, k } };
}

export function solveNQueens(input: NQueensInput): NQueensResult {
  const { n, k } = input;
  const t = trace(n, k, true);
  const all = nQueensSolutions(n);
  const distinct = new Set(all.map(canonical)).size;
  const solution = t.found.length >= k ? t.found[k - 1]! : [];
  const head =
    all.length === 0
      ? `n = ${n}: no solution. Backtracking places ${t.placed} queen${t.placed === 1 ? '' : 's'}, lifts ${t.lifted === t.placed ? 'every one' : t.lifted} again and runs out of columns in row 1.`
      : `n = ${n}: ${all.length} solution${all.length === 1 ? '' : 's'}, ${distinct} distinct up to rotation and reflection. Solution ${k} (column${n === 1 ? '' : 's'} ${solution.join(' ')}, row by row) is reached after placing ${t.placed} queen${t.placed === 1 ? '' : 's'} and lifting ${t.lifted}.`;
  return { input, events: t.events, placed: t.placed, lifted: t.lifted, rejected: t.rejected, total: all.length, distinct, solution, found: t.found, answer: head };
}
