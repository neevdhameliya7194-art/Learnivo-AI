/**
 * Fewest and most rows in the result of a relational-algebra operation, knowing only
 * the sizes |R| = m and |S| = n (set semantics, no duplicate rows).
 *   same columns:      R ∪ S, R ∩ S, R − S
 *   R(A,B) and S(B,C): R × S, R ⋈ S, left, right and full outer joins, with B unconstrained,
 *                      B the key of S, or B the key of S and a NOT NULL foreign key in R
 *   one relation:      σ(R), π(R); and the division R(A,B) ÷ S(B)
 * Deterministic, no AI.
 */

export const ROWBOUNDS_LIMITS = { min: 1, max: 1000 } as const;

export type RowBoundsMode = 'none' | 'key' | 'fk';

export interface RowBoundsInput {
  /** Rows in R. */
  m: number;
  /** Rows in S. */
  n: number;
  mode: RowBoundsMode;
}

export type RowBoundsOp = 'union' | 'intersect' | 'minus' | 'product' | 'join' | 'left' | 'right' | 'full' | 'select' | 'project' | 'divide';

export interface RowBoundsRow {
  id: RowBoundsOp;
  /** Symbolic name, such as R ⋈ S. */
  name: string;
  /** Name in words. */
  words: string;
  min: number;
  max: number;
  /** One sentence on when each end is reached. */
  why: string;
}

export interface RowBoundsResult {
  input: RowBoundsInput;
  rows: RowBoundsRow[];
  answer: string;
}

const WHOLE = /^\d+$/;

/** “exactly 5” or “between 0 and 5”. */
export function rowBoundsRange(min: number, max: number): string {
  return min === max ? `exactly ${min}` : `between ${min} and ${max}`;
}

export const ROWBOUNDS_MODE_TEXT: Record<RowBoundsMode, string> = {
  none: 'no constraint on the join column B',
  key: 'B the key of S',
  fk: 'B the key of S and a NOT NULL foreign key in R',
};

export function parseRowBounds(mText: string, nText: string, mode: RowBoundsMode): { values?: RowBoundsInput; error?: string } {
  const { min, max } = ROWBOUNDS_LIMITS;
  const mt = mText.trim();
  if (!WHOLE.test(mt) || Number(mt) < min || Number(mt) > max) return { error: `Type the number of rows in R as a whole number from ${min} to ${max}.` };
  const nt = nText.trim();
  if (!WHOLE.test(nt) || Number(nt) < min || Number(nt) > max) return { error: `Type the number of rows in S as a whole number from ${min} to ${max}.` };
  return { values: { m: Number(mt), n: Number(nt), mode } };
}

export function solveRowBounds(input: RowBoundsInput): RowBoundsResult {
  const { m, n, mode } = input;
  const small = Math.min(m, n);
  const big = Math.max(m, n);
  const rows: RowBoundsRow[] = [
    { id: 'union', name: 'R ∪ S', words: 'union', min: big, max: m + n, why: `Fewest when the smaller relation lies inside the larger one (${big}); most when they share no row (${m} + ${n}).` },
    { id: 'intersect', name: 'R ∩ S', words: 'intersection', min: 0, max: small, why: `Empty when they share no row; at most every row of the smaller relation (${small}).` },
    { id: 'minus', name: 'R − S', words: 'difference', min: Math.max(0, m - n), max: m, why: `S can remove at most ${small} of the ${m} rows of R, and removes none when they share no row.` },
    { id: 'product', name: 'R × S', words: 'Cartesian product', min: m * n, max: m * n, why: `Every row of R is paired with every row of S: ${m} × ${n}.` },
  ];

  if (mode === 'none') {
    rows.push(
      { id: 'join', name: 'R ⋈ S', words: 'natural join', min: 0, max: m * n, why: `No rows when no B value matches; the whole product (${m * n}) when every row holds the same B value.` },
      { id: 'left', name: 'R ⟕ S', words: 'left outer join', min: m, max: m * n, why: `Every row of R appears at least once; most when every row matches every row of S.` },
      { id: 'right', name: 'R ⟖ S', words: 'right outer join', min: n, max: m * n, why: `Every row of S appears at least once; most when every row matches every row of R.` },
      { id: 'full', name: 'R ⟗ S', words: 'full outer join', min: big, max: Math.max(m * n, m + n), why: `Fewest when the rows pair off one to one (${big}); most is the larger of everything matching (${m * n}) and nothing matching (${m + n}).` },
    );
  } else if (mode === 'key') {
    rows.push(
      { id: 'join', name: 'R ⋈ S', words: 'natural join', min: 0, max: m, why: `B is the key of S, so a row of R matches at most one row of S: no more than ${m} rows, and none if nothing matches.` },
      { id: 'left', name: 'R ⟕ S', words: 'left outer join', min: m, max: m, why: `Each row of R gives exactly one row: its single match, or itself padded with NULLs.` },
      { id: 'right', name: 'R ⟖ S', words: 'right outer join', min: n, max: m + n - 1, why: `Fewest when nothing matches or the matches pair off (${n}); most when all of R matches one row of S, leaving ${n - 1} unmatched: ${m} + ${n - 1}.` },
      { id: 'full', name: 'R ⟗ S', words: 'full outer join', min: big, max: m + n, why: `Fewest when the rows pair off (${big}); most when nothing matches (${m} + ${n}).` },
    );
  } else {
    rows.push(
      { id: 'join', name: 'R ⋈ S', words: 'natural join', min: m, max: m, why: `Every row of R points at exactly one row of S, so the join has one row for each row of R.` },
      { id: 'left', name: 'R ⟕ S', words: 'left outer join', min: m, max: m, why: `No row of R is left unmatched, so this is the same as the natural join.` },
      { id: 'right', name: 'R ⟖ S', words: 'right outer join', min: big, max: m + n - 1, why: `${m} matched rows plus the rows of S that nothing points at: as few as ${big - m} and as many as ${n - 1}.` },
      { id: 'full', name: 'R ⟗ S', words: 'full outer join', min: big, max: m + n - 1, why: `No row of R is unmatched, so this is the same as the right outer join.` },
    );
  }

  const quotient = Math.floor(m / n);
  rows.push(
    { id: 'select', name: 'σ(R)', words: 'selection', min: 0, max: m, why: `A condition can reject every row or keep all ${m}.` },
    { id: 'project', name: 'π(R)', words: 'projection', min: 1, max: m, why: `Duplicates are removed, so the rows can collapse to one; at most ${m} stay.` },
    { id: 'divide', name: 'R ÷ S', words: 'division R(A, B) ÷ S(B)', min: 0, max: quotient, why: `Each A value in the answer needs ${n} ${n === 1 ? 'row' : 'rows'} of R, one for every row of S: at most ⌊${m} / ${n}⌋ = ${quotient}.` },
  );

  const of = (id: RowBoundsOp) => {
    const row = rows.find((x) => x.id === id)!;
    return rowBoundsRange(row.min, row.max);
  };
  const answer = `R has ${m} ${m === 1 ? 'row' : 'rows'} and S has ${n}. With ${ROWBOUNDS_MODE_TEXT[mode]}, the natural join R ⋈ S has ${of('join')} ${of('join') === 'exactly 1' ? 'row' : 'rows'}, the left outer join ${of('left')} and the full outer join ${of('full')}. The union has ${of('union')} ${of('union') === 'exactly 1' ? 'row' : 'rows'}, the intersection ${of('intersect')} and R − S ${of('minus')}.`;
  return { input, rows, answer };
}
