/**
 * SQL joins on two small tables: inner, left, right and full outer joins on the columns the
 * tables share, the natural join and the cross product, with the rows that found no partner
 * and the size of every kind of join side by side. Deterministic, no AI.
 */

export const JOIN_LIMITS = { maxColumns: 5, maxRows: 8 } as const;

export interface RelTable {
  name: string;
  columns: string[];
  /** null is SQL NULL: it never equals anything, not even another NULL. */
  rows: (string | null)[][];
}

/** First line: column names. Other lines: one row each. Values separated by commas (or tabs or |). */
export function parseRelTable(text: string, name: string): { table?: RelTable; error?: string } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: `Type table ${name}: column names on the first line, then one row per line.` };
  const split = (l: string) => l.split(/[,\t|]/).map((x) => x.trim());
  const columns = split(lines[0]!);
  if (columns.some((c) => !c)) return { error: `Table ${name} has an empty column name.` };
  if (columns.some((c) => !/^[A-Za-z_][A-Za-z0-9_]{0,11}$/.test(c))) return { error: `Column names in table ${name} must be short words, like id or dept_name.` };
  if (new Set(columns.map((c) => c.toLowerCase())).size !== columns.length) return { error: `Table ${name} has the same column name twice.` };
  if (columns.length > JOIN_LIMITS.maxColumns) return { error: `Table ${name} has more than ${JOIN_LIMITS.maxColumns} columns.` };
  if (lines.length - 1 > JOIN_LIMITS.maxRows) return { error: `Table ${name} has more than ${JOIN_LIMITS.maxRows} rows.` };
  const rows: (string | null)[][] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = split(lines[i]!);
    if (cells.length !== columns.length) return { error: `Row ${i} of table ${name} has ${cells.length} value${cells.length === 1 ? '' : 's'}, but there are ${columns.length} column${columns.length === 1 ? '' : 's'}.` };
    if (cells.some((c) => c.length > 14)) return { error: `A value in row ${i} of table ${name} is too long. Keep values under 15 characters.` };
    rows.push(cells.map((c) => (c === '' || c.toLowerCase() === 'null' ? null : c)));
  }
  return { table: { name, columns, rows } };
}

export type JoinKind = 'inner' | 'left' | 'right' | 'full' | 'natural' | 'cross';
export const JOIN_INFO: Record<JoinKind, { name: string; symbol: string; keeps: string }> = {
  inner: { name: 'Inner join', symbol: '⋈', keeps: 'Only the pairs of rows that match.' },
  left: { name: 'Left outer join', symbol: '⟕', keeps: 'Every matching pair, plus each left row with no partner, padded with NULL.' },
  right: { name: 'Right outer join', symbol: '⟖', keeps: 'Every matching pair, plus each right row with no partner, padded with NULL.' },
  full: { name: 'Full outer join', symbol: '⟗', keeps: 'Every matching pair, plus the unmatched rows of both tables, padded with NULL.' },
  natural: { name: 'Natural join', symbol: '⋈', keeps: 'Matching pairs, with each shared column shown once.' },
  cross: { name: 'Cross product', symbol: '×', keeps: 'Every left row with every right row; nothing is compared.' },
};
export const JOIN_KINDS: JoinKind[] = ['inner', 'left', 'right', 'full', 'natural', 'cross'];

export interface JoinResult {
  kind: JoinKind;
  /** The columns the two tables share (compared without regard to case), named as in the left table. */
  shared: string[];
  header: string[];
  rows: string[][];
  matchedPairs: number;
  /** 1-based row numbers that found no partner. */
  leftAlone: number[];
  rightAlone: number[];
  sql: string;
  algebra: string;
  count: string;
  /** Number of rows each kind of join gives for these two tables. */
  sizes: Record<JoinKind, number>;
  notes: string[];
}

const show = (v: string | null) => v ?? 'NULL';

export function joinTables(left: RelTable, right: RelTable, kind: JoinKind): { result?: JoinResult; error?: string } {
  const sharedIdx: [number, number][] = [];
  left.columns.forEach((c, i) => {
    const j = right.columns.findIndex((d) => d.toLowerCase() === c.toLowerCase());
    if (j >= 0) sharedIdx.push([i, j]);
  });
  const shared = sharedIdx.map(([i]) => left.columns[i]!);
  if (!shared.length && kind !== 'cross') return { error: `Tables ${left.name} and ${right.name} share no column name, so there is nothing to join on. Only the cross product is possible.` };

  const matches = (l: (string | null)[], r: (string | null)[]) => sharedIdx.every(([i, j]) => l[i] !== null && r[j] !== null && l[i] === r[j]);
  const pairs: [number, number][] = [];
  left.rows.forEach((l, a) => right.rows.forEach((r, b) => {
    if (shared.length && matches(l, r)) pairs.push([a, b]);
  }));
  const leftAlone = left.rows.map((_, a) => a).filter((a) => !pairs.some(([x]) => x === a));
  const rightAlone = right.rows.map((_, b) => b).filter((b) => !pairs.some(([, y]) => y === b));
  const sizes: Record<JoinKind, number> = {
    inner: pairs.length,
    left: pairs.length + leftAlone.length,
    right: pairs.length + rightAlone.length,
    full: pairs.length + leftAlone.length + rightAlone.length,
    natural: pairs.length,
    cross: left.rows.length * right.rows.length,
  };

  const sharedRight = new Set(sharedIdx.map(([, j]) => j));
  const sharedLeft = new Set(sharedIdx.map(([i]) => i));
  const clash = (c: string, other: string[]) => other.some((d) => d.toLowerCase() === c.toLowerCase());
  let header: string[];
  let rows: string[][];
  if (kind === 'natural') {
    const restRight = right.columns.map((_, j) => j).filter((j) => !sharedRight.has(j));
    header = [...left.columns, ...restRight.map((j) => right.columns[j]!)];
    rows = pairs.map(([a, b]) => [...left.rows[a]!.map(show), ...restRight.map((j) => show(right.rows[b]![j]!))]);
  } else {
    header = [
      ...left.columns.map((c) => (clash(c, right.columns) ? `${left.name}.${c}` : c)),
      ...right.columns.map((c) => (clash(c, left.columns) ? `${right.name}.${c}` : c)),
    ];
    const nullsL = left.columns.map(() => 'NULL');
    const nullsR = right.columns.map(() => 'NULL');
    const both = (a: number, b: number) => [...left.rows[a]!.map(show), ...right.rows[b]!.map(show)];
    if (kind === 'cross') rows = left.rows.flatMap((_, a) => right.rows.map((__, b) => both(a, b)));
    else {
      rows = [];
      // Left rows in order, each with its partners; then the right rows nobody matched.
      left.rows.forEach((l, a) => {
        const mine = pairs.filter(([x]) => x === a);
        mine.forEach(([, b]) => rows.push(both(a, b)));
        if (!mine.length && (kind === 'left' || kind === 'full')) rows.push([...l.map(show), ...nullsR]);
      });
      if (kind === 'right' || kind === 'full') rightAlone.forEach((b) => rows.push([...nullsL, ...right.rows[b]!.map(show)]));
    }
  }

  const L = left.name;
  const R = right.name;
  const on = sharedIdx.map(([i, j]) => `${L}.${left.columns[i]} = ${R}.${right.columns[j]}`).join(' AND ');
  const sql =
    kind === 'cross'
      ? `SELECT * FROM ${L} CROSS JOIN ${R};`
      : kind === 'natural'
        ? `SELECT * FROM ${L} NATURAL JOIN ${R};`
        : `SELECT * FROM ${L} ${kind === 'inner' ? 'INNER' : kind === 'left' ? 'LEFT OUTER' : kind === 'right' ? 'RIGHT OUTER' : 'FULL OUTER'} JOIN ${R} ON ${on};`;
  const sym = JOIN_INFO[kind].symbol;
  const algebra = kind === 'cross' || kind === 'natural' ? `${L} ${sym} ${R}` : `${L} ${sym} (${on}) ${R}`;
  const n = (k: number, what: string) => `${k} ${what}${k === 1 ? '' : 's'}`;
  const count =
    kind === 'cross'
      ? `${left.rows.length} × ${right.rows.length} = ${n(sizes.cross, 'row')}`
      : kind === 'inner' || kind === 'natural'
        ? `${n(pairs.length, 'matching pair')} = ${n(sizes[kind], 'row')}`
        : kind === 'left'
          ? `${n(pairs.length, 'matching pair')} + ${n(leftAlone.length, 'unmatched left row')} = ${n(sizes.left, 'row')}`
          : kind === 'right'
            ? `${n(pairs.length, 'matching pair')} + ${n(rightAlone.length, 'unmatched right row')} = ${n(sizes.right, 'row')}`
            : `${n(pairs.length, 'matching pair')} + ${n(leftAlone.length, 'unmatched left row')} + ${n(rightAlone.length, 'unmatched right row')} = ${n(sizes.full, 'row')}`;
  const notes: string[] = [];
  const nullKey = (t: RelTable, idx: number[]) => t.rows.some((r) => idx.some((i) => r[i] === null));
  if (shared.length && (nullKey(left, [...sharedLeft]) || nullKey(right, [...sharedRight]))) notes.push('A NULL in a join column never matches anything, not even another NULL.');
  if (shared.length > 1) notes.push(`The tables share ${shared.length} columns (${shared.join(', ')}), so a pair of rows must agree on all of them.`);
  const partners = (side: 0 | 1, row: number) => pairs.filter((p) => p[side] === row).length;
  if (left.rows.some((_, a) => partners(0, a) > 1) || right.rows.some((_, b) => partners(1, b) > 1)) notes.push('A value is repeated in a join column, so some rows have more than one partner.');
  return { result: { kind, shared, header, rows, matchedPairs: pairs.length, leftAlone: leftAlone.map((a) => a + 1), rightAlone: rightAlone.map((b) => b + 1), sql, algebra, count, sizes, notes } };
}
