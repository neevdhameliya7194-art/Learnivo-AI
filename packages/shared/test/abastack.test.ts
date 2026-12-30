import { describe, expect, it } from 'vitest';
import { parseAba, solveAba } from '../src/abastack';

const run = (...a: Parameters<typeof parseAba>) => {
  const p = parseAba(...a);
  if (!p.values) throw new Error(p.error);
  return solveAba(p.values);
};

describe('ABA problem in a lock-free stack', () => {
  it('the textbook case leaves the stack pointing at a freed node', () => {
    const r = run('A B C', 'pop pop push A', false);
    expect(r.outcome).toBe('broken');
    expect(r.steps.at(-1)!.chain).toEqual(['B', 'C']);
    expect(r).toMatchObject({ expected: ['C'], dangling: ['B'], lost: [] });
    expect(r.answer).toBe('The CAS succeeds but the stack is broken: the stack points to freed node B.');
  });

  it('a version tag catches it', () => {
    const r = run('A B C', 'pop pop push A', true);
    expect(r.outcome).toBe('retry');
    expect(r.steps.at(-2)!.note).toBe('T1 wakes up. CAS fails: the top is A again, but the tag is 3, not 0. Nothing is changed, and T1 starts again.');
    expect(r.steps.at(-1)!.chain).toEqual(['C']);
  });

  it('can lose nodes that were pushed in between', () => {
    const r = run('A B', 'pop push D push A', false);
    expect(r).toMatchObject({ outcome: 'broken', expected: ['D', 'B'], lost: ['D'], dangling: [] });
    expect(r.answer).toBe('The CAS succeeds but the stack is broken: node D is lost.');
  });

  it('harmless and quiet cases', () => {
    expect(run('A B C', 'pop push A', false).outcome).toBe('harmless');
    expect(run('A B C', '', false).outcome).toBe('clean');
    expect(run('A B C', '', true).outcome).toBe('clean');
    const e = run('A', 'pop', false);
    expect(e.steps.at(-1)!.note).toBe('T1 reads again and finds the stack empty, so there is nothing to pop.');
    expect(e.steps.at(-1)!.chain).toEqual([]);
  });

  it('on random runs only the plain CAS can break the stack', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let broken = 0;
    for (let t = 0; t < 600; t++) {
      const start = ['A', 'B', 'C', 'D'].slice(0, 1 + Math.floor(rnd() * 4));
      let live = [...start];
      const words: string[] = [];
      for (let i = 0; i < Math.floor(rnd() * 8); i++) {
        const free = ['A', 'B', 'C', 'D', 'E'].filter((n) => !live.includes(n));
        if (live.length && (rnd() < 0.55 || !free.length)) {
          words.push('pop');
          live = live.slice(1);
        } else {
          const n = rnd() < 0.5 && free.includes('A') ? 'A' : free[Math.floor(rnd() * free.length)]!;
          words.push('push', n);
          live = [n, ...live];
        }
      }
      const right = live.slice(1);
      const safe = run(start.join(' '), words.join(' '), true);
      expect(safe.steps.at(-1)!.chain).toEqual(right);
      expect(safe.outcome === 'broken' || safe.outcome === 'harmless').toBe(false);
      const plain = run(start.join(' '), words.join(' '), false);
      const fine = JSON.stringify(plain.steps.at(-1)!.chain) === JSON.stringify(right);
      expect(plain.outcome === 'broken').toBe(!fine);
      expect(plain.lost.length + plain.dangling.length > 0).toBe(!fine);
      if (!fine) broken++;
    }
    expect(broken).toBeGreaterThan(20);
  });

  it('clear mistakes', () => {
    expect(parseAba('', '', false).error).toBe('Give at least one node, top first, such as A B C.');
    expect(parseAba('A 1', '', false).error).toBe('"1" is not a node. Use single letters.');
    expect(parseAba('A A', '', false).error).toBe('Every node needs its own letter.');
    expect(parseAba('A', 'pop pop', false).error).toBe('Thread 2 pops from an empty stack. Remove a pop or push first.');
    expect(parseAba('A', 'push', false).error).toBe('After push, name one node, such as push A.');
    expect(parseAba('A B', 'push B', false).error).toBe('B is still in the stack, so it cannot be pushed again.');
    expect(parseAba('A', 'peek', false).error).toBe('"peek" is not an operation. Use pop or push with a node, such as pop pop push A.');
    expect(parseAba('A B C D E F', 'push G', false).error).toBe('Use at most 6 different nodes.');
    expect(parseAba('A', 'pop push A pop push A pop push A pop push A pop', false).error).toBe('Give thread 2 at most 8 operations.');
  });
});
