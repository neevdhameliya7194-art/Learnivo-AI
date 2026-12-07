import { describe, expect, it } from 'vitest';
import { candidateKeys, closure, decompose3nf, decomposeBcnf, minimalCover, normalForm, parseSchema, showFd, type Schema } from '../src/dblab';

const S = (attrs: string, fds: string): Schema => parseSchema(attrs, fds).schema!;
const keys = (s: Schema) => candidateKeys(s).map((k) => k.join('')).sort();
const rels = (d: { relations: { attrs: string[] }[] }) => d.relations.map((r) => r.attrs.join('')).sort();

describe('parseSchema', () => {
  it('reads letters written together, R(...) and named attributes', () => {
    expect(S('R(A, B, C, D)', 'AB -> C\nC → D')).toEqual({ attrs: ['A', 'B', 'C', 'D'], fds: [{ lhs: ['A', 'B'], rhs: ['C'] }, { lhs: ['C'], rhs: ['D'] }] });
    expect(S('ABCD', 'A->BC; B=>D').fds).toEqual([{ lhs: ['A'], rhs: ['B', 'C'] }, { lhs: ['B'], rhs: ['D'] }]);
    expect(S('roll, name, dept, hod', 'roll -> name, dept\ndept -> hod').fds[0]).toEqual({ lhs: ['roll'], rhs: ['name', 'dept'] });
  });
  it('explains mistakes', () => {
    expect(parseSchema('', 'A -> B').error).toMatch(/List the attributes/);
    expect(parseSchema('A B', 'A -> C').error).toBe('Line 1: "C" is not one of the attributes (AB).');
    expect(parseSchema('A B', 'A B').error).toMatch(/write a dependency as/);
    expect(parseSchema('A B', 'A ->').error).toMatch(/both sides/);
    expect(parseSchema('A B C D E F G H I J K', '').error).toMatch(/at most 10/);
  });
});

describe('closure and candidate keys (textbook examples)', () => {
  const korth = S('A B C D E', 'A -> BC\nCD -> E\nB -> D\nE -> A');
  it('A⁺ = ABCDE with the steps in order', () => {
    const c = closure(['A'], korth.fds, korth.attrs);
    expect(c.result.join('')).toBe('ABCDE');
    expect(c.steps[0]).toBe('Start with A.');
    expect(c.steps[1]).toBe('A → BC: A is in the set, so add BC → ABC.');
    expect(closure(['B'], korth.fds, korth.attrs).result.join('')).toBe('BD');
  });
  it('finds every candidate key: A, E, BC, CD', () => {
    expect(keys(korth)).toEqual(['A', 'BC', 'CD', 'E']);
    expect(keys(S('A B C', 'AB -> C\nC -> B'))).toEqual(['AB', 'AC']);
    expect(keys(S('A B C D', 'AB -> C\nB -> D'))).toEqual(['AB']);
    expect(keys(S('A B C', ''))).toEqual(['ABC']);
    expect(keys(S('A B C D E F', 'AB -> C\nC -> D\nD -> E\nE -> F'))).toEqual(['AB']);
  });
});

describe('minimal cover', () => {
  it('reduces A→BC, B→C, A→B, AB→C to A→B, B→C', () => {
    const m = minimalCover(S('A B C', 'A -> BC\nB -> C\nA -> B\nAB -> C'));
    expect(m.fds.map((f) => showFd(f))).toEqual(['A → B', 'B → C']);
    expect(m.steps.at(-1)).toBe('Minimal cover: A → B, B → C.');
  });
  it('drops an attribute that is not needed on the left and joins equal left sides', () => {
    const m = minimalCover(S('A B C D', 'AB -> C\nA -> B\nA -> D'));
    expect(m.fds.map((f) => showFd(f))).toEqual(['A → CBD']);
    expect(m.steps.some((s) => /B is not needed/.test(s))).toBe(true);
  });
  it('is equivalent to the original set', () => {
    const s = S('A B C D E', 'A -> BC\nCD -> E\nB -> D\nE -> A\nAC -> D');
    const m = minimalCover(s).fds;
    for (const x of [['A'], ['B'], ['C', 'D'], ['E'], ['B', 'C']]) expect(closure(x, m, s.attrs).result).toEqual(closure(x, s.fds, s.attrs).result);
  });
});

describe('highest normal form', () => {
  it('1NF: a partial dependency', () => {
    const r = normalForm(S('A B C D', 'AB -> C\nB -> D'));
    expect(r.highest).toBe('1NF');
    expect(r.checks[0]).toMatchObject({ form: '2NF', ok: false });
    expect(r.checks[0]!.reason).toBe('B → D is a partial dependency: B is only part of the key AB, and D is non-prime.');
    expect(r.prime).toEqual(['A', 'B']);
  });
  it('2NF: a transitive dependency', () => {
    const r = normalForm(S('A B C', 'A -> B\nB -> C'));
    expect(r.highest).toBe('2NF');
    expect(r.checks[1]!.reason).toBe('B → C: B is not a superkey and C is non-prime (a transitive dependency).');
  });
  it('3NF but not BCNF', () => {
    const r = normalForm(S('A B C', 'AB -> C\nC -> B'));
    expect(r.highest).toBe('3NF');
    expect(r.checks[2]!.reason).toBe('C → B: C is not a superkey (its closure is BC).');
    expect(normalForm(S('A B C D E', 'A -> BC\nCD -> E\nB -> D\nE -> A')).highest).toBe('3NF');
  });
  it('BCNF, and a relation with no dependencies', () => {
    expect(normalForm(S('A B C', 'A -> BC')).highest).toBe('BCNF');
    expect(normalForm(S('A B', '')).highest).toBe('BCNF');
    expect(normalForm(S('roll name dept hod', 'roll -> name, dept\ndept -> hod')).highest).toBe('2NF');
  });
});

describe('decomposition', () => {
  it('3NF synthesis keeps every dependency and a key', () => {
    const d = decompose3nf(S('A B C D', 'AB -> C\nB -> D'));
    expect(rels(d)).toEqual(['ABC', 'BD']);
    expect(d.lost).toEqual([]);
    const t = decompose3nf(S('A B C', 'A -> B\nB -> C'));
    expect(rels(t)).toEqual(['AB', 'BC']);
    // No relation holds a key: one is added.
    const k = decompose3nf(S('A B C D', 'A -> B\nC -> D'));
    expect(rels(k)).toEqual(['AB', 'AC', 'CD']);
    expect(k.steps.some((s) => /add \(AC\)/.test(s))).toBe(true);
    // Each result is itself in at least 3NF on its own dependencies.
    expect(rels(decompose3nf(S('A B C', 'AB -> C\nC -> B')))).toEqual(['ABC']);
  });
  it('BCNF decomposition splits on a violation and reports a lost dependency', () => {
    const d = decomposeBcnf(S('A B C D', 'AB -> C\nB -> D'));
    expect(rels(d)).toEqual(['ABC', 'BD']);
    expect(d.lost).toEqual([]);
    const l = decomposeBcnf(S('A B C', 'AB -> C\nC -> B'));
    expect(rels(l)).toEqual(['AC', 'BC']);
    expect(l.lost.map((f) => showFd(f))).toEqual(['AB → C']);
    expect(l.steps.at(-1)).toMatch(/Not kept by any single relation: AB → C/);
    expect(decomposeBcnf(S('A B C', 'A -> BC')).steps).toEqual(['The relation is already in BCNF, so nothing is split.']);
  });
  it('every BCNF result relation is in BCNF, and the attributes are all kept', () => {
    for (const s of [S('A B C D E', 'A -> BC\nCD -> E\nB -> D\nE -> A'), S('A B C D E F', 'AB -> C\nC -> D\nD -> E\nE -> F'), S('A B C D', 'A -> B\nB -> C\nC -> D')]) {
      const d = decomposeBcnf(s);
      expect([...new Set(d.relations.flatMap((r) => r.attrs))].sort()).toEqual([...s.attrs].sort());
      for (const r of d.relations) {
        // No subset of r has a closure (within r) that adds something but not everything.
        const n = r.attrs.length;
        for (let mask = 1; mask < (1 << n) - 1; mask++) {
          const x = r.attrs.filter((_, i) => mask & (1 << i));
          const plus = r.attrs.filter((a) => closure(x, s.fds).result.includes(a));
          expect(plus.length === x.length || plus.length === n).toBe(true);
        }
      }
    }
  });
});
