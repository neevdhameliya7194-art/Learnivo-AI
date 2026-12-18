import { describe, expect, it } from 'vitest';
import { parsePathVector, pathVectorHops, showPath, solvePathVector } from '../src/pathvector';

const run = (links: string, origin: string, change: string) => {
  const p = parsePathVector({ links, origin, change });
  if (!p.values) throw new Error(p.error);
  return solvePathVector(p.values);
};

describe('Path-vector routing', () => {
  it('explores longer paths when the origin is cut off, then withdraws in a few rounds', () => {
    const r = run('O A\nA B\nA C\nB C\nB D\nC D', 'O', 'O A fail');
    expect(r.answer).toBe(
      'After the link O–A fails, the AS paths to O settle in 4 rounds with 8 path changes: A, B, C, D end with no route. Path exploration: C’s path changed 3 times (C A O → C B A O → C D B A O → none). Loop detection rejected 16 advertisements. A short forwarding loop existed in 1 round.',
    );
    expect(r.rounds.map((x) => x.note)).toEqual([
      'AS paths to O have settled. Now the link O–A fails.',
      'Round 1: A → no route. 3 advertisements rejected for containing the receiver.',
      'Round 2: B → B C A O, C → C B A O. 3 advertisements rejected for containing the receiver. Forwarding loop: B, C.',
      'Round 3: B → no route, C → C D B A O, D → D B C A O. 5 advertisements rejected for containing the receiver.',
      'Round 4: C → no route, D → no route. 5 advertisements rejected for containing the receiver.',
    ]);
    expect(r.initialRounds).toBe(3);
    // Hop-count distance vector counts to 16 on the same failure.
    expect(r.dvRounds).toBe(15);
  });

  it('finds the detour round a ring and keeps it', () => {
    const r = run('O A\nO B\nA C\nB D\nC E\nD E', 'O', 'O A fail');
    expect(r.answer).toBe(
      'After the link O–A fails, the AS paths to O settle in 5 rounds with 5 path changes: every AS still has a route. Path exploration: A’s path changed 2 times (A O → none → A C E D B O). Loop detection rejected 13 advertisements.',
    );
    expect(showPath(r.nodes, r.rounds.at(-1)!.paths[r.nodes.indexOf('A')]!)).toBe('A C E D B O');
    expect(r.dvRounds).toBe(4);
  });

  it('spreads good news from a new link one hop per round', () => {
    const r = run('A B\nB C\nC D\nD E', 'A', 'A E add');
    expect(r.answer).toBe('After a new link A–E comes up, the AS paths to A settle in 2 rounds with 2 path changes: every AS still has a route. Loop detection rejected 5 advertisements.');
    expect(r.rounds.slice(1).map((x) => x.note)).toEqual(['Round 1: E → E A. 3 advertisements rejected for containing the receiver.', 'Round 2: D → D E A. 2 advertisements rejected for containing the receiver.']);
    expect(r.after).toHaveLength(5);
    expect(r.dvRounds).toBe(2);
  });

  it('keeps the current next hop on a tie, else picks the name that sorts first', () => {
    // A reaches O through B or C at equal length: B sorts first.
    const r = run('O C\nO B\nA C\nA B\nB Z', 'O', 'B Z fail');
    expect(showPath(r.nodes, r.before.paths[r.nodes.indexOf('A')]!)).toBe('A B O');
    expect(r.answer).toBe('After the link B–Z fails, the AS paths to O settle in 1 round with 1 path change: Z ends with no route. Loop detection rejected 1 advertisement.');
  });

  it('says so when nothing changes', () => {
    const r = run('O A\nA B\nB C\nC A', 'O', 'B C fail');
    expect(r.settleRounds).toBe(0);
    expect(r.answer).toBe('No AS path to O changes when the link B–C fails.');
  });

  it('settles on shortest AS paths that agree with breadth-first search, on random networks', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 3 + Math.floor(rnd() * 6);
      const names = Array.from({ length: n }, (_, i) => `N${i}`);
      const lines: string[] = [];
      for (let i = 1; i < n; i++) lines.push(`${names[i]} ${names[Math.floor(rnd() * i)]}`);
      for (let k = 0; k < n; k++) {
        const a = Math.floor(rnd() * n);
        const b = Math.floor(rnd() * n);
        const key = (x: number, y: number) => `${names[x]} ${names[y]}`;
        if (a !== b && !lines.includes(key(a, b)) && !lines.includes(key(b, a)) && lines.length < 20) lines.push(key(a, b));
      }
      const fail = lines[Math.floor(rnd() * lines.length)]!;
      const r = run(lines.join('\n'), 'N0', `${fail} fail`);
      expect(r.settled).toBe(true);
      expect(r.settleRounds).toBeLessThanOrEqual(n);
      const last = r.rounds.at(-1)!;
      const hops = pathVectorHops(r.nodes, r.after, 'N0');
      r.nodes.forEach((_, i) => {
        const p = last.paths[i];
        expect(p ? p.length - 1 : -1).toBe(hops[i]);
        // Every path is simple and follows real links.
        if (p) {
          expect(new Set(p).size).toBe(p.length);
          for (let j = 0; j + 1 < p.length; j++) expect(r.after.some((l) => (l.a === r.nodes[p[j]!] && l.b === r.nodes[p[j + 1]!]) || (l.b === r.nodes[p[j]!] && l.a === r.nodes[p[j + 1]!]))).toBe(true);
        }
      });
      // Before the change it also matched BFS on the original links.
      const h0 = pathVectorHops(r.nodes, r.input.links, 'N0');
      r.nodes.forEach((_, i) => expect(r.before.paths[i] ? r.before.paths[i]!.length - 1 : -1).toBe(h0[i]));
    }
  });

  it('explains every mistake', () => {
    const e = (links: string, origin: string, change: string) => parsePathVector({ links, origin, change }).error;
    expect(e('', 'A', 'A B fail')).toBe('Type the links between ASes, one per line, such as A B.');
    expect(e(Array.from({ length: 21 }, (_, i) => `A B${i}`).join('\n'), 'A', 'A B0 fail')).toBe('Use at most 20 links.');
    expect(e('A B C', 'A', 'A B fail')).toBe('Link 1: write two AS names (a letter, then up to 3 letters or digits), such as A B.');
    expect(e('A A', 'A', 'A B fail')).toBe('Link 1: a link joins two different ASes.');
    expect(e('A B\nB A', 'A', 'A B fail')).toBe('Link 2: B–A is listed twice.');
    expect(e('A B\nA C\nA D\nA E\nA F\nA G\nA H\nA I\nA J\nA K', 'A', 'A B fail')).toBe('Use at most 10 ASes.');
    expect(e('A B', 'Z', 'A B fail')).toBe('The origin must be one of the ASes: A, B.');
    expect(e('A B', 'A', 'A B')).toBe('Write the change as two ASes and fail or add, such as B D fail.');
    expect(e('A B\nB C', 'A', 'A C fail')).toBe('There is no link A–C to fail.');
    expect(e('A B\nB C', 'A', 'A Z add')).toBe('A new link must join two ASes already listed; Z is not one of them.');
    expect(e('A B\nB C', 'A', 'A A add')).toBe('A new link joins two different ASes.');
    expect(e('A B\nB C', 'A', 'B A add')).toBe('The link B–A already exists: fail it, or add a different one.');
    expect(e(Array.from({ length: 20 }, (_, i) => `A${i % 5} B${Math.floor(i / 5)}`).join('\n'), 'A0', 'A0 A1 add')).toBe('Use at most 20 links, counting the new one.');
    expect(e('A B', 'A', 'b a FAIL')).toBe('There is no link b–a to fail.');
    expect(parsePathVector({ links: 'A B', origin: 'A', change: 'B A FAIL' }).values?.change).toEqual({ a: 'A', b: 'B', kind: 'fail' });
  });
});
