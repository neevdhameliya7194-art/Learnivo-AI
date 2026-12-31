/**
 * Tournaments: every pair of players meets once and somebody wins (a complete directed graph).
 *   - a Hamiltonian path always exists (Rédei); it is built here by inserting players one by one
 *   - a king beats everyone directly or through one other player; a top scorer is always one (Landau)
 *   - circular triples = C(n, 3) − Σ C(score, 2)
 * Deterministic, no AI.
 */

export const TOURNEY_LIMITS = { players: 7 } as const;

export interface TourneyInput {
  /** Players in the order they first appear. */
  players: string[];
  /** beats[i][j]: player i won against player j. */
  beats: boolean[][];
}

export interface TourneyStep {
  added: string;
  path: string[];
  note: string;
}

export interface TourneyResult {
  input: TourneyInput;
  scores: number[];
  steps: TourneyStep[];
  path: string[];
  kings: string[];
  /** Every group of three that beat each other in a circle. */
  triples: string[][];
  /** No circles: the ranking is the only one. */
  transitive: boolean;
  answer: string;
}

export const TOURNEY_EXAMPLES: { label: string; games: string }[] = [
  { label: 'Five players', games: 'A>B, B>C, C>A, A>D, D>B, C>D, E>A, B>E, C>E, D>E' },
  { label: 'Clear order', games: 'A>B, A>C, A>D, B>C, B>D, C>D' },
  { label: 'Rock, paper, scissors', games: 'R>S, S>P, P>R' },
];

export function parseTourney(text: string): { values?: TourneyInput; error?: string } {
  const parts = text.toUpperCase().split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type every game as winner > loser, such as A>B, B>C, C>A.' };
  const players: string[] = [];
  const games: [string, string][] = [];
  for (const p of parts) {
    const m = /^([A-Z])\s*>\s*([A-Z])$/.exec(p);
    if (!m) return { error: `"${p}" is not a game. Write the winner first, such as A>B, with one letter for each player.` };
    if (m[1] === m[2]) return { error: `${m[1]} cannot play against itself.` };
    for (const x of [m[1]!, m[2]!]) if (!players.includes(x)) players.push(x);
    games.push([m[1]!, m[2]!]);
  }
  if (players.length < 3 || players.length > TOURNEY_LIMITS.players) return { error: `Use 3 to ${TOURNEY_LIMITS.players} players.` };
  players.sort();
  const beats = players.map(() => players.map(() => false));
  for (const [w, l] of games) {
    const [i, j] = [players.indexOf(w), players.indexOf(l)];
    if (beats[i]![j] || beats[j]![i]) return { error: `${w} and ${l} are there twice. Every pair plays once.` };
    beats[i]![j] = true;
  }
  for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) if (!beats[i]![j] && !beats[j]![i]) return { error: `${players[i]} and ${players[j]} have not played. Every pair plays once.` };
  return { values: { players, beats } };
}

/** The games as text again, in pair order. */
export function tourneyText(t: TourneyInput): string {
  const out: string[] = [];
  t.players.forEach((p, i) => t.players.forEach((q, j) => i < j && out.push(t.beats[i]![j] ? `${p}>${q}` : `${q}>${p}`)));
  return out.join(', ');
}

/** The same games with one result turned round. */
export function flipGame(t: TourneyInput, i: number, j: number): TourneyInput {
  const beats = t.beats.map((r) => r.slice());
  [beats[i]![j], beats[j]![i]] = [beats[j]![i]!, beats[i]![j]!];
  return { players: t.players, beats };
}

export function solveTourney(input: TourneyInput): TourneyResult {
  const { players, beats } = input;
  const n = players.length;
  const scores = beats.map((r) => r.filter(Boolean).length);
  const path: number[] = [0];
  const names = () => path.map((i) => players[i]!);
  const steps: TourneyStep[] = [{ added: players[0]!, path: names(), note: `Start the line with ${players[0]}.` }];
  for (let x = 1; x < n; x++) {
    const at = path.findIndex((p) => beats[x]![p]);
    const me = players[x]!;
    let note: string;
    if (at === 0) note = `${me} beat ${players[path[0]!]}, the first in the line, so ${me} goes to the front.`;
    else if (at < 0) note = `${me} beat nobody in the line, so ${me} goes to the end, behind ${players[path.at(-1)!]}.`;
    else note = `The first player in the line that ${me} beat is ${players[path[at]!]}. ${players[path[at - 1]!]}, just before, beat ${me}. So ${me} fits between them.`;
    path.splice(at < 0 ? path.length : at, 0, x);
    steps.push({ added: me, path: names(), note });
  }
  const kings = players.filter((_, k) => players.every((_, j) => j === k || beats[k]![j] || beats[k]!.some((w, m) => w && beats[m]![j])));
  const triples: string[][] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        if (beats[i]![j] && beats[j]![k] && beats[k]![i]) triples.push([players[i]!, players[j]!, players[k]!]);
        else if (beats[i]![k] && beats[k]![j] && beats[j]![i]) triples.push([players[i]!, players[k]!, players[j]!]);
      }
  const transitive = triples.length === 0;
  const line = names().join(' → ');
  return {
    input,
    scores,
    steps,
    path: names(),
    kings,
    triples,
    transitive,
    answer: transitive ? `Ranking ${line}. It is the only one, because nobody won in a circle.` : `Ranking ${line}, where each player beat the next. King${kings.length === 1 ? '' : 's'}: ${kings.join(', ')}. Circles of three: ${triples.length}.`,
  };
}
