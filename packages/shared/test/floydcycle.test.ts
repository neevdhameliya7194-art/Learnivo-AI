import { describe, expect, it } from 'vitest';
import { FLOYD_CYCLE_EXAMPLES, parseFloydCycle, solveFloydCycle, type FloydCycleFields } from '../src/floydcycle';

const base = FLOYD_CYCLE_EXAMPLES[0]!.fields;
const run = (f: Partial<FloydCycleFields>) => {
  const p = parseFloydCycle({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveFloydCycle(p.values);
};

describe('Loop in a linked list', () => {
  it('a tail of 3 and a loop of 5', () => {
    const r = run({});
    expect([r.tail, r.loop, r.entrance, r.meeting, r.steps]).toEqual([3, 5, 3, 5, 5]);
    expect(r.answer).toBe('There is a loop of 5 nodes. It begins at node 3, after 3 nodes outside it. The pointers first meet at node 5 after 5 steps.');
  });

  it('lists that end', () => {
    expect(run(FLOYD_CYCLE_EXAMPLES[1]!.fields).answer).toBe('No loop: the list ends after 6 nodes. Fast runs off the end in 3 steps.');
    expect(run({ next: '-' }).answer).toBe('No loop: the list ends after 1 node. Fast runs off the end in 1 step.');
  });

  it('the whole list is a loop, and a node that points to itself', () => {
    const r = run(FLOYD_CYCLE_EXAMPLES[2]!.fields);
    expect([r.tail, r.loop, r.meeting, r.steps]).toEqual([0, 6, 0, 6]);
    expect(run({ next: '0' }).answer).toBe('There is a loop of 1 node. It begins at node 0, after 0 nodes outside it. The pointers first meet at node 0 after 1 step.');
  });

  it('random lists agree with a visited list and with the formula for the meeting step', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let loops = 0;
    for (let t = 0; t < 600; t++) {
      const n = 1 + Math.floor(rnd() * 10);
      const next = Array.from({ length: n }, () => (rnd() < 0.08 ? null : Math.floor(rnd() * n)));
      const start = Math.floor(rnd() * n);
      const r = solveFloydCycle({ next, start });
      const seen: number[] = [];
      let v: number | null = start;
      while (v !== null && !seen.includes(v)) {
        seen.push(v);
        v = next[v]!;
      }
      expect(r.order).toEqual(seen);
      if (v === null) {
        expect([r.loop, r.tail, r.steps]).toEqual([0, seen.length, Math.ceil(seen.length / 2)]);
        continue;
      }
      loops++;
      const tail = seen.indexOf(v);
      const loop = seen.length - tail;
      expect([r.tail, r.loop, r.entrance]).toEqual([tail, loop, v]);
      expect(r.steps).toBe(loop * Math.max(1, Math.ceil(tail / loop)));
      expect(r.frames).toHaveLength(1 + r.steps + 1 + tail + loop);
    }
    expect(loops).toBeGreaterThan(200);
  });

  it('clear mistakes', () => {
    const err = (f: Partial<FloydCycleFields>) => parseFloydCycle({ ...base, ...f }).error;
    expect(err({ next: '' })).toBe('Type the next node of 1 to 10 nodes, such as 1 2 3 1.');
    expect(err({ next: '1 9 0' })).toBe('Node 1 points to "9". Use 0 to 2, or - for the end of the list.');
    expect(err({ start: '8' })).toBe('The first node is a number from 0 to 7.');
  });
});
