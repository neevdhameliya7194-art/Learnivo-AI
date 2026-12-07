/**
 * Database normalisation lab: attribute closure, candidate keys, minimal cover, the highest
 * normal form with the reason, and 3NF / BCNF decompositions. Deterministic and offline.
 *
 * Sizes are small (up to 10 attributes), so candidate keys are found by trying every subset,
 * which keeps the code obviously correct.
 */

export const DB_LIMITS = { maxAttrs: 10, maxFds: 20 } as const;

export interface Fd {
  lhs: string[];
  rhs: string[];
}

export interface Schema {
  attrs: string[];
  fds: Fd[];
}

const uniq = (xs: string[]) => [...new Set(xs)];
const isSubset = (a: readonly string[], b: ReadonlySet<string> | readonly string[]) => {
  const set = b instanceof Set ? b : new Set(b);
  return a.every((x) => set.has(x));
};

/** Shows an attribute set: "AB" for single letters, "id, name" otherwise. */
export function showSet(xs: readonly string[], attrs?: readonly string[]): string {
  const order = attrs ? [...xs].sort((a, b) => attrs.indexOf(a) - attrs.indexOf(b)) : [...xs];
  if (!order.length) return '∅';
  return order.every((x) => x.length === 1) ? order.join('') : order.join(', ');
}
export const showFd = (f: Fd, attrs?: readonly string[]) => `${showSet(f.lhs, attrs)} → ${showSet(f.rhs, attrs)}`;

function splitAttrs(text: string, single: boolean): string[] {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  // With single-letter attributes, "AB" means A and B.
  return uniq(single ? parts.flatMap((p) => [...p]) : parts);
}

/**
 * Attributes as "A B C D" or "R(A, B, C)" or "id, name, dept"; dependencies one per line as
 * "AB -> C" or "id, name -> dept". With single-letter attributes, letters may be written together.
 */
export function parseSchema(attrText: string, fdText: string): { schema?: Schema; error?: string } {
  const inner = attrText.replace(/^[^(]*\(/, '').replace(/\)\s*$/, '');
  const raw = inner.split(/[\s,]+/).filter(Boolean);
  if (!raw.length) return { error: 'List the attributes of the relation, for example A B C D.' };
  if (raw.some((a) => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(a))) return { error: 'Attribute names may use letters, digits and _ only.' };
  // "ABCD" typed without spaces means four single-letter attributes.
  const attrs = uniq(raw.length === 1 && raw[0]!.length > 1 && /^[A-Z]+$/.test(raw[0]!) ? [...raw[0]!] : raw);
  if (attrs.length > DB_LIMITS.maxAttrs) return { error: `Use at most ${DB_LIMITS.maxAttrs} attributes.` };
  const single = attrs.every((a) => a.length === 1);
  const known = new Set(attrs);
  const lines = fdText.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > DB_LIMITS.maxFds) return { error: `Use at most ${DB_LIMITS.maxFds} dependencies.` };
  const fds: Fd[] = [];
  for (const [i, line] of lines.entries()) {
    const sides = line.split(/->|→|=>/);
    if (sides.length !== 2) return { error: `Line ${i + 1}: write a dependency as "AB -> C".` };
    const lhs = splitAttrs(sides[0]!, single);
    const rhs = splitAttrs(sides[1]!, single);
    if (!lhs.length || !rhs.length) return { error: `Line ${i + 1}: both sides of -> need at least one attribute.` };
    const bad = [...lhs, ...rhs].find((a) => !known.has(a));
    if (bad) return { error: `Line ${i + 1}: "${bad}" is not one of the attributes (${showSet(attrs)}).` };
    fds.push({ lhs, rhs });
  }
  return { schema: { attrs, fds } };
}

/** Attribute closure X⁺ with one line per dependency used. */
export function closure(start: readonly string[], fds: readonly Fd[], attrs?: readonly string[]): { result: string[]; steps: string[] } {
  const have = new Set(start);
  const steps: string[] = [`Start with ${showSet([...have], attrs)}.`];
  for (let changed = true; changed; ) {
    changed = false;
    for (const f of fds) {
      if (!isSubset(f.lhs, have)) continue;
      const added = f.rhs.filter((a) => !have.has(a));
      if (!added.length) continue;
      added.forEach((a) => have.add(a));
      steps.push(`${showFd(f, attrs)}: ${showSet(f.lhs, attrs)} is in the set, so add ${showSet(added, attrs)} → ${showSet([...have], attrs)}.`);
      changed = true;
    }
  }
  const result = attrs ? attrs.filter((a) => have.has(a)) : [...have];
  return { result, steps };
}

const closureSet = (xs: readonly string[], fds: readonly Fd[]) => new Set(closure(xs, fds).result);

function subsetsBySize(attrs: readonly string[]): string[][] {
  const n = attrs.length;
  const out: string[][] = [];
  for (let mask = 1; mask < 1 << n; mask++) out.push(attrs.filter((_, i) => mask & (1 << i)));
  return out.sort((a, b) => a.length - b.length);
}

/** Every minimal set of attributes whose closure is the whole relation. */
export function candidateKeys(s: Schema): string[][] {
  const keys: string[][] = [];
  for (const sub of subsetsBySize(s.attrs)) {
    if (keys.some((k) => isSubset(k, sub))) continue; // a superset of a key is not minimal
    if (closureSet(sub, s.fds).size === s.attrs.length) keys.push(sub);
  }
  return keys;
}

/** A minimal (canonical) cover, with the reason for each change. */
export function minimalCover(s: Schema): { fds: Fd[]; steps: string[] } {
  const steps: string[] = [];
  // 1. One attribute on each right side.
  let fds: Fd[] = [];
  for (const f of s.fds) for (const a of f.rhs) if (!fds.some((g) => g.rhs[0] === a && g.lhs.length === f.lhs.length && isSubset(g.lhs, f.lhs))) fds.push({ lhs: [...f.lhs], rhs: [a] });
  fds = fds.filter((f) => !f.lhs.includes(f.rhs[0]!)); // trivial ones say nothing
  steps.push(`Split right sides: ${fds.map((f) => showFd(f, s.attrs)).join(', ') || '(none)'}.`);
  // 2. Remove attributes on the left that are not needed.
  for (const f of fds) {
    for (const a of [...f.lhs]) {
      if (f.lhs.length === 1) break;
      const rest = f.lhs.filter((x) => x !== a);
      if (closureSet(rest, fds).has(f.rhs[0]!)) {
        steps.push(`In ${showFd(f, s.attrs)}, ${a} is not needed: (${showSet(rest, s.attrs)})⁺ already contains ${f.rhs[0]}.`);
        f.lhs = rest;
      }
    }
  }
  // 3. Remove dependencies that follow from the others.
  for (let i = 0; i < fds.length; ) {
    const f = fds[i]!;
    const others = fds.filter((_, j) => j !== i);
    const dup = others.some((g) => g.rhs[0] === f.rhs[0] && g.lhs.length === f.lhs.length && isSubset(g.lhs, f.lhs));
    if (dup || closureSet(f.lhs, others).has(f.rhs[0]!)) {
      steps.push(`${showFd(f, s.attrs)} follows from the rest, so it is removed.`);
      fds = others;
    } else i++;
  }
  // 4. Join dependencies with the same left side.
  const merged: Fd[] = [];
  for (const f of fds) {
    const same = merged.find((g) => g.lhs.length === f.lhs.length && isSubset(g.lhs, f.lhs));
    if (same) same.rhs.push(f.rhs[0]!);
    else merged.push({ lhs: [...f.lhs], rhs: [...f.rhs] });
  }
  steps.push(`Minimal cover: ${merged.map((f) => showFd(f, s.attrs)).join(', ') || '(no dependencies)'}.`);
  return { fds: merged, steps };
}

export type NormalForm = '1NF' | '2NF' | '3NF' | 'BCNF';

export interface NormalFormResult {
  keys: string[][];
  prime: string[];
  nonPrime: string[];
  highest: NormalForm;
  /** One entry per form checked, in order, each with its reason. */
  checks: { form: Exclude<NormalForm, '1NF'>; ok: boolean; reason: string }[];
}

/** The highest normal form the relation is in (assuming atomic values, so at least 1NF). */
export function normalForm(s: Schema): NormalFormResult {
  const keys = candidateKeys(s);
  const prime = s.attrs.filter((a) => keys.some((k) => k.includes(a)));
  const nonPrime = s.attrs.filter((a) => !prime.includes(a));
  const show = (xs: readonly string[]) => showSet(xs, s.attrs);
  const single = minimalCover(s).fds.flatMap((f) => f.rhs.map((a) => ({ lhs: f.lhs, rhs: [a] })));
  const isSuperkey = (xs: readonly string[]) => closureSet(xs, s.fds).size === s.attrs.length;
  const checks: NormalFormResult['checks'] = [];

  // 2NF: no non-prime attribute depends on a proper part of a candidate key.
  let partial: string | null = null;
  outer: for (const k of keys) {
    for (const part of subsetsBySize(k)) {
      if (part.length === k.length) continue;
      const got = [...closureSet(part, s.fds)].filter((a) => nonPrime.includes(a));
      if (got.length) {
        partial = `${show(part)} → ${show(got)} is a partial dependency: ${show(part)} is only part of the key ${show(k)}, and ${show(got)} ${got.length === 1 ? 'is' : 'are'} non-prime.`;
        break outer;
      }
    }
  }
  checks.push({ form: '2NF', ok: !partial, reason: partial ?? (nonPrime.length ? 'No non-prime attribute depends on only part of a candidate key.' : 'Every attribute is prime, so there can be no partial dependency.') });

  // 3NF: for every X → A, X is a superkey or A is prime.
  const bad3 = single.find((f) => !isSuperkey(f.lhs) && !prime.includes(f.rhs[0]!));
  checks.push({
    form: '3NF',
    ok: !partial && !bad3,
    reason: partial ? 'Not in 2NF, so not in 3NF.' : bad3 ? `${showFd(bad3, s.attrs)}: ${show(bad3.lhs)} is not a superkey and ${bad3.rhs[0]} is non-prime (a transitive dependency).` : 'In every dependency the left side is a superkey or the right side is a prime attribute.',
  });

  // BCNF: for every X → A, X is a superkey.
  const badB = single.find((f) => !isSuperkey(f.lhs));
  const ok3 = !partial && !bad3;
  checks.push({
    form: 'BCNF',
    ok: ok3 && !badB,
    reason: !ok3 ? 'Not in 3NF, so not in BCNF.' : badB ? `${showFd(badB, s.attrs)}: ${show(badB.lhs)} is not a superkey (its closure is ${show([...closureSet(badB.lhs, s.fds)])}).` : 'The left side of every dependency is a superkey.',
  });

  const highest: NormalForm = checks[2]!.ok ? 'BCNF' : checks[1]!.ok ? '3NF' : checks[0]!.ok ? '2NF' : '1NF';
  return { keys, prime, nonPrime, highest, checks };
}

export interface Decomposition {
  relations: { attrs: string[]; key: string[]; why: string }[];
  /** Dependencies of the minimal cover that no single relation holds (always empty for 3NF synthesis). */
  lost: Fd[];
  steps: string[];
}

const sortBy = (xs: readonly string[], attrs: readonly string[]) => [...xs].sort((a, b) => attrs.indexOf(a) - attrs.indexOf(b));

/** 3NF synthesis: lossless and keeps every dependency. */
export function decompose3nf(s: Schema): Decomposition {
  const cover = minimalCover(s).fds;
  const keys = candidateKeys(s);
  const steps: string[] = [`Minimal cover: ${cover.map((f) => showFd(f, s.attrs)).join(', ') || '(no dependencies)'}.`];
  let relations = cover.map((f) => ({ attrs: sortBy(uniq([...f.lhs, ...f.rhs]), s.attrs), key: sortBy(f.lhs, s.attrs), why: `from ${showFd(f, s.attrs)}` }));
  steps.push(relations.length ? `One relation for each left side: ${relations.map((r) => `(${showSet(r.attrs, s.attrs)})`).join(', ')}.` : 'There are no dependencies, so the relation stays as it is.');
  // Drop a relation contained in another.
  relations = relations.filter((r, i) => !relations.some((o, j) => j !== i && isSubset(r.attrs, o.attrs) && (o.attrs.length > r.attrs.length || j < i)));
  if (!relations.some((r) => keys.some((k) => isSubset(k, r.attrs)))) {
    const k = keys[0] ?? s.attrs;
    relations.push({ attrs: sortBy(k, s.attrs), key: sortBy(k, s.attrs), why: 'holds a candidate key, so the join is lossless' });
    steps.push(`No relation contains a candidate key, so add (${showSet(k, s.attrs)}).`);
  } else steps.push('One of the relations already contains a candidate key, so the join is lossless.');
  // Attributes in no dependency belong with the key.
  const covered = new Set(relations.flatMap((r) => r.attrs));
  const loose = s.attrs.filter((a) => !covered.has(a));
  if (loose.length) {
    const target = relations.find((r) => keys.some((k) => isSubset(k, r.attrs)))!;
    target.attrs = sortBy(uniq([...target.attrs, ...loose]), s.attrs);
  }
  return { relations, lost: [], steps };
}

/** BCNF decomposition: lossless, but a dependency can be lost (reported in `lost`). */
export function decomposeBcnf(s: Schema): Decomposition {
  const steps: string[] = [];
  const done: string[][] = [];
  const todo: string[][] = [[...s.attrs]];
  let guard = 0;
  while (todo.length && guard++ < 200) {
    const r = todo.pop()!;
    // A violation inside r: X ⊂ r whose closure, cut down to r, adds something but not everything.
    let found: { x: string[]; plus: string[] } | null = null;
    for (const x of subsetsBySize(r)) {
      if (x.length === r.length) continue;
      const plus = r.filter((a) => closureSet(x, s.fds).has(a));
      if (plus.length > x.length && plus.length < r.length) {
        found = { x, plus };
        break;
      }
    }
    if (!found) {
      done.push(r);
      continue;
    }
    const r1 = sortBy(found.plus, s.attrs);
    const r2 = sortBy(uniq([...found.x, ...r.filter((a) => !found.plus.includes(a))]), s.attrs);
    steps.push(`(${showSet(r, s.attrs)}): ${showSet(found.x, s.attrs)} → ${showSet(found.plus.filter((a) => !found.x.includes(a)), s.attrs)} holds but ${showSet(found.x, s.attrs)} is not a key of it. Split into (${showSet(r1, s.attrs)}) and (${showSet(r2, s.attrs)}).`);
    todo.push(r2, r1);
  }
  const kept = done.filter((r, i) => !done.some((o, j) => j !== i && isSubset(r, o) && (o.length > r.length || j < i)));
  const relations = kept.map((attrs) => {
    const key = subsetsBySize(attrs).find((x) => attrs.every((a) => closureSet(x, s.fds).has(a))) ?? attrs;
    return { attrs: sortBy(attrs, s.attrs), key: sortBy(key, s.attrs), why: 'every dependency inside it has a key on the left' };
  });
  if (!steps.length) steps.push('The relation is already in BCNF, so nothing is split.');
  // A dependency is kept when it follows from the dependencies that hold inside single relations.
  const cover = minimalCover(s).fds;
  const projected: Fd[] = relations.flatMap((rel) => subsetsBySize(rel.attrs).map((x) => ({ lhs: x, rhs: rel.attrs.filter((a) => !x.includes(a) && closureSet(x, s.fds).has(a)) })).filter((f) => f.rhs.length));
  const lost = cover.filter((f) => !isSubset(f.rhs, closureSet(f.lhs, projected)));
  if (lost.length) steps.push(`Not kept by any single relation: ${lost.map((f) => showFd(f, s.attrs)).join(', ')}. Checking ${lost.length === 1 ? 'it' : 'them'} now needs a join; this is the price of BCNF here, and 3NF keeps every dependency.`);
  return { relations, lost, steps };
}
