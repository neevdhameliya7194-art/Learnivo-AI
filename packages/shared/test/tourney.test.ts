import { describe, expect, it } from 'vitest';
import { flipGame, parseTourney, solveTourney, TOURNEY_EXAMPLES, tourneyText, type TourneyInput } from '../src/tourney';

const run = (t: string) => {
  const p = parseTourney(t);
  if (!p.values) throw new Error(p.error);
  return solveTourney(p.values);
};

describe('Round-robin tournaments', () => {
  it('a clear order has one ranking, one king and no circles', () => {
    const r = run(TOURNEY_EXAMPLES[1]!.games);
    expect(r).toMatchObject({ path: ['A', 'B', 'C', 'D'], scores: [3, 2, 1, 0], kings: ['A'], triples: [], transitive: true });
    expect(r.answer).toBe('Ranking A → B → C → D. It is the only one, because nobody won in a circle.');
  });

  it('rock, paper, scissors: everyone is a king', () => {
    const r = run('R>S, S>P, P>R');
    expect(r.kings).toEqual(['P', 'R', 'S']);
    expect(r.triples).toEqual([['P', 'R', 'S']]);
  });

  it('ranking, kings and circles agree with theory and brute force on random tournaments', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 3 + Math.floor(rnd() * 5);
      const players = [...'ABCDEFG'].slice(0, n);
      const beats = players.map(() => players.map(() => false));
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) (rnd() < 0.5 ? (beats[i]![j] = true) : (beats[j]![i] = true));
      const input: TourneyInput = { players, beats };
      const r = solveTourney(input);
      const id = (s: string) => players.indexOf(s);
      expect(r.path.slice().sort()).toEqual(players);
      for (let i = 1; i < n; i++) expect(beats[id(r.path[i - 1]!)]![id(r.path[i]!)]).toBe(true);
      // Circles = C(n, 3) − Σ C(s, 2), and each listed one really is a circle.
      expect(r.triples.length).toBe((n * (n - 1) * (n - 2)) / 6 - r.scores.reduce((s, x) => s + (x * (x - 1)) / 2, 0));
      for (const [a, b, c] of r.triples) expect(beats[id(a!)]![id(b!)] && beats[id(b!)]![id(c!)] && beats[id(c!)]![id(a!)]).toBe(true);
      // Kings by breadth-first distance; a top scorer is a king, and there are never exactly two.
      const kings = players.filter((_, k) => {
        const near = new Set([k, ...players.keys()].filter((j) => j === k || beats[k]![j]));
        const far = new Set([...near, ...[...near].flatMap((m) => [...players.keys()].filter((j) => beats[m]![j]))]);
        return far.size === n;
      });
      expect(r.kings).toEqual(kings);
      expect(r.kings).toContain(players[r.scores.indexOf(Math.max(...r.scores))]);
      expect(r.kings.length).not.toBe(2);
      expect(parseTourney(tourneyText(input)).values).toEqual(input);
    }
  });

  it('turning one game round changes only that game', () => {
    const t = parseTourney('R>S, S>P, P>R').values!;
    expect(tourneyText(flipGame(t, 0, 1))).toBe('R>P, S>P, R>S');
    expect(tourneyText(t)).toBe('P>R, S>P, R>S');
  });

  it('clear mistakes', () => {
    const bad = (t: string) => parseTourney(t).error;
    expect(bad(' ')).toBe('Type every game as winner > loser, such as A>B, B>C, C>A.');
    expect(bad('A-B')).toBe('"A-B" is not a game. Write the winner first, such as A>B, with one letter for each player.');
    expect(bad('A>A')).toBe('A cannot play against itself.');
    expect(bad('A>B')).toBe('Use 3 to 7 players.');
    expect(bad('A>B, B>C, C>A, B>A')).toBe('B and A are there twice. Every pair plays once.');
    expect(bad('A>B, B>C')).toBe('A and C have not played. Every pair plays once.');
  });
});
