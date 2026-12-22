/**
 * GROUP BY ROLLUP and GROUP BY CUBE on a small sales table: every grouping, its subtotals, and the
 * lattice of groupings. Sums only. Deterministic, no AI; no SQL is run.
 */

export const DATACUBE_LIMITS = { maxRows: 12, maxValue: 100000 } as const;

export type CubeMode = 'rollup' | 'cube';

export interface DatacubeInput {
  dims: string[];
  /** Name of the amount column. */
  measure: string;
  rows: { keys: string[]; value: number }[];
  mode: CubeMode;
}

export interface CubeGrouping {
  /** Which columns are kept, in table order. */
  keep: boolean[];
  /** Like (region, year) or () for the grand total. */
  name: string;
  /** Computed by this query? CUBE computes every grouping. */
  used: boolean;
  /** null marks a column that is rolled up. */
  rows: { keys: (string | null)[]; total: number; count: number }[];
}

export interface DatacubeResult {
  input: DatacubeInput;
  /** All 2ⁿ groupings, finest first. */
  groupings: CubeGrouping[];
  sql: string;
  /** Rows the query returns. */
  size: number;
  lines: string[];
  answer: string;
}

export const showCubeValue = (v: number): string => String(Number(v.toFixed(2))).replace('-', '−');

export function parseDatacube(f: { table: string; mode: CubeMode }): { values?: DatacubeInput; error?: string } {
  const L = DATACUBE_LIMITS;
  const lines = f.table.split(/\n+/).map((l) => l.split(/[\s,]+/).filter(Boolean)).filter((l) => l.length);
  const head = lines[0];
  if (!head || head.length < 3 || head.length > 4) return { error: 'Start with a line of 2 or 3 column names and then the amount, such as region year sales.' };
  if (new Set(head).size < head.length || head.some((h) => !/^[A-Za-z_][A-Za-z0-9_]{0,9}$/.test(h))) return { error: 'Column names must differ, start with a letter and have at most 10 letters or digits.' };
  const body = lines.slice(1);
  if (!body.length || body.length > L.maxRows) return { error: `Type 1 to ${L.maxRows} rows under the column names.` };
  const rows: DatacubeInput['rows'] = [];
  for (const [i, w] of body.entries()) {
    if (w.length !== head.length) return { error: `Row ${i + 1} needs ${head.length} entries, one for each column.` };
    const t = w[w.length - 1]!.replace('−', '-');
    if (!/^-?\d+(\.\d{1,2})?$/.test(t) || Math.abs(Number(t)) > L.maxValue) return { error: `Row ${i + 1} must end in a number up to ${L.maxValue} with at most 2 decimals.` };
    const keys = w.slice(0, -1);
    if (keys.some((k) => k.length > 8)) return { error: `Keep the entries of row ${i + 1} to 8 letters.` };
    if (keys.some((k) => /^(null|all)$/i.test(k))) return { error: `Row ${i + 1} uses ${keys.find((k) => /^(null|all)$/i.test(k))}, which would look like a subtotal. Use another word.` };
    rows.push({ keys, value: Number(t) + 0 });
  }
  return { values: { dims: head.slice(0, -1), measure: head[head.length - 1]!, rows, mode: f.mode } };
}

export function solveDatacube(input: DatacubeInput): DatacubeResult {
  const { dims, rows, mode } = input;
  const n = dims.length;
  const isRollup = (keep: readonly boolean[]) => keep.every((k, i) => !k || i === 0 || keep[i - 1]!);
  const masks = Array.from({ length: 2 ** n }, (_, m) => dims.map((_d, i) => !(m & (2 ** (n - 1 - i)))));
  masks.sort((a, b) => b.filter(Boolean).length - a.filter(Boolean).length);
  const groupings = masks.map((keep): CubeGrouping => {
    const groups = new Map<string, CubeGrouping['rows'][number]>();
    for (const r of rows) {
      const keys = r.keys.map((k, i) => (keep[i] ? k : null));
      const id = JSON.stringify(keys);
      const g = groups.get(id) ?? { keys, total: 0, count: 0 };
      g.total += r.value;
      g.count++;
      groups.set(id, g);
    }
    const order = (a: (string | null)[], b: (string | null)[]) => {
      const i = a.findIndex((k, j) => k !== b[j]);
      return i < 0 ? 0 : a[i]! < b[i]! ? -1 : 1;
    };
    return { keep, name: `(${dims.filter((_, i) => keep[i]).join(', ')})`, used: mode === 'cube' || isRollup(keep), rows: [...groups.values()].sort((a, b) => order(a.keys, b.keys)) };
  });
  const used = groupings.filter((g) => g.used);
  const size = used.reduce((s, g) => s + g.rows.length, 0);
  const distinct = dims.map((_, i) => new Set(rows.map((r) => r.keys[i])).size);
  const total = rows.reduce((s, r) => s + r.value, 0);
  const word = mode.toUpperCase();
  const most = mode === 'cube' ? distinct.reduce((p, d) => p * (d + 1), 1) : distinct.reduce(([sum, p], d) => [sum! + p! * d, p! * d], [1, 1])[0]!;
  return {
    input,
    groupings,
    sql: `SELECT ${dims.join(', ')}, SUM(${input.measure})\nFROM facts\nGROUP BY ${word}(${dims.join(', ')});`,
    size,
    lines: [
      mode === 'cube' ? `CUBE on ${n} columns groups by every subset of them: 2^${n} = ${used.length} groupings.` : `ROLLUP on ${n} columns drops them one at a time from the right: ${n} + 1 = ${used.length} groupings.`,
      `Rows from each grouping: ${used.map((g) => `${g.name} ${g.rows.length}`).join(', ')}. Together ${size}.`,
      `The columns have ${distinct.join(', ')} different values, so the most rows possible is ${mode === 'cube' ? distinct.map((d) => `(${d} + 1)`).join(' × ') : ['1', ...distinct.map((_, i) => distinct.slice(0, i + 1).join('×'))].join(' + ')} = ${most}.${size < most ? ' Some combinations never occur, so there are fewer.' : ''}`,
      `Every grouping adds up to the same grand total, ${showCubeValue(total)}, because each one shares out the same rows.`,
    ],
    answer: `GROUP BY ${word}(${dims.join(', ')}) returns ${size} rows from ${used.length} groupings, ending with the grand total ${showCubeValue(total)}.`,
  };
}
