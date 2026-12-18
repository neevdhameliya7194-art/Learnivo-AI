/**
 * Bitmap indexes. A table has two columns; each distinct value of a column gets a bitmap with
 * one bit per row (1 where the row has that value). A query of name = value terms joined by AND,
 * OR, NOT and brackets is answered by ANDing, ORing and complementing those bitmaps, without
 * reading the rows. Deterministic, no AI.
 */

export const BMI_LIMITS = { maxRows: 32, maxValues: 8, maxQuery: 200, ridBits: 32 } as const;

export interface BmiColumn {
  name: string;
  cells: string[];
}

export interface BmiInput {
  columns: [BmiColumn, BmiColumn];
  query: string;
}

export interface BmiIndexColumn {
  name: string;
  /** Distinct values, first-seen order. */
  values: string[];
  /** One bitmap per value, row 1 first. */
  bitmaps: string[];
}

export interface BmiStep {
  label: string;
  bits: string;
  note: string;
}

export interface BmiResult {
  input: BmiInput;
  rows: number;
  index: [BmiIndexColumn, BmiIndexColumn];
  steps: BmiStep[];
  /** The query, written back with only the brackets it needs. */
  queryText: string;
  result: string;
  matches: number[];
  /** Bits in both bitmap indexes: rows × distinct values, summed over the columns. */
  indexBits: number;
  /** Bits for row-id lists instead (one 32-bit row id per row per column). */
  ridBits: number;
  answer: string;
}

type Node = { kind: 'term'; col: number; value: string } | { kind: 'not'; a: Node } | { kind: 'and' | 'or'; a: Node; b: Node };

const NAME = /^[A-Za-z_][A-Za-z0-9_]{0,15}$/;
const VALUE = /^[A-Za-z0-9_.+-]{1,12}$/;

function parseColumn(text: string, which: string): { col?: BmiColumn; error?: string } {
  const m = text.trim().match(/^([^:]*):(.*)$/s);
  if (!m) return { error: `Write the ${which} column as a name, a colon and its values, such as branch: CSE ECE CSE.` };
  const name = m[1]!.trim();
  if (!NAME.test(name)) return { error: `The ${which} column name must be one word that starts with a letter, such as branch.` };
  const cells = m[2]!.split(/[\s,]+/).filter(Boolean);
  if (!cells.length) return { error: `The ${which} column has no values. Type one value per row after the colon.` };
  for (const c of cells) if (!VALUE.test(c)) return { error: `"${c}" is not a value. Use letters, digits and _ . + -, up to 12 characters.` };
  return { col: { name, cells } };
}

export function parseBitmapIndex(firstText: string, secondText: string, query: string): { values?: BmiInput; error?: string } {
  const a = parseColumn(firstText, 'first');
  if (!a.col) return { error: a.error };
  const b = parseColumn(secondText, 'second');
  if (!b.col) return { error: b.error };
  if (a.col.name.toLowerCase() === b.col.name.toLowerCase()) return { error: 'The two columns need different names.' };
  if (a.col.cells.length !== b.col.cells.length) return { error: `The two columns need the same number of rows (${a.col.cells.length} and ${b.col.cells.length}).` };
  if (a.col.cells.length > BMI_LIMITS.maxRows) return { error: `Use at most ${BMI_LIMITS.maxRows} rows.` };
  for (const col of [a.col, b.col]) {
    const distinct = new Set(col.cells.map((c) => c.toLowerCase())).size;
    if (distinct > BMI_LIMITS.maxValues) return { error: `A column can have at most ${BMI_LIMITS.maxValues} different values here (${col.name} has ${distinct}).` };
  }
  const q = query.trim();
  if (!q) return { error: `Type a query such as ${a.col.name} = ${a.col.cells[0]} AND ${b.col.name} = ${b.col.cells[0]}.` };
  if (q.length > BMI_LIMITS.maxQuery) return { error: `Keep the query under ${BMI_LIMITS.maxQuery} characters.` };
  const values: BmiInput = { columns: [a.col, b.col], query: q };
  const tree = parseQuery(values);
  if (tree.error) return { error: tree.error };
  return { values };
}

function tokenize(q: string): string[] | undefined {
  const out: string[] = [];
  const re = /\s*(\(|\)|=|[A-Za-z0-9_.+-]+)/y;
  let i = 0;
  while (i < q.length) {
    if (/\s/.test(q[i]!)) {
      i++;
      continue;
    }
    re.lastIndex = i;
    const m = re.exec(q);
    if (!m) return undefined;
    out.push(m[1]!);
    i = re.lastIndex;
  }
  return out;
}

function parseQuery(input: BmiInput): { node?: Node; error?: string } {
  const names = input.columns.map((c) => c.name);
  const help = `Write terms like ${names[0]} = ${input.columns[0].cells[0]} joined by AND, OR, NOT and brackets.`;
  const toks = tokenize(input.query);
  if (!toks) return { error: `The query has a character that cannot be read. ${help}` };
  let p = 0;
  const kw = (t: string | undefined, k: string) => t !== undefined && t.toUpperCase() === k;
  const fail = (what: string): never => {
    throw new Error(`${what} ${help}`);
  };
  const factor = (): Node => {
    const t = toks[p];
    if (t === undefined) fail('The query ends too soon.');
    if (kw(t, 'NOT')) {
      p++;
      return { kind: 'not', a: factor() };
    }
    if (t === '(') {
      p++;
      const e = expr();
      if (toks[p] !== ')') fail('A bracket is not closed.');
      p++;
      return e;
    }
    if (t === ')' || t === '=' || kw(t, 'AND') || kw(t, 'OR')) fail(`"${t}" is in the wrong place.`);
    const col = names.findIndex((n) => n.toLowerCase() === t!.toLowerCase());
    if (col < 0) fail(`"${t}" is not a column. Use ${names[0]} or ${names[1]}.`);
    p++;
    if (toks[p] !== '=') fail(`After ${names[col]} comes = and a value.`);
    p++;
    const v = toks[p];
    if (v === undefined || v === '(' || v === ')' || v === '=' || kw(v, 'AND') || kw(v, 'OR') || kw(v, 'NOT')) fail(`After ${names[col]} = comes a value.`);
    p++;
    return { kind: 'term', col, value: v! };
  };
  const term = (): Node => {
    let n = factor();
    while (kw(toks[p], 'AND')) {
      p++;
      n = { kind: 'and', a: n, b: factor() };
    }
    return n;
  };
  const expr = (): Node => {
    let n = term();
    while (kw(toks[p], 'OR')) {
      p++;
      n = { kind: 'or', a: n, b: term() };
    }
    return n;
  };
  try {
    const node = expr();
    if (p < toks.length) fail(`"${toks[p]}" is in the wrong place.`);
    return { node };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const PREC = { or: 1, and: 2, not: 3, term: 4 } as const;

function show(n: Node, input: BmiInput, index: BmiIndexColumn[], parent = 0): string {
  let s: string;
  if (n.kind === 'term') {
    const col = index[n.col]!;
    const v = col.values.find((x) => x.toLowerCase() === n.value.toLowerCase()) ?? n.value;
    s = `${col.name} = ${v}`;
  } else if (n.kind === 'not') s = `NOT ${show(n.a, input, index, PREC.not)}`;
  else s = `${show(n.a, input, index, PREC[n.kind])} ${n.kind.toUpperCase()} ${show(n.b, input, index, PREC[n.kind] + 1)}`;
  return PREC[n.kind] < parent ? `(${s})` : s;
}

const ones = (bits: string) => [...bits].filter((b) => b === '1').length;

export function solveBitmapIndex(input: BmiInput): BmiResult {
  const rows = input.columns[0].cells.length;
  const index = input.columns.map((c) => {
    const values: string[] = [];
    for (const cell of c.cells) if (!values.some((v) => v.toLowerCase() === cell.toLowerCase())) values.push(cell);
    const bitmaps = values.map((v) => c.cells.map((cell) => (cell.toLowerCase() === v.toLowerCase() ? '1' : '0')).join(''));
    return { name: c.name, values, bitmaps };
  }) as [BmiIndexColumn, BmiIndexColumn];
  const node = parseQuery(input).node!;
  const steps: BmiStep[] = [];
  const seen = new Set<string>();
  const record = (label: string, bits: string, note: string) => {
    if (seen.has(label)) return;
    seen.add(label);
    steps.push({ label, bits, note });
  };
  const evalNode = (n: Node): string => {
    const label = show(n, input, index);
    if (n.kind === 'term') {
      const col = index[n.col]!;
      const k = col.values.findIndex((v) => v.toLowerCase() === n.value.toLowerCase());
      const bits = k >= 0 ? col.bitmaps[k]! : '0'.repeat(rows);
      record(label, bits, k >= 0 ? `The bitmap of ${col.values[k]} in ${col.name}, read straight from the index: ${ones(bits)} of ${rows} rows.` : `No row has ${col.name} = ${n.value}, so its bitmap is all zeros.`);
      return bits;
    }
    if (n.kind === 'not') {
      const a = evalNode(n.a);
      const bits = [...a].map((b) => (b === '1' ? '0' : '1')).join('');
      record(label, bits, `NOT flips every bit of ${a}: ${ones(bits)} rows.`);
      return bits;
    }
    const a = evalNode(n.a);
    const b = evalNode(n.b);
    const bits = [...a].map((x, i) => (n.kind === 'and' ? (x === '1' && b[i] === '1' ? '1' : '0') : x === '1' || b[i] === '1' ? '1' : '0')).join('');
    record(label, bits, `${a} ${n.kind.toUpperCase()} ${b} = ${bits}, bit by bit: ${ones(bits)} rows.`);
    return bits;
  };
  const result = evalNode(node);
  const queryText = show(node, input, index);
  const matches = [...result].flatMap((b, i) => (b === '1' ? [i + 1] : []));
  const indexBits = rows * (index[0].values.length + index[1].values.length);
  const ridBits = 2 * rows * BMI_LIMITS.ridBits;
  const list = matches.length === 0 ? 'none' : matches.length === 1 ? `row ${matches[0]}` : `rows ${matches.slice(0, -1).join(', ')} and ${matches.at(-1)}`;
  const answer = `The query ${queryText} matches ${matches.length} of ${rows} rows (${list}). Its result bitmap is ${result}.`;
  return { input, rows, index, steps, queryText, result, matches, indexBits, ridBits, answer };
}
