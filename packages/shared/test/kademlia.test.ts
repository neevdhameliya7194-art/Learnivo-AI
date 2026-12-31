import { describe, expect, it } from 'vitest';
import { KAD_EXAMPLES, kadBin, kadBuckets, parseKad, solveKad } from '../src/kademlia';

const base = KAD_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseKad({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveKad(p.values);
};

describe('Kademlia', () => {
  it('ten nodes: three hops with one contact, two with three contacts', () => {
    expect(run({}).answer).toBe('Key 29 belongs to node 28, at distance 1. The lookup from node 1 takes 3 hops.');
    expect(run({}).hops.map((h) => [h.at, h.distance])).toEqual([[1, 28], [18, 15], [24, 5], [28, 1]]);
    expect(run({ k: '3' }).hops.map((h) => h.at)).toEqual([1, 24, 28]);
  });

  it('buckets: distance 2^i up to 2^(i+1) − 1, and the shared start of the IDs', () => {
    const nodes = [1, 4, 7, 10, 13, 18, 21, 24, 28, 30];
    const b = kadBuckets(1, nodes, 5, 2);
    expect(b.map((x) => x.contacts)).toEqual([[], [], [4, 7], [10, 13], [18, 21]]);
    expect(b[4]!.left).toEqual([24, 28, 30]);
    for (const x of kadBuckets(18, nodes, 5, 4)) for (const v of [...x.contacts, ...x.left]) {
      expect(18 ^ v).toBeGreaterThanOrEqual(2 ** x.i);
      expect(18 ^ v).toBeLessThan(2 ** (x.i + 1));
      expect(kadBin(v, 5).slice(0, 4 - x.i)).toBe(kadBin(18, 5).slice(0, 4 - x.i));
    }
  });

  it('close in number can be far in XOR', () => {
    expect(7 ^ 8).toBe(15);
    expect(run({ ...KAD_EXAMPLES[2]! }).answer).toBe('Key 8 belongs to node 9, at distance 1. The lookup from node 3 takes 1 hop.');
  });

  it('always ends at the closest node of all, and every hop is closer', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let t = 0; t < 400; t++) {
      const bits = 3 + Math.floor(rnd() * 6);
      const nodes = [...new Set(Array.from({ length: 3 + Math.floor(rnd() * 10) }, () => Math.floor(rnd() * 2 ** bits)))].slice(0, 12);
      if (nodes.length < 2) continue;
      const key = Math.floor(rnd() * 2 ** bits);
      const r = solveKad({ bits, k: 1 + Math.floor(rnd() * 4), nodes, from: nodes[0]!, key });
      let closest = nodes[0]!;
      for (const v of nodes) if ((v ^ key) < (closest ^ key)) closest = v;
      expect(r.owner).toBe(closest);
      expect(r.hops.length - 1).toBeLessThanOrEqual(bits);
      for (let i = 1; i < r.hops.length; i++) expect(r.hops[i]!.distance).toBeLessThan(r.hops[i - 1]!.distance);
    }
  });

  it('starting at the owner takes no hops', () => {
    expect(run({ from: '28' }).answer).toContain('takes 0 hops.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseKad({ ...base, ...t }).error;
    expect(bad({ bits: '9' })).toBe('The ID length is 3 to 8 bits.');
    expect(bad({ k: '0' })).toBe('Contacts in a bucket: a whole number from 1 to 4.');
    expect(bad({ nodes: '1 40' })).toBe('“40” is not an ID. With 5 bits, IDs run from 0 to 31.');
    expect(bad({ nodes: '1 x' })).toBe('“x” is not an ID. With 5 bits, IDs run from 0 to 31.');
    expect(bad({ nodes: '1' })).toBe('Give 2 to 12 nodes.');
    expect(bad({ nodes: '1 4 4' })).toBe('Node 4 is listed twice.');
    expect(bad({ from: '2' })).toBe('The lookup must start at one of the nodes.');
    expect(bad({ key: '32' })).toBe('The key is a whole number from 0 to 31.');
  });
});
