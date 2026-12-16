import { describe, expect, it } from 'vitest';
import { parseForkTree, solveForkTree } from '../src/forktree';

const run = (code: string) => {
  const p = parseForkTree(code);
  if (!p.values) throw new Error(p.error);
  return solveForkTree(p.values);
};

describe('fork() process trees', () => {
  it('gives the textbook counts', () => {
    const three = run('fork();\nfork();\nfork();\nprintf("hi\\n");');
    expect([three.processes.length, three.forks, three.totalPrints]).toEqual([8, 7, 8]);
    expect(three.answer).toBe('The program ends with 8 processes (the original and 7 made by fork()); "hi" is printed 8 times.');
    expect(three.steps[1]).toBe("P1 is made by P0 at the 1st fork() in the code (it gets 0 there; its parent gets P1's pid); it creates P4, P5; it prints hi.");
    const loop = run('for (i = 0; i < 3; i++) {\n  fork();\n  printf("hi\\n");\n}');
    expect([loop.processes.length, loop.totalPrints]).toEqual([8, 14]);
    const andOr = run('fork() && fork() || fork();\nprintf("x\\n");');
    expect(andOr.processes.length).toBe(5);
    expect(andOr.processes.map((p) => p.parent)).toEqual([null, 0, 0, 1, 2]);
    expect(run('fork() || fork() && fork(); printf("y");').processes.length).toBe(4);
    const cp = run('if (fork() == 0) {\n  printf("child\\n");\n  fork();\n} else {\n  printf("parent\\n");\n}\nprintf("end\\n");');
    expect(cp.answer).toBe('The program ends with 3 processes (the original and 2 made by fork()); "parent" is printed once, "end" is printed 3 times, "child" is printed once.');
  });

  it('handles exit, !fork(), main(), includes, wait and loops with <=', () => {
    const ex = run('if (!fork()) exit(0); fork(); printf("z");');
    expect(ex.printCounts).toEqual([{ text: 'z', count: 2 }]);
    expect(ex.steps[1]).toBe("P1 is made by P0 at the 1st fork() in the code (it gets 0 there; its parent gets P1's pid); it prints nothing and exits.");
    const main = run('#include <stdio.h>\nint main() {\n  fork(); wait(NULL); printf("a\\n"); return 0;\n}');
    expect([main.processes.length, main.totalPrints]).toEqual([2, 2]);
    expect(run('for (int i = 1; i <= 4; ++i) fork();').processes.length).toBe(16);
    expect(run('if (fork() > 0) fork(); else if (fork() != 0) printf("q");').processes.length).toBe(4);
    expect(run('fork(); fork(); fork(); fork(); fork(); fork(); fork();').answer).toBe('This program makes more than 64 processes; shrink a loop or remove a fork() to see the whole tree.');
  });

  it('matches 2ⁿ and 2ⁿ⁺¹ − 2 for straight forks and print-in-loop programs', () => {
    for (let n = 1; n <= 6; n++) {
      expect(run(`${'fork();'.repeat(n)} printf("p");`).totalPrints).toBe(2 ** n);
      const r = run(`for (i = 0; i < ${n}; i++) { fork(); printf("p"); }`);
      expect([r.processes.length, r.totalPrints]).toEqual([2 ** n, 2 ** (n + 1) - 2]);
    }
  });

  it('agrees with enumerating the outcomes of random && / || / ! expressions', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    type E = { k: 'f' } | { k: 'not'; a: E } | { k: '&&' | '||'; a: E; b: E };
    const gen = (d: number): E => {
      const x = rnd();
      if (d === 0 || x < 0.35) return { k: 'f' };
      if (x < 0.45) return { k: 'not', a: gen(d - 1) };
      return { k: x < 0.72 ? '&&' : '||', a: gen(d - 1), b: gen(d - 1) };
    };
    const text = (e: E): string => (e.k === 'f' ? 'fork()' : e.k === 'not' ? `!(${text(e.a)})` : `(${text(e.a)} ${e.k} ${text(e.b)})`);
    // Each process entering e leaves as one or more processes, each with a truth value.
    const outcomes = (e: E): number[] => {
      if (e.k === 'f') return [1, 0];
      if (e.k === 'not') return outcomes(e.a).map((v) => (v ? 0 : 1));
      return outcomes(e.a).flatMap((v) => ((e.k === '&&' ? !v : v) ? [v] : outcomes(e.b)));
    };
    for (let t = 0; t < 300; t++) {
      const e = gen(4);
      const o = outcomes(e);
      if (o.length > 64) continue;
      const r = run(`if (${text(e)}) printf("T"); else printf("F");`);
      expect(r.processes.length).toBe(o.length);
      expect(r.printCounts.find((x) => x.text === 'T')?.count ?? 0).toBe(o.filter((v) => v).length);
      expect(r.forks).toBe(r.processes.length - 1);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseForkTree('  ').error).toBe('Type a program, such as fork(); fork(); printf("hi");');
    expect(parseForkTree('fork();'.repeat(100)).error).toBe('Keep the program under 600 characters.');
    expect(parseForkTree('printf("hi);').error).toBe('A string is missing its closing quote (").');
    expect(parseForkTree('fork(); x = 2;').error).toBe('"x" is not understood here: a statement is fork(), printf("…"), for, if or exit(0).');
    expect(parseForkTree('fork() + 1;').error).toBe('"+" is not understood here. Use fork(), printf("…"), for, if, else, exit(0), braces and && || !.');
    expect(parseForkTree('fork()').error).toBe('Expected a semicolon but the code ended.');
    expect(parseForkTree('printf("a");').error).toBe('The program has no fork(), so it stays one process. Add a fork().');
    expect(parseForkTree('for (i = 0; i < 9; i++) fork();').error).toBe('Keep loops to at most 6 rounds.');
    expect(parseForkTree('for (i = 0; i > 3; i++) fork();').error).toBe('Write the loop test as i < n or i <= n.');
    expect(parseForkTree('for (i = 0; j < 3; i++) fork();').error).toBe('The loop starts i but tests j; use one variable.');
    expect(parseForkTree('if (fork() == 1) printf("a");').error).toBe('Compare fork() with 0 only: == 0 means the child, != 0 or > 0 the parent.');
    expect(parseForkTree('{ fork();').error).toBe('Expected a closing brace } but the code ended.');
    expect(parseForkTree('printf(hi); fork();').error).toBe('Expected a string in quotes, such as "hi" but found "hi".');
  });
});
