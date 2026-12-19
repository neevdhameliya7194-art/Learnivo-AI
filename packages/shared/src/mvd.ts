/**
 * Multivalued dependencies and fourth normal form, tested on a table of rows. X ↠ Y holds in a
 * relation r(R) when, for every two rows that agree on X, the row taking X and Y from the first
 * and the rest Z = R − X − Y from the second is also in r. Equivalently, within each X-group the
 * (Y, Z) pairs are every Y value with every Z value. The missing rows are exactly the spurious
 * rows the natural join of the projections on X ∪ Y and X ∪ Z would add. A table can refute a
 * dependency but never prove one for all future data. Deterministic, no AI.
 */

export const MVD_LIMITS = { maxAttrs: 6, maxRows: 20, maxValue: 12 } as const;

export interface MvdInput {
  attrs: string[];
  rows: string[][];
  /** Column indexes of X and Y, in attribute order. */
  x: number[];
  y: number[];
}

export interface MvdGroup {
  /** The X values, joined with ", ". */
  key: string;
  /** Row indexes (0-based) in this group. */
  rows: number[];
  yValues: string[];
  zValues: string[];
  /** Rows the MVD needs but the table lacks. */
  missing: string[][];
}

export interface MvdResult {
  input: MvdInput;
  z: number[];
  trivial: boolean;
  holds: boolean;
  /** X → Y also holds (each X value has one Y value). */
  fd: boolean;
  /** No two rows share an X value, so X is a superkey of this table. */
  xSuperkey: boolean;
  violates4nf: boolean;
  groups: MvdGroup[];
  missing: string[][];
  r1: { attrs: string[]; rows: string[][] };
  r2: { attrs: string[]; rows: string[][] };
  joinRows: number;
  /** "Course ↠ Teacher". */
  label: string;
  answer: string;
}

const NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

function attrList(text: string, attrs: string[], side: string): { cols?: number[]; error?: string } {
  const names = text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!names.length) return { error: `Name at least one attribute on the ${side} side of ↠.` };
  const cols: number[] = [];
  for (const n of names) {
    const i = attrs.findIndex((a) => a.toLowerCase() === n.toLowerCase());
    if (i < 0) return { error: `"${n}" is not one of the attributes ${attrs.join(', ')}.` };
    if (!cols.includes(i)) cols.push(i);
  }
  return { cols: cols.sort((a, b) => a - b) };
}

export function parseMvd(attrsText: string, rowsText: string, mvdText: string): { values?: MvdInput; error?: string } {
  const attrs = attrsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (attrs.length < 2 || attrs.length > MVD_LIMITS.maxAttrs) return { error: `List 2 to ${MVD_LIMITS.maxAttrs} attributes separated by commas, such as Course, Teacher, Book.` };
  for (const a of attrs) if (!NAME.test(a)) return { error: `"${a}" is not an attribute name. Use a letter followed by letters, digits or _.` };
  if (new Set(attrs.map((a) => a.toLowerCase())).size !== attrs.length) return { error: 'Each attribute name must be different.' };
  const lines = rowsText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type at least one row, values separated by commas and rows by semicolons.' };
  if (lines.length > MVD_LIMITS.maxRows) return { error: `Use at most ${MVD_LIMITS.maxRows} rows.` };
  const rows: string[][] = [];
  for (const [i, line] of lines.entries()) {
    const vals = line.split(',').map((s) => s.trim());
    if (vals.length !== attrs.length) return { error: `Row ${i + 1} has ${vals.length} value${vals.length === 1 ? '' : 's'}; it needs ${attrs.length}, one per attribute.` };
    if (vals.some((v) => !v || v.length > MVD_LIMITS.maxValue)) return { error: `Row ${i + 1}: each value needs 1 to ${MVD_LIMITS.maxValue} characters.` };
    const j = rows.findIndex((r) => r.join('\u0000') === vals.join('\u0000'));
    if (j >= 0) return { error: `Row ${i + 1} repeats row ${j + 1}; a relation has no duplicate rows.` };
    rows.push(vals);
  }
  const m = /^(.*?)(?:->>|→→|↠|-»)(.*)$/.exec(mvdText.trim());
  if (!m) return { error: 'Write the dependency as X ->> Y, such as Course ->> Teacher.' };
  const x = attrList(m[1]!, attrs, 'left');
  if (x.error) return { error: x.error };
  const y = attrList(m[2]!, attrs, 'right');
  if (y.error) return { error: y.error };
  if (y.cols!.some((c) => x.cols!.includes(c))) return { error: 'Keep X and Y apart: an attribute cannot be on both sides.' };
  return { values: { attrs, rows, x: x.cols!, y: y.cols! } };
}

const pickCols = (row: string[], cols: number[]) => cols.map((c) => row[c]!);
const K = (vals: string[]) => vals.join('\u0000');

function project(rows: string[][], cols: number[]): string[][] {
  const seen = new Set<string>();
  const out: string[][] = [];
  for (const r of rows) {
    const p = pickCols(r, cols);
    if (!seen.has(K(p))) {
      seen.add(K(p));
      out.push(p);
    }
  }
  return out;
}

export function solveMvd(input: MvdInput): MvdResult {
  const { attrs, rows, x, y } = input;
  const z = attrs.map((_, i) => i).filter((i) => !x.includes(i) && !y.includes(i));
  const trivial = z.length === 0;
  const have = new Set(rows.map(K));
  const groups: MvdGroup[] = [];
  const order: string[] = [];
  const byKey = new Map<string, number[]>();
  rows.forEach((r, i) => {
    const k = K(pickCols(r, x));
    if (!byKey.has(k)) {
      byKey.set(k, []);
      order.push(k);
    }
    byKey.get(k)!.push(i);
  });
  const missing: string[][] = [];
  let fd = true;
  for (const k of order) {
    const idx = byKey.get(k)!;
    const ys = project(idx.map((i) => rows[i]!), y);
    const zs = project(idx.map((i) => rows[i]!), z);
    if (ys.length > 1) fd = false;
    const miss: string[][] = [];
    const xv = pickCols(rows[idx[0]!]!, x);
    for (const yv of ys)
      for (const zv of zs) {
        const row: string[] = new Array(attrs.length);
        x.forEach((c, i) => (row[c] = xv[i]!));
        y.forEach((c, i) => (row[c] = yv[i]!));
        z.forEach((c, i) => (row[c] = zv[i]!));
        if (!have.has(K(row))) miss.push(row);
      }
    missing.push(...miss);
    groups.push({ key: xv.join(', '), rows: idx, yValues: ys.map((v) => v.join(', ')), zValues: zs.map((v) => v.join(', ')), missing: miss });
  }
  const holds = missing.length === 0;
  const xSuperkey = groups.every((g) => g.rows.length === 1);
  const violates4nf = holds && !trivial && !xSuperkey;
  const xy = [...x, ...y].sort((a, b) => a - b);
  const xz = [...x, ...z].sort((a, b) => a - b);
  const r1 = { attrs: xy.map((i) => attrs[i]!), rows: project(rows, xy) };
  const r2 = { attrs: xz.map((i) => attrs[i]!), rows: project(rows, xz) };
  const joinRows = rows.length + missing.length;
  const nm = (cols: number[]) => cols.map((i) => attrs[i]!).join(', ');
  const label = `${nm(x)} ↠ ${nm(y)}`;
  const show = (r: string[]) => `(${r.join(', ')})`;
  let answer: string;
  if (trivial) answer = `${label} is trivial: X ∪ Y is every attribute, so it holds in any table and never breaks 4NF.`;
  else if (!holds)
    answer = `${label} does not hold: ${missing.length} row${missing.length === 1 ? ' is' : 's are'} missing, such as ${show(missing[0]!)}. Splitting into (${r1.attrs.join(', ')}) and (${r2.attrs.join(', ')}) would join back to ${joinRows} rows, ${missing.length} of them spurious.`;
  else if (xSuperkey) answer = `${label} holds, but every ${nm(x)} value appears once, so ${nm(x)} is a superkey of this table and 4NF is not broken.`;
  else
    answer = `${label} holds and is not trivial, and ${nm(x)} is not a superkey, so the table breaks 4NF${fd ? ` (it is even the functional dependency ${nm(x)} → ${nm(y)})` : ''}. Split it into (${r1.attrs.join(', ')}) and (${r2.attrs.join(', ')}): the join gives back exactly the ${rows.length} rows.`;
  return { input, z, trivial, holds, fd, xSuperkey, violates4nf, groups, missing, r1, r2, joinRows, label, answer };
}
