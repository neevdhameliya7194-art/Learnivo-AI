import { describe, expect, it } from 'vitest';
import { parseInfoFlow, solveInfoFlow } from '../src/infoflow';

const run = (calls: string, loc = '') => {
  const p = parseInfoFlow(calls, loc);
  if (!p.values) throw new Error(p.error);
  return solveInfoFlow(p.values);
};

describe('Fan-in, fan-out and Henry–Kafura', () => {
  it('a structure chart with a shared utility module', () => {
    const r = run('main > read process print; process > validate compute; compute > log; print > log', 'main 40, read 25, process 60, print 30, validate 20, compute 80, log 10');
    const row = (m: string) => r.rows.find((x) => x.module === m)!;
    expect(r.modules).toEqual(['main', 'read', 'process', 'print', 'validate', 'compute', 'log']);
    expect([row('process').fanIn, row('process').fanOut, row('process').hk]).toEqual([1, 2, 240]);
    expect([row('log').fanIn, row('log').fanOut, row('log').flow]).toEqual([2, 0, 0]);
    expect(row('compute').hk).toBe(80);
    expect(row('main').flow).toBe(0);
    expect(r.worst).toBe('process');
    expect(r.answer).toBe('Most complex module: process, with fan-in 1 and fan-out 2: Henry–Kafura 60 × (1 × 2)² = 240.');
    expect([r.depth, r.width]).toEqual([4, 3]);
    expect(row('log').level).toBe(3);
    expect(r.totalHk).toBe(240 + 80 + 30);
  });

  it('without lines of code it ranks by (fan-in × fan-out)²', () => {
    const r = run('a > b c; d > b; b > e f g');
    expect(r.rows.find((x) => x.module === 'b')!.flow).toBe(36);
    expect(r.answer).toBe('Most complex module: b, with fan-in 2 and fan-out 3: information flow (2 × 3)² = 36.');
    expect(r.totalHk).toBeNull();
    expect([r.depth, r.width]).toEqual([3, 3]);
  });

  it('mutual recursion is a cycle: depth and width are not defined', () => {
    const r = run('main > parse; parse > expr; expr > term; term > expr');
    expect(r.cycle).toBe(true);
    expect(r.depth).toBeNull();
    expect(r.rows.find((x) => x.module === 'expr')!.level).toBeNull();
    expect(r.rows.find((x) => x.module === 'main')!.level).toBe(0);
    expect(r.rows.find((x) => x.module === 'expr')!.flow).toBe(4);
  });

  it('nothing in the middle gives all zeros; duplicates count once', () => {
    const r = run('a > b, b, c\na > c');
    expect(r.input.calls).toEqual([['a', 'b'], ['a', 'c']]);
    expect(r.answer).toBe('No module both receives and makes calls, so every information flow is 0.');
  });

  it('matches a count over an adjacency matrix on random graphs', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 100; t++) {
      const n = 3 + Math.floor(rnd() * 8);
      const names = Array.from({ length: n }, (_, i) => `m${i}`);
      const adj = names.map((_, i) => names.map((__, j) => i < j && rnd() < 0.35));
      const groups = names.map((a, i) => `${a} > ${names.filter((_, j) => adj[i]![j]).join(' ')}`).filter((g) => !g.endsWith('> '));
      if (!groups.length) continue;
      const r = run(groups.join('; '));
      for (const row of r.rows) {
        const i = names.indexOf(row.module);
        const fin = names.filter((_, k) => adj[k]![i]).length;
        const fout = names.filter((_, k) => adj[i]![k]).length;
        expect([row.fanIn, row.fanOut, row.flow]).toEqual([fin, fout, (fin * fout) ** 2]);
      }
      expect(r.cycle).toBe(false); // calls only go from lower to higher index
      expect(r.rows.reduce((s, x) => s + x.fanIn, 0)).toBe(r.rows.reduce((s, x) => s + x.fanOut, 0));
    }
  });

  it('clear mistakes', () => {
    expect(parseInfoFlow('  ', '').error).toBe('Type the calls, such as main > read sort print; sort > swap.');
    expect(parseInfoFlow('main read', '').error).toBe('"main read" needs one ">": the caller, then the modules it calls.');
    expect(parseInfoFlow('1x > a', '').error).toBe('"1x" is not a module name. Use letters, digits and _ (up to 16), starting with a letter.');
    expect(parseInfoFlow('main > a-b', '').error).toBe('"a-b" is not a module name. Use letters, digits and _ (up to 16), starting with a letter.');
    expect(parseInfoFlow('main >', '').error).toBe('main calls nothing. List the modules after ">".');
    expect(parseInfoFlow('main > main', '').error).toBe('main calls itself. Direct recursion is not counted in fan-in or fan-out; leave it out.');
    expect(parseInfoFlow('a > b c d e f g h i j k l m', '').error).toBe('Use at most 12 modules.');
    expect(parseInfoFlow('a > b', 'a 10, b').error).toBe('"b" should be a module and its lines of code, such as main 40.');
    expect(parseInfoFlow('a > b', 'a 10, c 5').error).toBe('c has lines of code but does not appear in the calls.');
    expect(parseInfoFlow('a > b', 'a 10, b 2.5').error).toBe('Lines of code for b must be a whole number from 1 to 100000.');
    expect(parseInfoFlow('a > b', 'a 10').error).toBe('Give the lines of code for b too, or leave the box empty.');
    expect(parseInfoFlow('a > b', 'a=10, b: 4').values?.loc).toEqual({ a: 10, b: 4 });
  });
});
