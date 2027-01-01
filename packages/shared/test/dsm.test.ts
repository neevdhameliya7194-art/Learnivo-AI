import { describe, expect, it } from 'vitest';
import { dsmFeedback, parseDsm, solveDsm } from '../src/dsm';

const run = (t: string) => {
  const p = parseDsm(t);
  if (!p.values) throw new Error(p.error);
  return solveDsm(p.values);
};
const perms = (v: number[]): number[][] => (v.length < 2 ? [v] : v.flatMap((x, i) => perms([...v.slice(0, i), ...v.slice(i + 1)]).map((p) => [x, ...p])));

describe('Design structure matrix', () => {
  it('sorts a list without cycles and finds what can run side by side', () => {
    const r = run('A: C\nB: A C\nC:\nD: C');
    expect(r.answer).toBe('New order: C, A, D, B. Feedback marks: 2 before, 0 now. No tasks need each other in a circle.');
    expect(r.blocks.map((b) => b.step)).toEqual([1, 2, 2, 3]);
  });

  it('keeps a cycle together with as little feedback as possible', () => {
    // B → D → C → B is a circle; A comes first, E last.
    const r = run('E: C\nB: A C\nC: D\nD: B\nA:');
    expect(r.blocks.map((b) => b.tasks.map((t) => r.input.names[t]).join(''))).toEqual(['A', 'BDC', 'E']);
    expect(r.after).toBe(1);
    expect(r.guesses.map((g) => `${r.input.names[g.task]}←${r.input.names[g.from]}`)).toEqual(['B←C']);
  });

  it('random matrices: the least feedback of all orders, blocks are the cycles', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 150; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const density = 0.1 + rnd() * 0.5;
      const needs = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_x, j) => j).filter((j) => j !== i && rnd() < density));
      const r = solveDsm({ names: [...'ABCDEFG'].slice(0, n), needs });
      expect([...r.order].sort()).toEqual(needs.map((_, i) => i));
      expect(r.after).toBe(Math.min(...perms(r.order).map((p) => dsmFeedback(needs, p).length)));
      const at = (x: number) => r.blocks.findIndex((b) => b.tasks.includes(x));
      const reaches = (a: number, b: number, seen = new Set<number>()): boolean => needs[a]!.some((k) => k === b || (!seen.has(k) && (seen.add(k), reaches(k, b, seen))));
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          if (i !== j) expect(at(i) === at(j)).toBe(reaches(i, j) && reaches(j, i));
          if (needs[i]!.includes(j) && at(i) !== at(j)) expect(r.blocks[at(j)]!.step).toBeLessThan(r.blocks[at(i)]!.step);
        }
    }
  });

  it('ten tasks that all need each other', () => {
    const names = [...'ABCDEFGHIJ'];
    const r = run(names.map((a) => `${a}: ${names.filter((b) => b !== a).join(' ')}`).join('\n'));
    expect([r.blocks.length, r.before, r.after]).toEqual([1, 45, 45]);
  });

  it('clear mistakes', () => {
    const e = (t: string) => parseDsm(t).error;
    expect(e('A')).toBe('Type 2 to 10 tasks, one per line, such as Code: Design Tests.');
    expect(e('A: B\n?: A')).toBe('"?: A" is not a task. Type a name (up to 10 letters or digits), a colon and what it needs.');
    expect(e('A: \na: A')).toBe('The task a is there twice.');
    expect(e('A: Z\nB:')).toBe('A needs "Z", but there is no such task.');
    expect(e('A: A\nB:')).toBe('A cannot need itself.');
  });
});
