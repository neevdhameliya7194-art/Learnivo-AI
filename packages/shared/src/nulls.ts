/**
 * SQL NULLs and three-valued logic. A WHERE condition is evaluated row by row on a small table:
 *   a comparison with NULL on either side is UNKNOWN (U), IS NULL / IS NOT NULL are never UNKNOWN;
 *   NOT U = U; AND is FALSE if either side is FALSE, else U if either is U; OR is TRUE if either
 *   side is TRUE, else U if either is U;
 *   x IN (a, b…) is a = x OR b = x…, so x NOT IN (…, NULL) can never be TRUE.
 * WHERE keeps only TRUE rows, so a row that is UNKNOWN is dropped by WHERE c and by WHERE NOT c.
 * Deterministic, no AI.
 */

export const NULLS_LIMITS = { maxRows: 12, maxCols: 6, maxAtoms: 8 } as const;

export type Tv = 'T' | 'F' | 'U';
export type NullCell = number | string | null;

type Operand = { kind: 'col'; name: string } | { kind: 'lit'; value: NullCell };
export type NullExpr =
  | { kind: 'and' | 'or'; left: NullExpr; right: NullExpr }
  | { kind: 'not'; e: NullExpr }
  | { kind: 'atom'; id: number };

export interface NullAtom {
  id: number;
  text: string;
  test: { kind: 'cmp'; op: string; a: Operand; b: Operand } | { kind: 'isnull'; a: Operand; negate: boolean } | { kind: 'in'; a: Operand; list: Operand[]; negate: boolean };
}

export interface NullsInput {
  cols: string[];
  rows: NullCell[][];
  where: string;
  expr: NullExpr;
  atoms: NullAtom[];
}

export interface NullsRow {
  cells: NullCell[];
  atoms: Tv[];
  result: Tv;
}

export interface NullsResult {
  input: NullsInput;
  rows: NullsRow[];
  kept: number;
  falseRows: number;
  unknown: number;
  /** Rows WHERE NOT (condition) would keep: the FALSE ones. */
  notKept: number;
  answer: string;
}

export const nullShow = (v: NullCell) => (v === null ? 'NULL' : typeof v === 'number' ? String(v).replace('-', '−') : v);

function cell(text: string): NullCell {
  const t = text.trim();
  if (/^null$/i.test(t) || t === '') return null;
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t.replace(/^'(.*)'$/, '$1');
}

export function parseNulls(tableText: string, whereText: string): { values?: NullsInput; error?: string } {
  const lines = tableText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { error: 'Type a header row of column names, then one row per line.' };
  const cols = lines[0]!.split(',').map((s) => s.trim());
  for (const c of cols) if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(c)) return { error: `"${c.slice(0, 16)}" is not a column name: use one word of letters, digits and _.` };
  if (cols.length > NULLS_LIMITS.maxCols) return { error: `Use at most ${NULLS_LIMITS.maxCols} columns.` };
  const lower = cols.map((c) => c.toLowerCase());
  const dup = lower.find((c, i) => lower.indexOf(c) !== i);
  if (dup) return { error: `Column ${dup} appears twice.` };
  if (lines.length - 1 > NULLS_LIMITS.maxRows) return { error: `Use at most ${NULLS_LIMITS.maxRows} rows.` };
  const rows: NullCell[][] = [];
  for (const [i, l] of lines.slice(1).entries()) {
    const parts = l.split(',');
    if (parts.length !== cols.length) return { error: `Row ${i + 1} has ${parts.length} value${parts.length === 1 ? '' : 's'} but there ${cols.length === 1 ? 'is 1 column' : `are ${cols.length} columns`}.` };
    rows.push(parts.map(cell));
  }

  const src = whereText.trim().replace(/^where\s+/i, '');
  if (!src) return { error: 'Type a condition such as salary > 50000.' };
  if ((src.match(/'/g) ?? []).length % 2) return { error: "A string is not closed with '." };
  const tokens = src.match(/'[^']*'|-?\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_]*|<>|!=|<=|>=|[=<>(),]|\S/g) ?? [];
  let pos = 0;
  let error = '';
  const atoms: NullAtom[] = [];
  const kw = (w: string) => (tokens[pos] ?? '').toUpperCase() === w;
  const bad = (msg: string): NullExpr => {
    if (!error) error = msg;
    return { kind: 'atom', id: -1 };
  };
  const operand = (): Operand | null => {
    const t = tokens[pos];
    if (t === undefined) return null;
    if (/^'/.test(t)) {
      pos++;
      return { kind: 'lit', value: t.slice(1, -1) };
    }
    if (/^-?\d/.test(t)) {
      pos++;
      return { kind: 'lit', value: Number(t) };
    }
    if (/^null$/i.test(t)) {
      pos++;
      return { kind: 'lit', value: null };
    }
    if (/^[A-Za-z_]/.test(t) && !['AND', 'OR', 'NOT', 'IS', 'IN'].includes(t.toUpperCase())) {
      const k = lower.indexOf(t.toLowerCase());
      if (k < 0) {
        if (!error) error = `Unknown column "${t}". The columns are ${cols.join(', ')}.`;
        return null;
      }
      pos++;
      return { kind: 'col', name: cols[k]! };
    }
    return null;
  };
  const show = (o: Operand) => (o.kind === 'col' ? o.name : o.value === null ? 'NULL' : typeof o.value === 'number' ? String(o.value) : `'${o.value}'`);
  const comparison = (): NullExpr => {
    const start = tokens[pos];
    const a = operand();
    if (!a) return error ? bad(error) : bad(start === undefined ? 'The condition ends too early: a comparison is missing.' : `Expected a comparison such as salary > 50000 near "${start}".`);
    let test: NullAtom['test'];
    let text: string;
    if (kw('IS')) {
      pos++;
      const negate = kw('NOT');
      if (negate) pos++;
      if (!kw('NULL')) return bad('IS must be followed by NULL or NOT NULL.');
      pos++;
      test = { kind: 'isnull', a, negate };
      text = `${show(a)} IS ${negate ? 'NOT ' : ''}NULL`;
    } else if (kw('IN') || (kw('NOT') && (tokens[pos + 1] ?? '').toUpperCase() === 'IN')) {
      const negate = kw('NOT');
      pos += negate ? 2 : 1;
      if (tokens[pos] !== '(') return bad('IN needs a list in brackets, such as dept IN (\'CS\', \'EE\').');
      pos++;
      const list: Operand[] = [];
      for (;;) {
        const o = operand();
        if (!o) return bad(error || 'The IN list needs values separated by commas.');
        list.push(o);
        if (tokens[pos] === ',') pos++;
        else break;
      }
      if (tokens[pos] !== ')') return bad('The IN list is not closed with ).');
      pos++;
      test = { kind: 'in', a, list, negate };
      text = `${show(a)} ${negate ? 'NOT ' : ''}IN (${list.map(show).join(', ')})`;
    } else {
      const op = tokens[pos];
      if (!op || !['=', '<>', '!=', '<', '<=', '>', '>='].includes(op)) return bad(`After ${show(a)} put a comparison (=, <>, <, <=, >, >=), IS NULL or IN.`);
      pos++;
      const b = operand();
      if (!b) return bad(error || `Something to compare with is missing after ${op}.`);
      const o = op === '!=' ? '<>' : op;
      test = { kind: 'cmp', op: o, a, b };
      text = `${show(a)} ${o} ${show(b)}`;
    }
    const id = atoms.length;
    atoms.push({ id, text, test });
    return { kind: 'atom', id };
  };
  const primary = (): NullExpr => {
    if (kw('NOT')) {
      pos++;
      return { kind: 'not', e: primary() };
    }
    if (tokens[pos] === '(') {
      pos++;
      const e = orExpr();
      if (tokens[pos] !== ')') return bad('A bracket is not closed.');
      pos++;
      return e;
    }
    return comparison();
  };
  const andExpr = (): NullExpr => {
    let left = primary();
    while (!error && kw('AND')) {
      pos++;
      left = { kind: 'and', left, right: primary() };
    }
    return left;
  };
  const orExpr = (): NullExpr => {
    let left = andExpr();
    while (!error && kw('OR')) {
      pos++;
      left = { kind: 'or', left, right: andExpr() };
    }
    return left;
  };
  const expr = orExpr();
  if (!error && pos < tokens.length) error = `"${tokens[pos]}" is out of place.`;
  if (!error && atoms.length > NULLS_LIMITS.maxAtoms) error = `Use at most ${NULLS_LIMITS.maxAtoms} comparisons.`;
  if (error) return { error };
  return { values: { cols, rows, where: src, expr, atoms } };
}

export const tvNot = (a: Tv): Tv => (a === 'T' ? 'F' : a === 'F' ? 'T' : 'U');
export const tvAnd = (a: Tv, b: Tv): Tv => (a === 'F' || b === 'F' ? 'F' : a === 'U' || b === 'U' ? 'U' : 'T');
export const tvOr = (a: Tv, b: Tv): Tv => (a === 'T' || b === 'T' ? 'T' : a === 'U' || b === 'U' ? 'U' : 'F');

function compare(op: string, x: NullCell, y: NullCell): Tv {
  if (x === null || y === null) return 'U';
  const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
  const ok = op === '=' ? c === 0 : op === '<>' ? c !== 0 : op === '<' ? c < 0 : op === '<=' ? c <= 0 : op === '>' ? c > 0 : c >= 0;
  return ok ? 'T' : 'F';
}

export function solveNulls(input: NullsInput): NullsResult {
  const { cols, atoms } = input;
  const rows = input.rows.map((cells) => {
    const val = (o: Operand): NullCell => (o.kind === 'lit' ? o.value : cells[cols.indexOf(o.name)]!);
    const av = atoms.map((a): Tv => {
      const t = a.test;
      if (t.kind === 'cmp') return compare(t.op, val(t.a), val(t.b));
      if (t.kind === 'isnull') return (val(t.a) === null) !== t.negate ? 'T' : 'F';
      const any = t.list.map((o) => compare('=', val(t.a), val(o))).reduce(tvOr, 'F' as Tv);
      return t.negate ? tvNot(any) : any;
    });
    const ev = (e: NullExpr): Tv => (e.kind === 'atom' ? av[e.id]! : e.kind === 'not' ? tvNot(ev(e.e)) : e.kind === 'and' ? tvAnd(ev(e.left), ev(e.right)) : tvOr(ev(e.left), ev(e.right)));
    return { cells, atoms: av, result: ev(input.expr) };
  });
  const kept = rows.filter((r) => r.result === 'T').length;
  const falseRows = rows.filter((r) => r.result === 'F').length;
  const unknown = rows.length - kept - falseRows;
  const pl = (k: number) => `${k} row${k === 1 ? '' : 's'}`;
  const answer = `WHERE keeps ${kept} of ${rows.length} rows: ${pl(falseRows)} ${falseRows === 1 ? 'is' : 'are'} FALSE and ${pl(unknown)} UNKNOWN. WHERE NOT (…) keeps only the ${falseRows} FALSE, so ${unknown === 0 ? 'every row is in one result or the other' : `${pl(unknown)} ${unknown === 1 ? 'is' : 'are'} in neither`}.`;
  return { input, rows, kept, falseRows, unknown, notKept: falseRows, answer };
}
