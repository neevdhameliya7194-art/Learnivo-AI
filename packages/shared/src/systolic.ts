/**
 * Systolic array for matrix multiplication (output-stationary): each cell multiplies the two numbers
 * that arrive, adds the product to its own sum, and passes the numbers on to the right and down.
 * Rows of A and columns of B enter one beat late for each row or column. Deterministic, no AI.
 */
export interface SystolicInput {
  a: number[][];
  b: number[][];
}

export interface SystolicCell {
  /** Numbers in the cell during this beat, or null when none has arrived. */
  a: number | null;
  b: number | null;
  /** The running sum after this beat, and how many products are in it. */
  sum: number;
  done: number;
}

export interface SystolicFrame {
  beat: number;
  cells: SystolicCell[][];
  busy: number;
  note: string;
}

export interface SystolicResult {
  input: SystolicInput;
  rows: number;
  inner: number;
  cols: number;
  product: number[][];
  frames: SystolicFrame[];
  beats: number;
  macs: number;
  /** Share of cell-beats that did useful work. */
  use: number;
  speedup: number;
  lines: string[];
  answer: string;
}

const neg = (n: number) => String(n).replace('-', '−');
const s4 = (x: number) => String(Number(x.toPrecision(4)));

export function parseSystolic(aText: string, bText: string): { values?: SystolicInput; error?: string } {
  const read = (text: string, name: string): { m?: number[][]; error?: string } => {
    const m = text.trim().split(/[\n;]+/).map((r) => r.trim()).filter(Boolean).map((r) => r.split(/[\s,]+/).map((t) => Number(t.replace('−', '-'))));
    if (!m.length) return { error: `Write the rows of ${name}, one on each line.` };
    if (m.some((r) => r.some((v) => !Number.isInteger(v) || Math.abs(v) > 99))) return { error: `Matrix ${name} takes whole numbers from −99 to 99, with spaces between them.` };
    if (m.some((r) => r.length !== m[0]!.length)) return { error: `Every row of ${name} needs the same number of entries.` };
    if (m.length > 4 || m[0]!.length > 4) return { error: `Matrix ${name} can be at most 4 × 4.` };
    return { m };
  };
  const a = read(aText, 'A');
  if (!a.m) return { error: a.error };
  const b = read(bText, 'B');
  if (!b.m) return { error: b.error };
  if (a.m[0]!.length !== b.m.length) return { error: `A has ${a.m[0]!.length} column${a.m[0]!.length === 1 ? '' : 's'} and B has ${b.m.length} row${b.m.length === 1 ? '' : 's'}. These must be equal.` };
  return { values: { a: a.m, b: b.m } };
}

export function solveSystolic(input: SystolicInput): SystolicResult {
  const { a, b } = input;
  const [rows, inner, cols] = [a.length, b.length, b[0]!.length];
  const beats = rows + inner + cols - 2;
  const macs = rows * inner * cols;
  let grid: SystolicCell[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ a: null, b: null, sum: 0, done: 0 })));
  const frames: SystolicFrame[] = [{ beat: 0, cells: grid, busy: 0, note: `Before the first beat every sum is 0.${rows > 1 || cols > 1 ? ' Each later row of A and column of B starts one beat after the one before it.' : ''}` }];
  for (let t = 1; t <= beats; t++) {
    const old = grid;
    // Every cell takes a from its left neighbour and b from the cell above, all at the same moment.
    grid = old.map((row, i) =>
      row.map((cell, j) => {
        const inA = j ? old[i]![j - 1]!.a : (a[i]![t - 1 - i] ?? null);
        const inB = i ? old[i - 1]![j]!.b : (b[t - 1 - j]?.[j] ?? null);
        const work = inA !== null && inB !== null;
        return { a: inA, b: inB, sum: cell.sum + (work ? inA * inB : 0), done: cell.done + (work ? 1 : 0) };
      }),
    );
    const active = grid.flatMap((row, i) => row.flatMap((x, j) => (x.a !== null && x.b !== null ? [{ i, j, x }] : [])));
    const finished = active.filter(({ x }) => x.done === inner).map(({ i, j, x }) => `C${i + 1}${j + 1} = ${neg(x.sum)}`);
    const first = active[0]!;
    frames.push({
      beat: t,
      cells: grid,
      busy: active.length,
      note: `Beat ${t}: ${active.length} of ${rows * cols} ${rows * cols === 1 ? 'cell' : 'cells'} ${active.length === 1 ? 'multiplies' : 'multiply'}. ${active.length === 1 ? 'It is' : 'One of them is'} cell ${first.i + 1},${first.j + 1}: ${neg(first.x.a!)} × ${neg(first.x.b!)} = ${neg(first.x.a! * first.x.b!)}, sum ${neg(first.x.sum)}.${finished.length ? ` Finished: ${finished.join(', ')}.` : ''}`,
    });
  }
  const product = grid.map((row) => row.map((x) => x.sum));
  const use = macs / (beats * rows * cols);
  const speedup = macs / beats;
  return {
    input,
    rows,
    inner,
    cols,
    product,
    frames,
    beats,
    macs,
    use,
    speedup,
    lines: [
      `A is ${rows} × ${inner} and B is ${inner} × ${cols}, so the array has ${rows} × ${cols} = ${rows * cols} cell${rows * cols === 1 ? '' : 's'}, one for each entry of the answer.`,
      `Work: ${rows} × ${inner} × ${cols} = ${macs} multiply-and-add steps. One cell alone would need ${macs} beats.`,
      `The last cell gets its first pair at beat ${rows} + ${cols} − 1 = ${rows + cols - 1} and needs ${inner} pairs, so it ends at beat ${rows} + ${cols} + ${inner} − 2 = ${beats}.`,
      `Speed-up: ${macs} ÷ ${beats} = ${s4(speedup)}. Use of the cells: ${macs} ÷ (${beats} × ${rows * cols}) = ${s4(use * 100)}%.`,
      `Each number is read from memory once and then handed on: ${rows * inner} + ${inner * cols} = ${rows * inner + inner * cols} reads, against ${2 * macs} if every step read its own two numbers.`,
    ],
    answer: `The product is ready after ${beats} beat${beats === 1 ? '' : 's'}: ${product.map((r) => `[${r.map(neg).join(', ')}]`).join(' ')}.`,
  };
}
