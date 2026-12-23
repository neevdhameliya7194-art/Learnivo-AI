import { describe, expect, it } from 'vitest';
import { hanoiCount, parseHanoi, solveHanoi, type Peg } from '../src/hanoi';

const run = (start: string, target = 'C') => {
  const p = parseHanoi({ start, target });
  if (!p.values) throw new Error(p.error);
  return solveHanoi(p.values);
};

describe('Tower of Hanoi', () => {
  it('whole towers: 2^n − 1 moves, and the seven moves for three discs', () => {
    for (let n = 1; n <= 8; n++) {
      const r = run('A'.repeat(n));
      expect(r.moves).toBe(2 ** n - 1);
      // Disc d moves 2^(n − d) times.
      expect(r.times).toEqual(Array.from({ length: n }, (_, i) => 2 ** (n - 1 - i)));
      // The ruler sequence: zeros at the end of the move number.
      for (const f of r.frames.slice(1)) expect(f.disc).toBe(f.move.toString(2).match(/0*$/)![0].length + 1);
    }
    expect(run('AAA').frames.slice(1).map((f) => `${f.disc}${f.from}${f.to}`)).toEqual(['1AC', '2AB', '1CB', '3AC', '1BA', '2BC', '1AC']);
  });

  it('every position of up to 6 discs against a breadth-first search', () => {
    for (let n = 1; n <= 6; n++)
      for (const target of ['A', 'B', 'C'] as Peg[]) {
        // Positions are strings, the largest disc first. Moves can be undone, so search from the goal.
        const dist = new Map([[target.repeat(n), 0]]);
        for (const s of dist.keys())
          for (const from of 'ABC')
            for (const to of 'ABC') {
              const [top, over] = [s.lastIndexOf(from), s.lastIndexOf(to)];
              // The smallest disc on a peg is the last one in the string.
              if (from === to || top < 0 || over > top) continue;
              const t = s.slice(0, top) + to + s.slice(top + 1);
              if (!dist.has(t)) dist.set(t, dist.get(s)! + 1);
            }
        expect(dist.size).toBe(3 ** n);
        expect(Math.max(...dist.values())).toBe(2 ** n - 1);
        for (const [s, d] of dist) expect(hanoiCount([...s] as Peg[], target)).toBe(d);
      }
  });

  it('the moves are legal and end on the goal, from every position of 5 discs', () => {
    for (let k = 0; k < 3 ** 5; k++) {
      const start = k.toString(3).padStart(5, '0').replace(/\d/g, (x) => 'ABC'[Number(x)]!);
      const r = run(start, 'B');
      expect(r.moves).toBe(hanoiCount([...start] as Peg[], 'B'));
      r.frames.forEach((f, i) => {
        for (const p of ['A', 'B', 'C'] as Peg[]) expect(f.pegs[p]).toEqual([...f.pegs[p]].sort((a, b) => b - a));
        if (!i) return;
        const before = r.frames[i - 1]!.pegs;
        expect(before[f.from!].at(-1)).toBe(f.disc);
        expect(f.pegs[f.to!].at(-1)).toBe(f.disc);
        // The smallest disc moves every second time.
        if (i > 1) expect((f.disc === 1) !== (r.frames[i - 1]!.disc === 1)).toBe(true);
      });
      expect(r.frames.at(-1)!.pegs.B).toEqual([5, 4, 3, 2, 1]);
    }
  });

  it('the working, and the words for one disc and for no move', () => {
    const r = run('ACB');
    expect(r.lines.slice(0, 3)).toEqual([
      'Disc 3 must go from A to C: 2² = 4 moves added. The smaller ones must first be on B.',
      'Disc 2 must go from C to B: 2¹ = 2 moves added. The smaller ones must first be on A.',
      'Disc 1 must go from B to A: 2⁰ = 1 move added.',
    ]);
    expect(r.moves).toBe(7);
    expect(run('CCC').answer).toBe('All 3 discs are on C already.');
    expect(run('CCC').lines[0]).toBe('Disc 3 must be on C and is there already: 0 moves added.');
    expect(run('A').answer).toBe('1 move is enough to bring the disc to C, and no fewer.');
  });

  it('mistakes', () => {
    const start = 'Give 1 to 8 letters A, B or C, one for each disc, the largest disc first.';
    expect(parseHanoi({ start: '', target: 'C' }).error).toBe(start);
    expect(parseHanoi({ start: 'AAD', target: 'C' }).error).toBe(start);
    expect(parseHanoi({ start: 'AAAAAAAAA', target: 'C' }).error).toBe(start);
    expect(parseHanoi({ start: 'AAA', target: 'D' }).error).toBe('The goal must be peg A, B or C.');
    expect(parseHanoi({ start: 'a, a b', target: ' c ' }).values).toEqual({ start: ['A', 'A', 'B'], target: 'C' });
  });
});
