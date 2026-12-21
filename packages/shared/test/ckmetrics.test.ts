import { describe, expect, it } from 'vitest';
import { parseCk, solveCk } from '../src/ckmetrics';

const run = (text: string) => {
  const p = parseCk(text);
  if (!p.values) throw new Error(p.error);
  return solveCk(p.values);
};

const SHAPES = 'Shape ; 2\nCircle : Shape ; 3 ; Point\nSquare : Shape ; 3 ; Point\nRoundedSquare : Square ; 4\nPoint ; 2\nCanvas ; 6 ; Shape, Point';

describe('Chidamber–Kemerer metrics', () => {
  it('a drawing program by hand: DIT, NOC, WMC and CBO of every class', () => {
    const r = run(SHAPES);
    const row = (n: string) => r.rows.find((x) => x.name === n)!;
    expect(r.rows.map((x) => x.dit)).toEqual([0, 1, 1, 2, 0, 0]);
    expect(r.rows.map((x) => x.noc)).toEqual([2, 0, 1, 0, 0, 0]);
    expect(r.rows.map((x) => x.cbo)).toEqual([1, 1, 1, 0, 3, 2]);
    expect(row('Point').coupled).toEqual(['Circle', 'Square', 'Canvas']);
    expect(row('Shape').descendants).toBe(3);
    expect(r.avgWmc).toBeCloseTo(20 / 6, 12);
    expect(r.answer).toBe('Deepest class: RoundedSquare at DIT 2; most coupled: Point with CBO 3; heaviest: Canvas with WMC 6.');
    expect(r.lines[4]).toBe('RoundedSquare: DIT 2 (RoundedSquare → Square → Shape), NOC 0, WMC 4, CBO 0');
  });

  it('ties are all named, and WMC and uses are optional', () => {
    const r = run('A\nB : A\nC : A');
    expect(r.answer).toBe('Deepest class: B, C at DIT 1; most coupled: every class with CBO 0; heaviest: every class with WMC 0.');
    expect(r.lines[0]).toBe('3 classes, one root (A)');
    const flat = run('P ; 3 ; Q\nQ ; 1');
    expect(flat.answer).toBe('No inheritance; most coupled: every class with CBO 1; heaviest: P with WMC 3.');
    expect(flat.lines[3]).toBe('No inheritance: every class is a root, so every DIT and NOC is 0');
  });

  it('matches an adjacency-matrix and breadth-first check on random designs', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 12);
      const names = Array.from({ length: n }, (_, i) => `C${i}`);
      // Parents always come earlier, so there are no cycles.
      const parent = names.map((_, i) => (i > 0 && rnd() < 0.7 ? Math.floor(rnd() * i) : -1));
      const uses = names.map((_, i) => names.filter((_, j) => j !== i && rnd() < 0.2));
      const text = names.map((nm, i) => `${nm}${parent[i]! >= 0 ? ` : ${names[parent[i]!]}` : ''} ; ${i % 7} ; ${uses[i]!.join(', ')}`).join('\n');
      const r = run(text);
      // Depth by breadth-first search from the roots.
      const depth = names.map(() => -1);
      const queue: number[] = [];
      names.forEach((_, i) => {
        if (parent[i] === -1) {
          depth[i] = 0;
          queue.push(i);
        }
      });
      while (queue.length) {
        const u = queue.shift()!;
        names.forEach((_, v) => {
          if (parent[v] === u) {
            depth[v] = depth[u]! + 1;
            queue.push(v);
          }
        });
      }
      expect(r.rows.map((x) => x.dit)).toEqual(depth);
      // Coupling: symmetric matrix of uses in either direction.
      const cbo = names.map((_, i) => names.filter((_, j) => j !== i && (uses[i]!.includes(names[j]!) || uses[j]!.includes(names[i]!))).length);
      expect(r.rows.map((x) => x.cbo)).toEqual(cbo);
      // Every class except a root is someone's child; descendants summed equal depths summed.
      expect(r.rows.reduce((a, x) => a + x.noc, 0)).toBe(parent.filter((p) => p >= 0).length);
      expect(r.rows.reduce((a, x) => a + x.descendants, 0)).toBe(depth.reduce((a, b) => a + b, 0));
    }
  });

  it('clear mistakes', () => {
    expect(parseCk('  ').error).toBe('Enter one class per line, like Dog : Animal ; 5 ; Bowl.');
    expect(parseCk(Array.from({ length: 13 }, (_, i) => `C${i}`).join('\n')).error).toBe('Use at most 12 classes.');
    expect(parseCk('A ; 1 ; B ; C').error).toBe('“A ; 1 ; B ; C” has too many parts: use Name : Parent ; WMC ; used classes.');
    expect(parseCk('A : B : C').error).toBe('“A : B : C”: a class has at most one parent here (Name : Parent).');
    expect(parseCk('9Lives').error).toBe('“9Lives” is not a class name: start with a letter, then letters, digits or _ (at most 16).');
    expect(parseCk('A : 2x').error).toBe('“2x”, the parent of A, is not a class name.');
    expect(parseCk('A : A').error).toBe('A cannot be its own parent.');
    expect(parseCk('A ; 2.5').error).toBe('The WMC of A must be a whole number from 0 to 200.');
    expect(parseCk('A ; 1 ; B-2').error).toBe('“B-2”, used by A, is not a class name.');
    expect(parseCk('A ; 1 ; A').error).toBe('A lists itself as a class it uses.');
    expect(parseCk('A\nA').error).toBe('A is listed twice.');
    expect(parseCk('A : Z').error).toBe("A's parent Z is not in the list: add a line for it.");
    expect(parseCk('A ; 1 ; Q').error).toBe('A uses Q, which is not in the list: add a line for it.');
    expect(parseCk('A : B\nB : A').error).toBe('The inheritance loops back on itself through A: every chain of parents must end at a root class.');
  });
});
