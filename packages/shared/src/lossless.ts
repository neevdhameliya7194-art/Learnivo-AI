/**
 * Lossless-join and dependency-preservation test for a decomposition of a relation.
 *
 * Lossless join: the chase (tableau) test. One row per relation Rᵢ, one column per attribute;
 * the cell is "a" when the attribute is in Rᵢ and "bᵢ" otherwise. For each dependency X → Y,
 * rows that agree on every X column are made equal on the Y columns (an "a" wins, otherwise the
 * lower b). The join is lossless exactly when some row becomes all a.
 *
 * Dependency preservation: for each X → Y in F, grow Z = X with Z ∪ ((Z ∩ Rᵢ)⁺ ∩ Rᵢ) over every
 * relation until nothing changes; the dependency is preserved when Y ⊆ Z. This computes X⁺ under
 * the union of the projections of F without building F⁺. Deterministic, no AI.
 */
import { closure, parseSchema, showFd, showSet, type Fd, type Schema } from './dblab';

export const LOSSLESS_LIMITS = { minRels: 2, maxRels: 6 } as const;

export interface LosslessInput {
  schema: Schema;
  /** Each relation of the decomposition, attributes in schema order. */
  rels: string[][];
}

/** A tableau cell: -1 is the distinguished symbol a, k ≥ 0 is b with the number of row k. */
export type Tableau = number[][];

export interface ChaseStep {
  n: number;
  fd: string;
  note: string;
  table: Tableau;
}

export interface FdCheck {
  fd: string;
  preserved: boolean;
  /** The relation that holds the whole dependency, if one does. */
  inside?: number;
  reached: string[];
  note: string;
}

export interface LosslessResult {
  input: LosslessInput;
  start: Tableau;
  steps: ChaseStep[];
  final: Tableau;
  lossless: boolean;
  /** Index of the first all-a row, if any. */
  fullRow?: number;
  /** For exactly two relations: the R1 ∩ R2 rule. */
  binary?: string;
  checks: FdCheck[];
  preserving: boolean;
  lost: string[];
  answer: string;
}

/** "a" or "b2" for row 2 (rows count from 1). */
export const tableauCell = (v: number) => (v < 0 ? 'a' : `b${v + 1}`);

function splitRel(text: string, single: boolean): string[] {
  const inner = text.replace(/^[^(]*\(/, '').replace(/\)\s*$/, '');
  const parts = inner.split(/[\s,]+/).filter(Boolean);
  return [...new Set(single ? parts.flatMap((p) => [...p]) : parts)];
}

/**
 * Attributes and dependencies as in the normalisation lab; relations separated by ";" or new
 * lines, each as "AB", "A B" or "R1(A, B)".
 */
export function parseLossless(attrText: string, fdText: string, relText: string): { values?: LosslessInput; error?: string } {
  const p = parseSchema(attrText, fdText);
  if (!p.schema) return { error: p.error };
  const { attrs } = p.schema;
  const single = attrs.every((a) => a.length === 1);
  const lines = relText.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < LOSSLESS_LIMITS.minRels) return { error: 'A decomposition needs at least 2 relations, separated by ";", for example AB; BC.' };
  if (lines.length > LOSSLESS_LIMITS.maxRels) return { error: `Use at most ${LOSSLESS_LIMITS.maxRels} relations.` };
  const known = new Set(attrs);
  const rels: string[][] = [];
  for (const [i, line] of lines.entries()) {
    const got = splitRel(line, single);
    if (!got.length) return { error: `Relation ${i + 1} has no attributes.` };
    const bad = got.find((a) => !known.has(a));
    if (bad) return { error: `Relation ${i + 1}: "${bad}" is not one of the attributes (${showSet(attrs)}).` };
    rels.push(attrs.filter((a) => got.includes(a)));
  }
  const missing = attrs.filter((a) => !rels.some((r) => r.includes(a)));
  if (missing.length) return { error: `The relations must together contain every attribute; ${showSet(missing, attrs)} is missing.` };
  return { values: { schema: p.schema, rels } };
}

const sameRow = (t: Tableau, r: number, s: number, cols: number[]) => cols.every((c) => t[r]![c] === t[s]![c]);

export function solveLossless(input: LosslessInput): LosslessResult {
  const { schema, rels } = input;
  const { attrs, fds } = schema;
  const col = (a: string) => attrs.indexOf(a);
  const start: Tableau = rels.map((r, i) => attrs.map((a) => (r.includes(a) ? -1 : i)));
  const t: Tableau = start.map((row) => row.slice());
  const steps: ChaseStep[] = [];
  const allA = (row: number[]) => row.every((v) => v < 0);
  for (let changed = true; changed && !t.some(allA); ) {
    changed = false;
    for (const f of fds) {
      const lhs = f.lhs.map(col);
      const rhs = f.rhs.map(col);
      for (let r = 0; r < t.length; r++) {
        for (let s = r + 1; s < t.length; s++) {
          if (!sameRow(t, r, s, lhs)) continue;
          const changes: string[] = [];
          for (const c of rhs) {
            const x = t[r]![c]!;
            const y = t[s]![c]!;
            if (x === y) continue;
            const keep = x < 0 || y < 0 ? -1 : Math.min(x, y);
            const drop = keep === x ? y : x;
            // Rename the dropped symbol everywhere in this column.
            for (const row of t) if (row[c] === drop) row[c] = keep;
            changes.push(`${attrs[c]}: ${tableauCell(drop)} becomes ${tableauCell(keep)}`);
          }
          if (!changes.length) continue;
          changed = true;
          steps.push({
            n: steps.length + 1,
            fd: showFd(f, attrs),
            note: `${showFd(f, attrs)}: rows ${r + 1} and ${s + 1} agree on ${showSet(f.lhs, attrs)}, so ${changes.join('; ')}.`,
            table: t.map((row) => row.slice()),
          });
          if (t.some(allA)) break;
        }
        if (t.some(allA)) break;
      }
      if (t.some(allA)) break;
    }
  }
  const fullIdx = t.findIndex(allA);
  const lossless = fullIdx >= 0;

  let binary: string | undefined;
  if (rels.length === 2) {
    const [r1, r2] = rels as [string[], string[]];
    const common = r1.filter((a) => r2.includes(a));
    const cl = closure(common, fds, attrs).result;
    const has = (r: string[]) => r.every((a) => cl.includes(a));
    const ok = common.length > 0 && (has(r1) || has(r2));
    binary = common.length
      ? `R1 ∩ R2 = ${showSet(common, attrs)} and (${showSet(common, attrs)})⁺ = ${showSet(cl, attrs)}, ${ok ? `which contains all of ${has(r1) ? 'R1' : 'R2'}, so the common attributes are a key of it: lossless.` : 'which contains neither R1 nor R2: lossy.'}`
      : 'R1 and R2 share no attribute, so their join is a cross product: lossy.';
  }

  const checks: FdCheck[] = fds.map((f) => {
    const fd = showFd(f, attrs);
    const inside = rels.findIndex((r) => [...f.lhs, ...f.rhs].every((a) => r.includes(a)));
    if (inside >= 0) return { fd, preserved: true, inside, reached: attrs.filter((a) => f.lhs.includes(a) || f.rhs.includes(a)), note: `${fd} lies inside R${inside + 1}, so it is checked there.` };
    const z = new Set(f.lhs);
    for (let grew = true; grew; ) {
      grew = false;
      for (const r of rels) {
        const part = r.filter((a) => z.has(a));
        for (const a of closure(part, fds).result) {
          if (r.includes(a) && !z.has(a)) {
            z.add(a);
            grew = true;
          }
        }
      }
    }
    const reached = attrs.filter((a) => z.has(a));
    const preserved = f.rhs.every((a) => z.has(a));
    const missing = f.rhs.filter((a) => !z.has(a));
    return {
      fd,
      preserved,
      reached,
      note: preserved
        ? `No single relation holds ${fd}, but following the projections from ${showSet(f.lhs, attrs)} reaches ${showSet(reached, attrs)}, which includes ${showSet(f.rhs, attrs)}: preserved.`
        : `From ${showSet(f.lhs, attrs)} the projections only reach ${showSet(reached, attrs)}; ${showSet(missing, attrs)} is not reached: lost.`,
    };
  });
  const lost = checks.filter((c) => !c.preserved).map((c) => c.fd);
  const preserving = !lost.length;
  const answer = `${lossless ? `Lossless: row ${fullIdx + 1} of the tableau becomes all a` : 'Lossy: no row of the tableau becomes all a'}. ${preserving ? 'Dependency preserving.' : `Not dependency preserving: ${lost.join(', ')} ${lost.length === 1 ? 'is' : 'are'} lost.`}`;
  return { input, start, steps, final: t, lossless, fullRow: lossless ? fullIdx : undefined, binary, checks, preserving, lost, answer };
}

/** For tests and practice: the dependencies of a schema as text. */
export const showFds = (fds: readonly Fd[], attrs: readonly string[]) => fds.map((f) => showFd(f, attrs)).join(', ');
