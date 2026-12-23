import { describe, expect, it } from 'vitest';
import { chordFingers, parseChord, solveChord } from '../src/chorddht';

const paper = { bits: '6', nodes: '1, 8, 14, 21, 32, 38, 42, 48, 51, 56', start: '8', key: '54' };
const run = (f: Partial<typeof paper> = {}) => {
  const p = parseChord({ ...paper, ...f });
  if (!p.values) throw new Error(p.error);
  return solveChord(p.values);
};
const error = (f: Partial<typeof paper>) => parseChord({ ...paper, ...f }).error;

/** A small repeatable random source. */
function rng(seed: number) {
  let s = seed;
  return (n: number) => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return Math.floor((s / 2147483648) * n);
  };
}

describe('Chord lookup', () => {
  it('the ten-node example of the Chord paper', () => {
    const r = run();
    expect(chordFingers(r.input.nodes, 6, 8).map((f) => f.node)).toEqual([14, 14, 14, 21, 32, 42]);
    expect(r.path).toEqual([8, 42, 51, 56]);
    expect(r.answer).toBe('Node 56 holds key 54, found in 3 hops: 8 → 42 → 51 → 56.');
    expect(r.slowHops).toBe(8);
    expect(r.frames[0]!.used).toBe(5);
  });

  it('the three-node ring of the paper: fingers of nodes 0, 1 and 3', () => {
    expect(chordFingers([0, 1, 3], 3, 0).map((f) => f.node)).toEqual([1, 3, 0]);
    expect(chordFingers([0, 1, 3], 3, 1).map((f) => f.node)).toEqual([3, 3, 0]);
    expect(chordFingers([0, 1, 3], 3, 3).map((f) => f.node)).toEqual([0, 0, 0]);
  });

  it('against a walk round the ring, on 2,000 random lookups', () => {
    const rand = rng(5);
    for (let t = 0; t < 2000; t++) {
      const bits = 3 + rand(6);
      const size = 2 ** bits;
      const nodes = [...new Set(Array.from({ length: 1 + rand(Math.min(16, size)) }, () => rand(size)))];
      const start = nodes[rand(nodes.length)]!;
      const key = rand(size);
      const r = run({ bits: String(bits), nodes: nodes.join(' '), start: String(start), key: String(key) });
      // The owner: step forward from the key until a node is met.
      let owner = key;
      while (!nodes.includes(owner)) owner = (owner + 1) % size;
      expect(r.path.at(-1)).toBe(owner);
      // Steps from node to node, counting the nodes passed.
      let slow = 0;
      for (let p = start; p !== owner; ) {
        p = (p + 1) % size;
        if (nodes.includes(p)) slow++;
      }
      expect(r.slowHops).toBe(slow);
      expect(r.hops).toBeLessThanOrEqual(slow);
      expect(r.hops).toBeLessThanOrEqual(bits + 1);
      expect(new Set(r.path).size).toBe(r.path.length);
      // Every jump but the last at least halves the distance to the key's last node before it.
      let before = (owner - 1 + size) % size;
      while (!nodes.includes(before)) before = (before - 1 + size) % size;
      const left = r.path.slice(0, -1).map((n) => (before - n + size) % size);
      for (let i = 1; i < left.length; i++) expect(left[i]! * 2).toBeLessThanOrEqual(left[i - 1]!);
      // Every jump goes to a node that the table really names.
      for (const [i, n] of r.path.slice(0, -1).entries()) {
        const known = Array.from({ length: bits }, (_, k) => {
          let p = (n + 2 ** k) % size;
          while (!nodes.includes(p)) p = (p + 1) % size;
          return p;
        });
        expect(known).toContain(r.path[i + 1]);
      }
    }
  });

  it('a key at the start, a key past the end, and a node alone', () => {
    expect(run({ key: '5' }).answer).toBe('Node 8 holds key 5 itself, so no message is sent.');
    const wrap = run({ key: '60' });
    expect(wrap.owner).toBe(1);
    expect(wrap.lines[1]).toBe('Node 1 holds the keys from 57 to 1: everything after node 56, up to its own number. That stretch passes the end of the ring.');
    const alone = run({ nodes: '8' });
    expect(alone.hops).toBe(0);
    expect(alone.lines[1]).toBe('Node 8 is alone, so it holds every key.');
    expect(alone.lines[5]).toBe('Each node remembers 6 fingers, which name 1 different node here, instead of all 1.');
  });

  it('mistakes', () => {
    expect(error({ bits: '9' })).toBe('The ring needs 3 to 8 bits (a whole number).');
    expect(error({ nodes: '' })).toBe('Give 1 to 16 nodes, such as 1, 8, 14.');
    expect(error({ nodes: '8 64' })).toBe('With 6 bits, every node must be a whole number from 0 to 63.');
    expect(error({ nodes: '8 x' })).toBe('With 6 bits, every node must be a whole number from 0 to 63.');
    expect(error({ nodes: '8 9 8' })).toBe('Two nodes have the same number. Each place on the ring holds one node.');
    expect(error({ start: '9' })).toBe('The lookup must start at one of the nodes.');
    expect(error({ key: '64' })).toBe('With 6 bits, the key must be a whole number from 0 to 63.');
    expect(error({ key: '' })).toBe('With 6 bits, the key must be a whole number from 0 to 63.');
  });
});
