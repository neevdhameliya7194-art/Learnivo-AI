/**
 * Tower of Hanoi from any legal position: the shortest way to bring every disc to one peg, move by
 * move, with the count worked out disc by disc. Deterministic, no AI.
 */
export type Peg = 'A' | 'B' | 'C';

export interface HanoiInput {
  /** The peg of every disc, the largest disc first. */
  start: Peg[];
  target: Peg;
}

export interface HanoiFrame {
  move: number;
  /** The disc that has just moved; 1 is the smallest. */
  disc?: number;
  from?: Peg;
  to?: Peg;
  /** Discs on every peg, from the bottom up. */
  pegs: Record<Peg, number[]>;
  note: string;
}

export interface HanoiResult {
  input: HanoiInput;
  discs: number;
  moves: number;
  /** times[d − 1]: how often disc d moves. */
  times: number[];
  frames: HanoiFrame[];
  lines: string[];
  answer: string;
}

const PEGS: Peg[] = ['A', 'B', 'C'];
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const spare = (a: Peg, b: Peg) => PEGS.find((p) => p !== a && p !== b)!;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The fewest moves from a position (largest disc first) to all discs on one peg. */
export function hanoiCount(start: Peg[], target: Peg): number {
  let [goal, total] = [target, 0];
  start.forEach((peg, i) => {
    if (peg === goal) return;
    total += 2 ** (start.length - 1 - i);
    goal = spare(peg, goal);
  });
  return total;
}

export function parseHanoi(f: { start: string; target: string }): { values?: HanoiInput; error?: string } {
  const start = [...f.start.toUpperCase().replace(/[\s,]/g, '')];
  if (!start.length || start.length > 8 || !start.every((p) => 'ABC'.includes(p))) return { error: 'Give 1 to 8 letters A, B or C, one for each disc, the largest disc first.' };
  const target = f.target.trim().toUpperCase();
  if (!/^[ABC]$/.test(target)) return { error: 'The goal must be peg A, B or C.' };
  return { values: { start: start as Peg[], target: target as Peg } };
}

export function solveHanoi(input: HanoiInput): HanoiResult {
  const { start, target } = input;
  const n = start.length;
  /** at[d − 1]: the peg of disc d. */
  const at = [...start].reverse();
  const path: { disc: number; from: Peg; to: Peg }[] = [];
  const bring = (d: number, goal: Peg) => {
    if (!d) return;
    const from = at[d - 1]!;
    if (from === goal) return bring(d - 1, goal);
    // The smaller discs wait on the third peg, then follow.
    bring(d - 1, spare(from, goal));
    path.push({ disc: d, from, to: goal });
    at[d - 1] = goal;
    bring(d - 1, goal);
  };
  bring(n, target);

  const pegs: Record<Peg, number[]> = { A: [], B: [], C: [] };
  start.forEach((p, i) => pegs[p].push(n - i));
  const copy = () => ({ A: [...pegs.A], B: [...pegs.B], C: [...pegs.C] });
  const together = start.every((p) => p === start[0]);
  const frames: HanoiFrame[] = [{ move: 0, pegs: copy(), note: path.length ? `The start. ${plural(path.length, 'move')} will be needed.` : 'Every disc is already where it should be.' }];
  path.forEach(({ disc, from, to }, i) => {
    pegs[to].push(pegs[from].pop()!);
    const wait = spare(from, to);
    const why =
      n === 1
        ? ''
        : disc === 1
          ? ' The smallest disc moves every second time.'
          : disc === 2
            ? ` Disc 1 waits on ${wait}.`
            : ` Discs 1 ${disc === 3 ? 'and' : 'to'} ${disc - 1} wait on ${wait}.`;
    frames.push({ move: i + 1, disc, from, to, pegs: copy(), note: `Move ${i + 1}: disc ${disc} from ${from} to ${to}.${why}${i === path.length - 1 ? ' Done.' : ''}` });
  });

  const times = Array.from({ length: n }, (_, i) => path.filter((m) => m.disc === i + 1).length);
  const lines: string[] = [];
  let goal = target;
  start.forEach((peg, i) => {
    const d = n - i;
    if (peg === goal) lines.push(`Disc ${d} must be on ${goal} and is there already: 0 moves added.`);
    else {
      const next = spare(peg, goal);
      lines.push(`Disc ${d} must go from ${peg} to ${goal}: 2${SUP[d - 1]} = ${plural(2 ** (d - 1), 'move')} added.${d > 1 ? ` The smaller ones must first be on ${next}.` : ''}`);
      goal = next;
    }
  });
  lines.push(`Total: ${path.length}. The whole tower would take 2${SUP[n]} − 1 = ${2 ** n - 1}, the most that any position of ${plural(n, 'disc')} needs.`);
  if (path.length) lines.push(`Moves of each disc, the smallest first: ${times.join(', ')}.`);
  if (together && path.length) lines.push('Write the number of a move in binary. The zeros at its end, plus 1, give the disc that moves.');
  return {
    input,
    discs: n,
    moves: path.length,
    times,
    frames,
    lines,
    answer: path.length ? `${plural(path.length, 'move')} ${path.length === 1 ? 'is' : 'are'} enough to bring ${n === 1 ? 'the disc' : `all ${n} discs`} to ${target}, and no fewer.` : `${n === 1 ? 'The disc is' : `All ${n} discs are`} on ${target} already.`,
  };
}
