import { describe, expect, it } from 'vitest';
import { parseVtable, solveVtable, VTABLE_EXAMPLES } from '../src/vtable';

const run = (...a: Parameters<typeof parseVtable>) => {
  const p = parseVtable(...a);
  if (!p.values) throw new Error(p.error);
  return solveVtable(p.values);
};
const ex = (i: number) => {
  const e = VTABLE_EXAMPLES[i]!;
  return run(e.classes, e.pointer, e.object, e.method);
};

describe('Virtual tables', () => {
  it('keeps slots in place through two levels of inheritance', () => {
    const r = ex(0);
    expect(r.tables.map((t) => t.slots.map((s) => `${s.impl}::${s.method}`))).toEqual([
      ['Shape::area', 'Shape::name'],
      ['Circle::area', 'Shape::name', 'Circle::radius'],
      ['Circle::area', 'Disc::name', 'Circle::radius'],
    ]);
    expect(r.tables[2]!.slots.map((s) => s.how)).toEqual(['inherited', 'overrides', 'inherited']);
    expect(r.answer).toBe('p->area() runs Circle::area, found at run time in slot 0 of Disc’s table.');
  });

  it('a plain method follows the pointer, and a method the pointer does not know is an error', () => {
    expect(ex(1)).toMatchObject({ kind: 'plain', impl: 'Shape', slot: null });
    expect(ex(2)).toMatchObject({ kind: 'missing', impl: null });
    expect(ex(2).answer).toBe('p->fetch() does not compile: Animal has no method fetch.');
  });

  it('a new virtual method hides a plain one below, but not for a base pointer', () => {
    const text = 'A: f\nB < A: virtual f\nC < B: f';
    expect(run(text, 'A', 'C', 'f')).toMatchObject({ kind: 'plain', impl: 'A' });
    expect(run(text, 'B', 'C', 'f')).toMatchObject({ kind: 'virtual', impl: 'C', slot: 0 });
  });

  it('agrees with walking the family tree by hand on 400 random hierarchies', () => {
    let seed = 11;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >>> 8) % n;
    for (let t = 0; t < 400; t++) {
      const n = 2 + rnd(5);
      const cls = Array.from({ length: n }, (_, i) => ({ name: `K${i}`, parent: i ? rnd(i) : -1, m: ['f', 'g', 'h'].flatMap((x) => (rnd(2) ? [{ x, v: rnd(2) === 1 }] : [])) }));
      const text = cls.map((c) => `${c.name}${c.parent >= 0 ? ` < K${c.parent}` : ''}: ${c.m.map((m) => (m.v ? 'virtual ' : '') + m.x).join(', ')}`).join('\n');
      const obj = rnd(n);
      const chain = [obj];
      while (cls[chain.at(-1)!]!.parent >= 0) chain.push(cls[chain.at(-1)!]!.parent);
      const at = rnd(chain.length);
      const x = 'fgh'[rnd(3)]!;
      const has = (i: number) => cls[i]!.m.find((m) => m.x === x);
      const known = chain.slice(at).filter(has);
      const r = run(text, `K${chain[at]}`, `K${obj}`, x);
      if (!known.length) expect(r.kind).toBe('missing');
      else if (known.some((i) => has(i)!.v)) expect(r).toMatchObject({ kind: 'virtual', impl: `K${chain.find(has)}` });
      else expect(r).toMatchObject({ kind: 'plain', impl: `K${known[0]}` });
    }
  });

  it('clear mistakes', () => {
    const bad = (a: string, b = 'A', c = 'A', d = 'f') => parseVtable(a, b, c, d).error;
    expect(bad('')).toBe('Type one class on each line, such as Circle < Shape: area.');
    expect(bad('A:\nB:\nC:\nD:\nE:\nF:\nG:')).toBe('Use at most 6 classes.');
    expect(bad('A f')).toBe('"A f" is not a class. Write Name: methods, or Name < Parent: methods.');
    expect(bad('9A: f')).toBe('"9A" is not a class name. Use up to 12 letters and digits, starting with a letter.');
    expect(bad('A: f\nA: g')).toBe('Class A is there twice.');
    expect(bad('B < A: f')).toBe('B comes from A, which must be on a line above it.');
    expect(bad('A: f g')).toBe('"f g" in A is not a method. Write a name, or virtual and a name.');
    expect(bad('A: f, virtual f')).toBe('A has f twice. Overloads are not part of this lab.');
    expect(bad('A: a, b, c, d, e, f, g')).toBe('Use at most 6 methods in a class.');
    expect(bad('A: f', 'Z')).toBe('There is no class called "Z".');
    expect(bad('A: f', 'A', 'A', '')).toBe('Type the name of the method that is called.');
    expect(bad('A: f\nB < A: f', 'B', 'A')).toBe('A B pointer cannot point to a A: A does not come from B.');
  });
});
