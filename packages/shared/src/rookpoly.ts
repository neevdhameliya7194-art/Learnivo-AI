/**
 * Rook polynomials: r_k is the number of ways to place k rooks on the forbidden squares of an
 * n × n board with no two in the same row or column. By inclusion–exclusion, the arrangements
 * (one square in every row and column) that avoid every forbidden square number
 *   N = n! − r₁(n−1)! + r₂(n−2)! − … ± rₙ0!
 * Deterministic, no AI.
 */

export const ROOKPOLY_LIMITS = { min: 2, max: 7 } as const;

export interface RookInput {
  n: number;
  /** forbidden[row][column] */
  forbidden: boolean[][];
}

export interface RookTerm {
  k: number;
  rooks: number;
  factorial: number;
  /** With its sign. */
  value: number;
}

export interface RookResult {
  input: RookInput;
  squares: number;
  /** r_0 to r_n. */
  r: number[];
  polynomial: string;
  terms: RookTerm[];
  total: number;
  allowed: number;
  /** One arrangement that avoids every forbidden square: the column of each row. */
  example: number[] | null;
  answer: string;
}

export const ROOKPOLY_EXAMPLES = [
  { label: 'Jobs and people', board: 'X...\nXX..\n..X.\n..XX' },
  { label: 'Nobody gets their own', board: 'X....\n.X...\n..X..\n...X.\n....X' },
  { label: 'Seating couples', board: 'XX...\n.XX..\n..XX.\n...XX\nX...X' },
  { label: 'Impossible', board: 'XXX.\nXXX.\n....\n....' },
] as const;

export function parseRook(text: string): { values?: RookInput; error?: string } {
  const L = ROOKPOLY_LIMITS;
  const lines = text.split('\n').map((l) => l.replace(/\s+/g, '').toUpperCase()).filter(Boolean);
  const n = lines.length;
  if (n < L.min || n > L.max) return { error: `Give a board of ${L.min} to ${L.max} rows, one on each line.` };
  if (lines.some((l) => !/^[X.]+$/.test(l))) return { error: 'Use only X (forbidden) and . (allowed) on the board.' };
  const bad = lines.findIndex((l) => l.length !== n);
  if (bad >= 0) return { error: `The board must be square: row ${bad + 1} has ${lines[bad]!.length} square${lines[bad]!.length === 1 ? '' : 's'}, not ${n}.` };
  return { values: { n, forbidden: lines.map((l) => [...l].map((c) => c === 'X')) } };
}

/** r_0 to r_n of a board, row by row over the set of columns already used. */
export function rookNumbers(board: boolean[][]): number[] {
  const n = board.length;
  let ways = new Map<number, number>([[0, 1]]);
  for (const row of board) {
    const next = new Map(ways);
    for (const [used, w] of ways) row.forEach((x, c) => x && !(used & (1 << c)) && next.set(used | (1 << c), (next.get(used | (1 << c)) ?? 0) + w));
    ways = next;
  }
  const r = Array.from({ length: n + 1 }, () => 0);
  for (const [used, w] of ways) r[[...used.toString(2)].filter((b) => b === '1').length]! += w;
  return r;
}

const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷'];

export function rookPolynomialText(r: readonly number[]): string {
  return r.map((v, k) => (v === 0 ? '' : k === 0 ? '1' : `${v === 1 ? '' : v}x${k === 1 ? '' : SUP[k]}`)).filter(Boolean).join(' + ');
}

export function solveRook(input: RookInput): RookResult {
  const { n, forbidden } = input;
  const r = rookNumbers(forbidden);
  const fact = (k: number): number => (k < 2 ? 1 : k * fact(k - 1));
  const terms = r.map((rooks, k) => ({ k, rooks, factorial: fact(n - k), value: rooks === 0 ? 0 : (k % 2 ? -1 : 1) * rooks * fact(n - k) }));
  const allowed = terms.reduce((s, t) => s + t.value, 0);
  // The first arrangement in dictionary order, by trying columns row by row.
  const place = (row: number, used: number[]): number[] | null => {
    if (row === n) return used;
    for (let c = 0; c < n; c++) {
      if (forbidden[row]![c] || used.includes(c)) continue;
      const done = place(row + 1, [...used, c]);
      if (done) return done;
    }
    return null;
  };
  const answer = allowed ? `${allowed} of the ${fact(n)} arrangements avoid every forbidden square.` : `No arrangement avoids every forbidden square: all ${fact(n)} use at least one.`;
  return { input, squares: forbidden.flat().filter(Boolean).length, r, polynomial: rookPolynomialText(r), terms, total: fact(n), allowed, example: place(0, []), answer };
}
