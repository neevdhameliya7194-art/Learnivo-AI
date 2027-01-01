/**
 * Primary horizontal fragmentation of a table for a distributed database. The simple predicates p₁ … pₙ give
 * 2ⁿ minterms (each predicate or its opposite, joined by AND). Minterms that contradict themselves are dropped,
 * literals that follow from the others are left out, and every other minterm is one fragment. A query has to visit
 * only fragments whose minterm does not contradict it. Deterministic, no AI.
 */

export type HfOp = '=' | '≠' | '<' | '≤' | '>' | '≥';

export interface HfPred {
  col: number;
  op: HfOp;
  /** A number for number columns, otherwise text in lower case. */
  value: number | string;
  text: string;
}

export interface HfInput {
  columns: string[];
  numeric: boolean[];
  rows: string[][];
  preds: HfPred[];
  query: HfPred[];
}

export interface HfFragment {
  name: string;
  /** Which predicates hold. */
  signs: boolean[];
  /** The condition without parts that follow from the rest. */
  condition: string;
  rows: number[];
  needed: boolean;
}

export interface HfResult {
  input: HfInput;
  minterms: number;
  impossible: { signs: boolean[]; full: string }[];
  fragments: HfFragment[];
  /** Fragment of every row. */
  home: number[];
  answer: string;
}

export const HFRAG_LIMITS = { columns: 5, rows: 12, preds: 4 } as const;
const OPPOSITE: Record<HfOp, HfOp> = { '=': '≠', '≠': '=', '<': '≥', '≥': '<', '>': '≤', '≤': '>' };

export function hfHolds(p: Pick<HfPred, 'op' | 'value'>, v: number | string): boolean {
  switch (p.op) {
    case '=':
      return v === p.value;
    case '≠':
      return v !== p.value;
    case '<':
      return v < p.value;
    case '≤':
      return v <= p.value;
    case '>':
      return v > p.value;
    default:
      return v >= p.value;
  }
}

export const hfNot = (p: HfPred): HfPred => {
  const op = OPPOSITE[p.op];
  return { ...p, op, text: p.text.replace(` ${p.op} `, ` ${op} `) };
};

/** Values that show every possible case of one column: the constants, one between each two, and one outside. */
function samples(preds: HfPred[]): (number | string)[] {
  const nums = [...new Set(preds.map((p) => p.value).filter((v): v is number => typeof v === 'number'))].sort((a, b) => a - b);
  if (nums.length) return [nums[0]! - 1, ...nums.flatMap((v, i) => [v, i + 1 < nums.length ? (v + nums[i + 1]!) / 2 : v + 1])];
  return [...new Set(preds.map((p) => p.value)), '\u0000another value'];
}

/** Can one row fulfil all of these at the same time? */
export function hfPossible(preds: HfPred[]): boolean {
  return [...new Set(preds.map((p) => p.col))].every((col) => {
    const own = preds.filter((p) => p.col === col);
    return samples(own).some((v) => own.every((p) => hfHolds(p, v)));
  });
}

/** Leaves out what follows from the rest: equalities stay longest, because they say the most. */
function shorten(preds: HfPred[]): HfPred[] {
  let out = preds;
  for (const p of [...preds].sort((a, b) => Number(a.op === '=') - Number(b.op === '='))) {
    const rest = out.filter((q) => q !== p);
    if (rest.length && !hfPossible([...rest, hfNot(p)])) out = rest;
  }
  return out;
}

const cell = (input: Pick<HfInput, 'numeric' | 'rows'>, row: number, col: number): number | string => (input.numeric[col] ? Number(input.rows[row]![col]) : input.rows[row]![col]!.toLowerCase());

export function solveHf(input: HfInput): HfResult {
  const { preds, query, rows } = input;
  const total = 2 ** preds.length;
  const impossible: HfResult['impossible'] = [];
  const fragments: HfFragment[] = [];
  for (let k = 0; k < total; k++) {
    // All predicates true comes first.
    const signs = preds.map((_, i) => !((k >> (preds.length - 1 - i)) & 1));
    const all = preds.map((p, i) => (signs[i] ? p : hfNot(p)));
    if (!hfPossible(all)) {
      impossible.push({ signs, full: all.map((p) => p.text).join(' and ') });
      continue;
    }
    const mine = rows.map((_, i) => i).filter((i) => all.every((p) => hfHolds(p, cell(input, i, p.col))));
    fragments.push({ name: `F${fragments.length + 1}`, signs, condition: shorten(all).map((p) => p.text).join(' and '), rows: mine, needed: hfPossible([...all, ...query]) });
  }
  const home = rows.map((_, i) => fragments.findIndex((f) => f.rows.includes(i)));
  const empty = fragments.filter((f) => !f.rows.length).length;
  const n = preds.length;
  const answer = `${n} predicate${n === 1 ? '' : 's'} give${n === 1 ? 's' : ''} ${total} minterms${impossible.length ? `; ${impossible.length} contradict${impossible.length === 1 ? 's itself' : ' themselves'}` : ''}. The table splits into ${fragments.length} fragments${empty ? `, ${empty} of them empty now` : ''}.`;
  return { input, minterms: total, impossible, fragments, home, answer };
}

const NUMBER = /^[-−]?\d+(\.\d+)?$/;
const toNumber = (s: string) => Number(s.replace('−', '-'));

export function parseHf(t: { table: string; preds: string; query: string }): { values?: HfInput; error?: string } {
  const { columns: maxC, rows: maxR, preds: maxP } = HFRAG_LIMITS;
  const lines = t.table.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(',').map((s) => s.trim()));
  if (lines.length < 2) return { error: 'Type the column names in the first line and at least one row below it.' };
  const columns = lines[0]!;
  if (columns.length > maxC || lines.length - 1 > maxR) return { error: `Use at most ${maxC} columns and ${maxR} rows.` };
  const strange = columns.find((c) => !/^[a-z]\w{0,15}$/i.test(c));
  if (strange !== undefined) return { error: `"${strange}" is not a column name. Use letters, digits and _ only.` };
  if (new Set(columns.map((c) => c.toLowerCase())).size < columns.length) return { error: 'Two columns have the same name.' };
  const rows = lines.slice(1);
  const uneven = rows.findIndex((r) => r.length !== columns.length || r.some((v) => !v));
  if (uneven >= 0) return { error: `Row ${uneven + 1} needs ${columns.length} values with commas between them.` };
  const numeric = columns.map((_, j) => rows.every((r) => NUMBER.test(r[j]!)));
  const clean = rows.map((r) => r.map((v, j) => (numeric[j] ? String(toNumber(v)) : v)));

  const read = (s: string): HfPred | string => {
    const m = /^(\w+)\s*(<=|>=|<>|!=|=|<|>|≤|≥|≠)\s*(.+)$/.exec(s);
    const col = m ? columns.findIndex((c) => c.toLowerCase() === m[1]!.toLowerCase()) : -1;
    if (!m || col < 0) return `"${s.slice(0, 30)}" is not a condition on a column. Type one such as ${columns.at(-1)} = ${rows[0]!.at(-1)}.`;
    const op = ({ '<=': '≤', '>=': '≥', '<>': '≠', '!=': '≠' }[m[2]!] ?? m[2]!) as HfOp;
    const raw = m[3]!.trim().replace(/^(['"])(.*)\1$/, '$2');
    if (numeric[col]) {
      if (!NUMBER.test(raw)) return `${columns[col]} holds numbers, so "${raw.slice(0, 20)}" does not fit.`;
      return { col, op, value: toNumber(raw), text: `${columns[col]} ${op} ${String(toNumber(raw)).replace('-', '−')}` };
    }
    if (op !== '=' && op !== '≠') return `${columns[col]} holds text. Use = or ≠ with it.`;
    return { col, op, value: raw.toLowerCase(), text: `${columns[col]} ${op} ${raw}` };
  };
  const list = (s: string, sep: RegExp) => s.split(sep).map((x) => x.trim()).filter(Boolean).map(read);
  const preds = list(t.preds, /[\n;]+/);
  const query = list(t.query, /\s+and\s+|[\n;]+/i);
  const bad = [...preds, ...query].find((p): p is string => typeof p === 'string');
  if (bad) return { error: bad };
  if (!preds.length || preds.length > maxP) return { error: `Type 1 to ${maxP} predicates, one per line.` };
  const [ps, qs] = [preds as HfPred[], query as HfPred[]];
  const same = ps.find((p, i) => ps.some((q, j) => j < i && q.col === p.col && q.value === p.value && (q.op === p.op || q.op === OPPOSITE[p.op])));
  if (same) return { error: `"${same.text}" says the same as an earlier predicate, or its opposite. Leave it out.` };
  if (qs.length && !hfPossible(qs)) return { error: 'The query contradicts itself, so it needs no fragment at all.' };
  return { values: { columns, numeric, rows: clean, preds: ps, query: qs } };
}
