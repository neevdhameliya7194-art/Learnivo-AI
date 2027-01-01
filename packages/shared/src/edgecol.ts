/**
 * Edge colouring of a simple graph. People are vertices, meetings are edges, rounds are colours:
 * two meetings that share a person need different rounds. Vizing: the fewest rounds are D or D + 1,
 * where D is the largest number of meetings of one person. D rounds are tried by a complete search
 * (most restricted meeting first, new rounds opened in order); if that fails, D + 1 are used.
 * Deterministic, no AI.
 */

export const EDGECOL_LIMITS = { people: 10, meetings: 21 } as const;

export interface EdgeColInput {
  people: string[];
  /** Pairs of indices into people. */
  meetings: [number, number][];
}

export interface EdgeColFields {
  meetings: string;
}

export interface EdgeColResult {
  input: EdgeColInput;
  /** Largest number of meetings of one person, and the first person who has it. */
  degree: number;
  busiest: number;
  rounds: number;
  /** Round of each meeting, from 0. */
  round: number[];
  /** Rounds used when each meeting, in typed order, takes the first round that is free. */
  greedy: number;
  why: 'bipartite' | 'fits' | 'count' | 'search';
  reason: string;
  steps: { note: string }[];
  answer: string;
}

export const EDGECOL_EXAMPLES: { label: string; fields: EdgeColFields }[] = [
  { label: 'League of 5', fields: { meetings: 'A-B A-C A-D A-E B-C B-D B-E C-D C-E D-E' } },
  { label: 'Teachers and classes', fields: { meetings: 'T1-X T1-Y T1-Z T2-X T2-Y T3-Y T3-Z T4-X' } },
  { label: 'Petersen graph', fields: { meetings: 'A-B B-C C-D D-E E-A A-F B-G C-H D-I E-J F-H H-J J-G G-I I-F' } },
];

export function parseEdgeCol(f: EdgeColFields): { values?: EdgeColInput; error?: string } {
  const words = f.meetings.toUpperCase().replace(/\s*[-–−]\s*/g, '-').split(/[\s,;]+/).filter(Boolean);
  if (!words.length) return { error: 'Type at least one meeting, such as A-B.' };
  if (words.length > EDGECOL_LIMITS.meetings) return { error: `Use at most ${EDGECOL_LIMITS.meetings} meetings. You typed ${words.length}.` };
  const people: string[] = [];
  const meetings: [number, number][] = [];
  const index = (p: string) => (people.includes(p) ? people.indexOf(p) : people.push(p) - 1);
  for (const w of words) {
    const m = /^([A-Z0-9]{1,3})-([A-Z0-9]{1,3})$/.exec(w);
    if (!m) return { error: `"${w}" is not a meeting. Write two short names with a hyphen, such as A-B.` };
    if (m[1] === m[2]) return { error: `${m[1]} cannot meet ${m[1]}. A meeting needs two different people.` };
    const [a, b] = [index(m[1]!), index(m[2]!)];
    if (meetings.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return { error: `${m[1]}-${m[2]} is typed twice. Each pair can meet once.` };
    meetings.push([a, b]);
  }
  if (people.length > EDGECOL_LIMITS.people) return { error: `Use at most ${EDGECOL_LIMITS.people} people. You typed ${people.length}.` };
  return { values: { people, meetings } };
}

/** Rounds for all meetings with at most k rounds, or null when that is impossible. */
function colourEdges(n: number, meetings: [number, number][], k: number): number[] | null {
  const busy = Array.from({ length: n }, () => Array<boolean>(k).fill(false));
  const round = meetings.map(() => -1);
  const go = (left: number, opened: number): boolean => {
    if (!left) return true;
    let best = -1;
    let options: number[] = [];
    for (const [i, [a, b]] of meetings.entries()) {
      if (round[i]! >= 0) continue;
      const free: number[] = [];
      // Rounds that are still empty are all alike, so only the first of them is tried.
      for (let c = 0; c < Math.min(k, opened + 1); c++) if (!busy[a]![c] && !busy[b]![c]) free.push(c);
      if (best < 0 || free.length < options.length) [best, options] = [i, free];
      if (!free.length) return false;
    }
    const [a, b] = meetings[best]!;
    for (const c of options) {
      round[best] = c;
      busy[a]![c] = busy[b]![c] = true;
      if (go(left - 1, Math.max(opened, c + 1))) return true;
      busy[a]![c] = busy[b]![c] = false;
      round[best] = -1;
    }
    return false;
  };
  return go(meetings.length, 0) ? round : null;
}

/** Can the people be split into two groups with meetings only between the groups? */
function twoGroups(n: number, meetings: [number, number][]): boolean {
  const side = Array<number>(n).fill(-1);
  for (let s = 0; s < n; s++) {
    if (side[s]! >= 0) continue;
    side[s] = 0;
    const queue = [s];
    for (const v of queue)
      for (const [a, b] of meetings) {
        if (a !== v && b !== v) continue;
        const w = a === v ? b : a;
        if (side[w] === side[v]) return false;
        if (side[w]! < 0) {
          side[w] = 1 - side[v]!;
          queue.push(w);
        }
      }
  }
  return true;
}

export function solveEdgeCol(input: EdgeColInput): EdgeColResult {
  const { people, meetings } = input;
  const n = people.length;
  const count = people.map((_, v) => meetings.filter((m) => m.includes(v)).length);
  const degree = Math.max(...count);
  const busiest = count.indexOf(degree);
  const half = Math.floor(n / 2);
  const tooMany = meetings.length > degree * half;
  const exact = tooMany ? null : colourEdges(n, meetings, degree);
  const round = exact ?? colourEdges(n, meetings, degree + 1)!;
  const rounds = exact ? degree : degree + 1;
  const bipartite = twoGroups(n, meetings);
  const why = exact ? (bipartite ? 'bipartite' : 'fits') : tooMany ? 'count' : 'search';

  const first: number[] = [];
  meetings.forEach(([a, b], i) => {
    let c = 0;
    while (meetings.some(([x, y], j) => j < i && first[j] === c && (x === a || x === b || y === a || y === b))) c++;
    first.push(c);
  });

  const name = people[busiest]!;
  const needs = `${name} has ${degree} meeting${degree === 1 ? '' : 's'}`;
  const reason =
    why === 'bipartite'
      ? `${needs}, so fewer rounds cannot work. The people form two groups with meetings only between the groups, and then that number is always enough (König’s theorem).`
      : why === 'fits'
        ? `${needs}, so fewer rounds cannot work, and the search found a plan with exactly that many.`
        : why === 'count'
          ? `${needs}, but ${degree} rounds are too few: with ${n} people a round holds at most ${half} meetings, so ${degree} rounds hold ${degree * half}, and there are ${meetings.length}.`
          : `${needs}. Counting alone does not rule out ${degree} rounds, but the search tried every plan with ${degree} rounds and none works.`;
  const text = (i: number) => `${people[meetings[i]![0]]}-${people[meetings[i]![1]]}`;
  const steps = Array.from({ length: rounds }, (_, c) => {
    const now = meetings.flatMap((_, i) => (round[i] === c ? [i] : []));
    const idle = people.filter((_, v) => !now.some((i) => meetings[i]!.includes(v)));
    return { note: `Round ${c + 1}: ${now.map(text).join(', ')}. ${idle.length ? `Free: ${idle.join(', ')}.` : 'Everybody is busy.'}` };
  });
  const answer = `${rounds} round${rounds === 1 ? ' is' : 's are'} needed for ${meetings.length} meeting${meetings.length === 1 ? '' : 's'}${exact ? `: as many as ${name} has meetings.` : `: one more than the ${degree} meetings of ${name}.`}`;
  return { input, degree, busiest, rounds, round, greedy: Math.max(...first) + 1, why, reason, steps, answer };
}
