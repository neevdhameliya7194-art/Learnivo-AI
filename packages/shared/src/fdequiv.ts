/**
 * Equivalence of two sets of functional dependencies F and G over the same relation.
 * F covers G when every dependency X → Y of G follows from F, which is tested with the
 * attribute closure: Y ⊆ X⁺ computed under F. F and G are equivalent (F⁺ = G⁺) when F covers G
 * and G covers F. Deterministic, no AI.
 */
import { closure, parseSchema, showFd, showSet, type Fd } from './dblab';

export const FDEQUIV_LIMITS = { maxAttrs: 10, maxFds: 12 } as const;

export interface FdEquivInput {
  attrs: string[];
  f: Fd[];
  g: Fd[];
}

export interface FdEquivRow {
  /** The set the dependency belongs to. */
  from: 'F' | 'G';
  /** The set it is tested against. */
  under: 'F' | 'G';
  fd: string;
  lhs: string[];
  rhs: string[];
  /** The closure of the left side under the other set, in attribute order. */
  closure: string[];
  implied: boolean;
  /** Right-side attributes that are not in the closure. */
  missing: string[];
  steps: string[];
  note: string;
}

export interface FdEquivResult {
  input: FdEquivInput;
  rows: FdEquivRow[];
  fCoversG: boolean;
  gCoversF: boolean;
  equivalent: boolean;
  answer: string;
}

export function parseFdEquiv(attrText: string, fText: string, gText: string): { values?: FdEquivInput; error?: string } {
  if (!fText.trim()) return { error: 'Set F needs at least one dependency, such as A -> B.' };
  if (!gText.trim()) return { error: 'Set G needs at least one dependency, such as A -> B.' };
  const pa = parseSchema(attrText, '');
  if (!pa.schema) return { error: pa.error };
  const pf = parseSchema(attrText, fText);
  if (!pf.schema) return { error: `F: ${pf.error}` };
  const pg = parseSchema(attrText, gText);
  if (!pg.schema) return { error: `G: ${pg.error}` };
  if (pf.schema.fds.length > FDEQUIV_LIMITS.maxFds || pg.schema.fds.length > FDEQUIV_LIMITS.maxFds) return { error: `Use at most ${FDEQUIV_LIMITS.maxFds} dependencies in each set.` };
  return { values: { attrs: pf.schema.attrs, f: pf.schema.fds, g: pg.schema.fds } };
}

function test(fd: Fd, from: 'F' | 'G', other: readonly Fd[], attrs: readonly string[]): FdEquivRow {
  const under = from === 'F' ? 'G' : 'F';
  const c = closure(fd.lhs, other, attrs);
  const have = new Set(c.result);
  const missing = attrs.filter((a) => fd.rhs.includes(a) && !have.has(a));
  const text = showFd(fd, attrs);
  const lhs = showSet(fd.lhs, attrs);
  const plus = `(${lhs})⁺ under ${under} = ${showSet(c.result, attrs)}`;
  const note = missing.length
    ? `${text} from ${from}: ${plus}, which lacks ${showSet(missing, attrs)}, so ${under} does not imply it.`
    : `${text} from ${from}: ${plus}, which contains ${showSet(fd.rhs, attrs)}, so ${under} implies it.`;
  return { from, under, fd: text, lhs: fd.lhs, rhs: fd.rhs, closure: c.result, implied: !missing.length, missing, steps: c.steps, note };
}

export function solveFdEquiv(input: FdEquivInput): FdEquivResult {
  const { attrs, f, g } = input;
  const gRows = g.map((fd) => test(fd, 'G', f, attrs));
  const fRows = f.map((fd) => test(fd, 'F', g, attrs));
  const fCoversG = gRows.every((x) => x.implied);
  const gCoversF = fRows.every((x) => x.implied);
  const list = (rows: FdEquivRow[]) => rows.filter((x) => !x.implied).map((x) => x.fd).join(', ');
  let answer: string;
  if (fCoversG && gCoversF) answer = 'F and G are equivalent: each set implies every dependency of the other, so F⁺ = G⁺.';
  else if (fCoversG) answer = `F covers G, but G does not cover F (G cannot derive ${list(fRows)}), so they are not equivalent.`;
  else if (gCoversF) answer = `G covers F, but F does not cover G (F cannot derive ${list(gRows)}), so they are not equivalent.`;
  else answer = `Neither set covers the other: F cannot derive ${list(gRows)} and G cannot derive ${list(fRows)}.`;
  return { input, rows: [...gRows, ...fRows], fCoversG, gCoversF, equivalent: fCoversG && gCoversF, answer };
}
