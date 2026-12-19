import { describe, expect, it } from 'vitest';
import { parsePcp, solvePcp, type PcpTile } from '../src/pcp';

const run = (...a: Parameters<typeof parsePcp>) => {
  const p = parsePcp(...a);
  if (!p.values) throw new Error(p.error);
  return solvePcp(p.values);
};

/** Every sequence of up to `len` tiles, in length then tile-number order; the first match found. */
function brute(tiles: PcpTile[], len: number): number[] | null {
  let level: number[][] = [[]];
  for (let d = 1; d <= len; d++) {
    const next: number[][] = [];
    for (const p of level)
      for (let i = 1; i <= tiles.length; i++) {
        const q = [...p, i];
        const top = q.map((k) => tiles[k - 1]!.top).join('');
        const bottom = q.map((k) => tiles[k - 1]!.bottom).join('');
        if (top === bottom) return q;
        if (top.startsWith(bottom) || bottom.startsWith(top)) next.push(q);
      }
    level = next;
  }
  return null;
}

describe('Post correspondence problem', () => {
  it('finds the textbook match b/ca, a/ab, ca/a, abc/c', () => {
    const r = run('b/ca, a/ab, ca/a, abc/c', '10');
    expect(r.status).toBe('match');
    expect(r.match).toEqual([2, 1, 3, 2, 4]);
    expect(r.matched).toBe('abcaaabc');
    expect(r.starters).toEqual([2]);
    expect(r.steps.map((s) => s.note)).toEqual([
      'Domino 2 (a/ab): the bottom row is ahead by "b".',
      'Domino 1 (b/ca): the bottom row is ahead by "ca".',
      'Domino 3 (ca/a): the bottom row is ahead by "a".',
      'Domino 2 (a/ab): the bottom row is ahead by "ab".',
      'Domino 4 (abc/c): both rows read abcaaabc. Match.',
    ]);
    expect(r.answer).toBe('A match with 5 dominoes: 2 1 3 2 4. Both rows read abcaaabc.');
  });

  it('finds the binary example and proves the other has no match', () => {
    const a = run('1/111, 10111/10, 10/0', '10');
    expect(a.match).toEqual([2, 1, 1, 3]);
    expect(a.matched).toBe('101111110');
    const b = run('10/101, 011/11, 101/011', '10');
    expect(b.status).toBe('none');
    expect(b.frontier).toEqual([1, 0]);
    expect(b.answer).toBe('No match exists. The search ran out of new overhangs after 2 dominoes: every way of continuing repeats an overhang already seen or makes the rows disagree.');
  });

  it('gives quick reasons and an honest unknown', () => {
    expect(run('a/ba, b/ab', '10').answer).toBe('No match exists. No domino can start: on every domino the top and bottom differ in their first symbols.');
    expect(run('ab/a, ba/b', '10').reason).toBe("Every domino's top is longer than its other side, so the rows can never be the same length.");
    const u = run('100/1, 0/100, 1/0', '20');
    expect(u.status).toBe('unknown');
    expect(u.answer).toBe('No match with up to 20 dominoes. PCP is undecidable, so a longer search might still find one.');
    expect(run('a/a', '1').answer).toBe('A match with 1 domino: 1. Both rows read a.');
  });

  it('agrees with a brute-force search on random instances', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const word = () => Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => (rnd() < 0.5 ? 'a' : 'b')).join('');
    let found = 0;
    let proved = 0;
    for (let t = 0; t < 300; t++) {
      const tiles = Array.from({ length: 2 + Math.floor(rnd() * 2) }, () => ({ top: word(), bottom: word() }));
      const text = tiles.map((x) => `${x.top}/${x.bottom}`).join(', ');
      const r = run(text, '7');
      const b = brute(tiles, 7);
      if (b) {
        found++;
        expect(r.match, text).toEqual(b);
        const top = r.match.map((k) => tiles[k - 1]!.top).join('');
        expect(r.matched).toBe(top);
        expect(r.match.map((k) => tiles[k - 1]!.bottom).join('')).toBe(top);
      } else expect(r.status, text).not.toBe('match');
      if (r.status === 'none') {
        proved++;
        expect(brute(tiles, 9), text).toBeNull();
      }
    }
    expect(found).toBeGreaterThan(50);
    expect(proved).toBeGreaterThan(20);
  });

  it('clear mistakes', () => {
    expect(parsePcp('', '5').error).toBe('Type the dominoes as top/bottom pairs, such as a/ab, b/ca.');
    expect(parsePcp('a/b, a/b, a/b, a/b, a/b, a/b, a/b', '5').error).toBe('Use at most 6 dominoes.');
    expect(parsePcp('ab', '5').error).toBe('"ab" is not a domino. Write top/bottom with letters or digits on both sides, such as ab/a.');
    expect(parsePcp('a/', '5').error).toBe('"a/" is not a domino. Write top/bottom with letters or digits on both sides, such as ab/a.');
    expect(parsePcp('abcdefghi/a', '5').error).toBe('Keep each side of a domino to 8 symbols or fewer.');
    expect(parsePcp('a/ab', '0').error).toBe('Search up to 1 to 20 dominoes (a whole number).');
    expect(parsePcp('a/ab', '21').error).toBe('Search up to 1 to 20 dominoes (a whole number).');
  });
});
