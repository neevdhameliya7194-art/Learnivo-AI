/**
 * The assignment problem by the Hungarian method: n workers, n jobs, one job each, least total cost.
 *   1. Balance the table with dummy rows or columns of zeros; for a maximisation problem first
 *      replace every entry by (largest entry − entry).
 *   2. Subtract each row's minimum from the row, then each column's minimum from the column.
 *   3. Cover every zero with the fewest lines (König: tick unassigned rows, then columns with a zero
 *      in a ticked row, then rows assigned in a ticked column; lines go through unticked rows and
 *      ticked columns). If there are n lines an assignment of zeros exists.
 *   4. Otherwise take the smallest uncovered entry k: subtract k from every uncovered entry and add
 *      it where two lines cross. Go back to 3.
 * Deterministic, no AI. The total is checked against every possible assignment (n ≤ 6).
 */

export const HUNGARIAN_LIMITS = { minSize: 2, maxSize: 6, maxValue: 999, maxRounds: 40 } as const;

export interface HungarianInput {
  costs: number[][];
  maximise: boolean;
}

export interface HungarianStep {
  kind: 'start' | 'rows' | 'cols' | 'cover' | 'adjust' | 'assign';
  matrix: number[][];
  coverRows: boolean[];
  coverCols: boolean[];
  /** Column assigned to each row in this step (assign step only, else −1). */
  assigned: number[];
  note: string;
}

export interface HungarianResult {
  input: HungarianInput;
  n: number;
  rows: number;
  cols: number;
  rowNames: string[];
  colNames: string[];
  /** The square table the method works on (after dummies and the maximisation change). */
  start: number[][];
  steps: HungarianStep[];
  /** Column of each row of the square table. */
  assignment: number[];
  /** Real pairs (worker, job) with their original cost. */
  pairs: { row: number; col: number; cost: number }[];
  total: number;
  /** How many different assignments reach the same best total. */
  optimalCount: number;
  /** Number of lines needed right after the row and column reductions. */
  firstLines: number;
  rounds: number;
  answer: string;
}

export function parseHungarian(text: string, maximise = false): { values?: HungarianInput; error?: string } {
  const lines = text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the cost table, one row per line, such as 9 2 7.' };
  const costs: number[][] = [];
  for (const [i, line] of lines.entries()) {
    const row: number[] = [];
    for (const t of line.split(/[\s,]+/).filter(Boolean)) {
      if (!/^\d+$/.test(t) || Number(t) > HUNGARIAN_LIMITS.maxValue) return { error: `"${t}" is not a whole number from 0 to ${HUNGARIAN_LIMITS.maxValue}.` };
      row.push(Number(t));
    }
    if (i > 0 && row.length !== costs[0]!.length) return { error: `Row ${i + 1} has ${row.length} numbers but row 1 has ${costs[0]!.length}; every row needs the same number.` };
    costs.push(row);
  }
  const { minSize: lo, maxSize: hi } = HUNGARIAN_LIMITS;
  if (costs.length < lo || costs.length > hi || costs[0]!.length < lo || costs[0]!.length > hi) return { error: `Use ${lo} to ${hi} rows (workers) and ${lo} to ${hi} columns (jobs).` };
  return { values: { costs, maximise } };
}

const copy = (m: number[][]) => m.map((r) => r.slice());

/** Maximum matching on the zero cells (rows in order, columns in order), then König's cover. */
function coverZeros(m: number[][]): { match: number[]; coverRows: boolean[]; coverCols: boolean[]; lines: number } {
  const n = m.length;
  const colOf = Array<number>(n).fill(-1);
  const rowOf = Array<number>(n).fill(-1);
  const tryRow = (i: number, seen: boolean[]): boolean => {
    for (let j = 0; j < n; j++) {
      if (m[i]![j] !== 0 || seen[j]) continue;
      seen[j] = true;
      if (rowOf[j] === -1 || tryRow(rowOf[j]!, seen)) {
        rowOf[j] = i;
        colOf[i] = j;
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < n; i++) tryRow(i, Array<boolean>(n).fill(false));
  const tickR = colOf.map((j) => j === -1);
  const tickC = Array<boolean>(n).fill(false);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < n; i++) {
      if (!tickR[i]) continue;
      for (let j = 0; j < n; j++) {
        if (m[i]![j] === 0 && !tickC[j]) {
          tickC[j] = true;
          changed = true;
          const k = rowOf[j]!;
          if (k !== -1 && !tickR[k]) tickR[k] = true;
        }
      }
    }
  }
  const coverRows = tickR.map((t) => !t);
  const coverCols = tickC;
  const lines = coverRows.filter(Boolean).length + coverCols.filter(Boolean).length;
  return { match: colOf, coverRows, coverCols, lines };
}

function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  const out: number[][] = [];
  for (const p of permutations(n - 1)) for (let k = 0; k <= p.length; k++) out.push([...p.slice(0, k), n - 1, ...p.slice(k)]);
  return out;
}

/** Best total by trying every assignment of the square table (its own costs). */
export function hungarianBruteForce(square: number[][]): { best: number; count: number } {
  let best = Infinity;
  let count = 0;
  for (const p of permutations(square.length)) {
    const t = p.reduce((s, j, i) => s + square[i]![j]!, 0);
    if (t < best) {
      best = t;
      count = 1;
    } else if (t === best) count++;
  }
  return { best, count };
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

export function solveHungarian(input: HungarianInput): HungarianResult {
  const rows = input.costs.length;
  const cols = input.costs[0]!.length;
  const n = Math.max(rows, cols);
  const rowNames = Array.from({ length: n }, (_, i) => `W${i + 1}`);
  const colNames = Array.from({ length: n }, (_, j) => `J${j + 1}`);
  const big = Math.max(...input.costs.flat());
  const start = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i < rows && j < cols ? (input.maximise ? big - input.costs[i]![j]! : input.costs[i]![j]!) : 0)));
  const none = () => Array<boolean>(n).fill(false);
  const noAssign = () => Array<number>(n).fill(-1);
  const steps: HungarianStep[] = [];
  const startNotes: string[] = [];
  if (rows < n) startNotes.push(`${n - rows} dummy row${n - rows === 1 ? '' : 's'} (${list(rowNames.slice(rows))}) of zeros make${n - rows === 1 ? 's' : ''} the table square`);
  if (cols < n) startNotes.push(`${n - cols} dummy column${n - cols === 1 ? '' : 's'} (${list(colNames.slice(cols))}) of zeros make${n - cols === 1 ? 's' : ''} the table square`);
  if (input.maximise) startNotes.push(`to maximise, every entry is replaced by ${big} − entry (the largest entry minus it), so the least of the new table is the most of the old`);
  steps.push({ kind: 'start', matrix: copy(start), coverRows: none(), coverCols: none(), assigned: noAssign(), note: startNotes.length ? `Start: ${startNotes.join('; ')}.` : `Start: the ${n} × ${n} cost table is already square.` });

  const m = copy(start);
  const rowMin = m.map((r) => Math.min(...r));
  m.forEach((r, i) => r.forEach((_, j) => (r[j]! -= rowMin[i]!)));
  steps.push({ kind: 'rows', matrix: copy(m), coverRows: none(), coverCols: none(), assigned: noAssign(), note: `Row reduction: subtract each row's smallest entry (${rowMin.map((v, i) => `${rowNames[i]} ${v}`).join(', ')}).` });
  const colMin = colNames.map((_, j) => Math.min(...m.map((r) => r[j]!)));
  m.forEach((r) => r.forEach((_, j) => (r[j]! -= colMin[j]!)));
  steps.push({
    kind: 'cols',
    matrix: copy(m),
    coverRows: none(),
    coverCols: none(),
    assigned: noAssign(),
    note: colMin.every((v) => v === 0) ? 'Column reduction: every column already has a zero, so nothing changes.' : `Column reduction: subtract each column's smallest entry (${colMin.map((v, j) => `${colNames[j]} ${v}`).join(', ')}).`,
  });

  let firstLines = -1;
  let rounds = 0;
  let cover = coverZeros(m);
  for (;;) {
    if (firstLines < 0) firstLines = cover.lines;
    const lineNames = [...rowNames.filter((_, i) => cover.coverRows[i]).map((x) => `row ${x}`), ...colNames.filter((_, j) => cover.coverCols[j]).map((x) => `column ${x}`)];
    const enough = cover.lines === n;
    steps.push({
      kind: 'cover',
      matrix: copy(m),
      coverRows: cover.coverRows.slice(),
      coverCols: cover.coverCols.slice(),
      assigned: noAssign(),
      note: `Cover the zeros: ${cover.lines} line${cover.lines === 1 ? '' : 's'} (${list(lineNames)}). ${enough ? `${n} lines = n, so an assignment of zeros exists.` : `${cover.lines} < ${n}, so the table must be changed.`}`,
    });
    if (enough || rounds >= HUNGARIAN_LIMITS.maxRounds) break;
    let k = Infinity;
    m.forEach((r, i) => r.forEach((v, j) => {
      if (!cover.coverRows[i] && !cover.coverCols[j]) k = Math.min(k, v);
    }));
    m.forEach((r, i) => r.forEach((_, j) => {
      if (!cover.coverRows[i] && !cover.coverCols[j]) r[j]! -= k;
      else if (cover.coverRows[i] && cover.coverCols[j]) r[j]! += k;
    }));
    rounds++;
    steps.push({ kind: 'adjust', matrix: copy(m), coverRows: cover.coverRows.slice(), coverCols: cover.coverCols.slice(), assigned: noAssign(), note: `Round ${rounds}: the smallest uncovered entry is ${k}. Subtract ${k} from every uncovered entry and add ${k} where two lines cross; covered entries stay.` });
    cover = coverZeros(m);
  }
  const assignment = cover.match;
  const pairs = assignment.map((j, i) => ({ row: i, col: j, cost: i < rows && j < cols ? input.costs[i]![j]! : 0 })).filter((p) => p.row < rows && p.col < cols);
  const total = pairs.reduce((s, p) => s + p.cost, 0);
  const brute = hungarianBruteForce(start);
  const pairText = assignment
    .map((j, i) => {
      if (i >= rows) return `${colNames[j]} unfilled (dummy ${rowNames[i]})`;
      if (j >= cols) return `${rowNames[i]} idle (dummy ${colNames[j]})`;
      return `${rowNames[i]} → ${colNames[j]} (${input.costs[i]![j]})`;
    })
    .join(', ');
  steps.push({ kind: 'assign', matrix: copy(m), coverRows: none(), coverCols: none(), assigned: assignment.slice(), note: `Assign one zero in every row and column: ${pairText}. Total from the original table: ${pairs.map((p) => p.cost).join(' + ')} = ${total}.` });
  const word = input.maximise ? 'Maximum total' : 'Minimum total';
  const answer = `${word} ${total}: ${pairText}.${brute.count > 1 ? ` ${brute.count} different assignments reach this total.` : ' No other assignment reaches it.'}`;
  return { input, n, rows, cols, rowNames, colNames, start, steps, assignment, pairs, total, optimalCount: brute.count, firstLines, rounds, answer };
}
