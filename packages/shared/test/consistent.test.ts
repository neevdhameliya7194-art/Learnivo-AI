import { describe, expect, it } from 'vitest';
import { fnv1a, ownerOf, parseConsistent, ringHash, ringPos, solveConsistent } from '../src/consistent';

const run = (...a: Parameters<typeof parseConsistent>) => {
  const p = parseConsistent(...a);
  if (!p.values) throw new Error(p.error);
  return solveConsistent(p.values);
};

const KEYS = Array.from({ length: 30 }, (_, i) => `user${i}`).join(' ');

describe('Consistent hashing', () => {
  it('FNV-1a matches the published test values', () => {
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });

  it('a key goes to the first server point clockwise, wrapping past 359', () => {
    const pts = [{ pos: 50, server: 'A', label: 'A' }, { pos: 200, server: 'B', label: 'B' }];
    expect(ownerOf(pts, 10)).toBe('A');
    expect(ownerOf(pts, 50)).toBe('A');
    expect(ownerOf(pts, 51)).toBe('B');
    expect(ownerOf(pts, 300)).toBe('A');
  });

  it('removing a server only moves that server’s keys; adding one only moves keys onto it', () => {
    const rm = run('A B C D', KEYS, '3', 'remove', 'C');
    for (const k of rm.keys) if (k.before !== 'C') expect(k.after).toBe(k.before);
    expect(rm.moved).toBe(rm.keys.filter((k) => k.before === 'C').length);
    const add = run('A B C D', KEYS, '3', 'add', 'E');
    for (const k of add.keys) if (k.before !== k.after) expect(k.after).toBe('E');
    // Plain hash mod N reshuffles far more keys.
    expect(add.modMoved).toBeGreaterThan(add.moved);
    expect(rm.load.reduce((s, l) => s + l.keys, 0)).toBe(30);
    expect(rm.answer).toBe(`Removing C moves ${rm.moved} of 30 keys on the ring; hash mod N would move ${rm.modMoved}.`);
    expect(ringPos('user1')).toBe(ringHash('user1') % 360);
    // With 8 points each, no server is left empty or holds most keys.
    const even = run('A B C D', KEYS, '8', 'remove', 'A');
    for (const l of even.load) { expect(l.keys).toBeGreaterThan(0); expect(l.keys).toBeLessThan(15); }
  });

  it('clear mistakes', () => {
    expect(parseConsistent('A', 'k', '1', 'remove', 'A').error).toBe('Name at least two servers, such as A B C.');
    expect(parseConsistent('A B', '', '1', 'remove', 'A').error).toBe('Type some keys to place, such as user1 user2 cart9.');
    expect(parseConsistent('A B', 'k', '9', 'remove', 'A').error).toBe('Give each server 1 to 8 points on the ring.');
    expect(parseConsistent('A B', 'k', '1', 'remove', 'Z').error).toBe('There is no server "Z" to remove. The servers are A, B.');
    expect(parseConsistent('A B', 'k', '1', 'add', 'B').error).toBe('Server "B" is already on the ring. Add one with a new name.');
  });
});
