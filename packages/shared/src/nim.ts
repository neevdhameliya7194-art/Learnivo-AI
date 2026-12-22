/**
 * Nim and subtraction games by the Sprague–Grundy theorem: the Grundy number of every heap, their
 * XOR, all winning moves, and a game played out with best play. Normal play: whoever takes the
 * last counter wins. Deterministic, no AI.
 */

export const NIM_LIMITS = { maxHeaps: 6, maxHeap: 31, maxMoves: 8 } as const;

export interface NimInput {
  heaps: number[];
  /** Numbers of counters that may be taken at once, or null for any number. */
  takes: number[] | null;
}

export interface NimMove {
  /** Heap number from 0. */
  heap: number;
  take: number;
}

export interface NimStep {
  heaps: number[];
  /** The move that led here; null for the starting position. */
  move: NimMove | null;
  xor: number;
  note: string;
}

export interface NimResult {
  input: NimInput;
  /** Grundy numbers of heaps of 0, 1, 2 … counters. */
  grundy: number[];
  values: number[];
  xor: number;
  winning: NimMove[];
  steps: NimStep[];
  lines: string[];
  answer: string;
}

export function parseNim(heapsText: string, takesText: string): { values?: NimInput; error?: string } {
  const L = NIM_LIMITS;
  const words = heapsText.split(/[\s,]+/).filter(Boolean);
  if (!words.length || words.length > L.maxHeaps) return { error: `Give 1 to ${L.maxHeaps} heaps, such as 3 4 5.` };
  const heaps: number[] = [];
  for (const w of words) {
    if (!/^\d+$/.test(w) || Number(w) > L.maxHeap) return { error: `"${w}" is not a heap size. Use whole numbers from 0 to ${L.maxHeap}.` };
    heaps.push(Number(w));
  }
  if (heaps.every((h) => h === 0)) return { error: 'Every heap is empty, so the game is already over.' };
  const t = takesText.trim().toLowerCase();
  if (!t || t === 'any') return { values: { heaps, takes: null } };
  const takes: number[] = [];
  for (const w of t.split(/[\s,]+/).filter(Boolean)) {
    if (!/^\d+$/.test(w) || Number(w) < 1 || Number(w) > L.maxHeap) return { error: `"${w}" cannot be taken. Use whole numbers from 1 to ${L.maxHeap}, or write any.` };
    takes.push(Number(w));
  }
  const set = [...new Set(takes)].sort((a, b) => a - b);
  if (set.length > L.maxMoves) return { error: `List at most ${L.maxMoves} numbers that may be taken, or write any.` };
  return { values: { heaps, takes: set } };
}

/** The smallest whole number, from 0, that is not in the list. */
export function mex(xs: number[]): number {
  let m = 0;
  while (xs.includes(m)) m++;
  return m;
}

const options = (h: number, takes: number[] | null): number[] => (takes ? takes.filter((t) => t <= h) : Array.from({ length: h }, (_, i) => i + 1));

export function nimGrundy(max: number, takes: number[] | null): number[] {
  const g: number[] = [];
  for (let h = 0; h <= max; h++) g.push(mex(options(h, takes).map((t) => g[h - t]!)));
  return g;
}

export function solveNim(input: NimInput): NimResult {
  const { heaps, takes } = input;
  const grundy = nimGrundy(Math.max(...heaps), takes);
  const xorOf = (hs: number[]) => hs.reduce((a, h) => a ^ grundy[h]!, 0);
  const winners = (hs: number[]): NimMove[] => {
    const x = xorOf(hs);
    return x ? hs.flatMap((h, heap) => options(h, takes).filter((t) => grundy[h - t] === (grundy[h]! ^ x)).map((take) => ({ heap, take }))) : [];
  };
  const values = heaps.map((h) => grundy[h]!);
  const xor = xorOf(heaps);
  const winning = winners(heaps);
  const word = (m: NimMove) => `takes ${m.take} from heap ${m.heap + 1}`;
  const steps: NimStep[] = [{ heaps, move: null, xor, note: xor ? `The XOR is ${xor}, not 0, so the player to move (A) can win.` : 'The XOR is 0, so the player to move (A) loses against best play.' }];
  let now = heaps;
  for (let turn = 0; ; turn++) {
    const player = 'AB'[turn % 2]!;
    const best = winners(now)[0];
    // With no winning move, take as few as allowed from the largest heap that can be played.
    let move = best;
    if (!move) {
      const open = now.map((h, heap) => ({ heap, take: options(h, takes)[0] ?? 0, h })).filter((q) => q.take);
      if (!open.length) break;
      const big = open.reduce((a, q) => (q.h > a.h ? q : a));
      move = { heap: big.heap, take: big.take };
    }
    const { heap, take } = move;
    now = now.map((h, i) => (i === heap ? h - take : h));
    const x = xorOf(now);
    const over = now.every((h) => !options(h, takes).length);
    steps.push({ heaps: now, move: { heap, take }, xor: x, note: `${player} ${word({ heap, take })}, leaving ${now.join(', ')}. ${over ? `No move is left, so ${player} wins.` : best ? 'The XOR is 0 again.' : `Every move from XOR 0 breaks it: it is now ${x}.`}` });
    if (over) break;
  }
  const binary = (v: number) => v.toString(2).padStart(Math.max(1, ...values.map((q) => q.toString(2).length)), '0');
  return {
    input,
    grundy,
    values,
    xor,
    winning,
    steps,
    lines: [
      takes ? `A heap of h has Grundy number mex of the Grundy numbers it can move to, taking ${takes.join(', ')}: ${heaps.map((h, i) => `G(${h}) = ${values[i]}`).join(', ')}.` : 'When any number may be taken, a heap of h has Grundy number h.',
      `XOR in binary: ${values.map(binary).join(' ⊕ ')} = ${binary(xor)} = ${xor}.`,
      winning.length ? `Winning moves (each makes the XOR 0): ${winning.map((m) => `heap ${m.heap + 1}: take ${m.take}, leaving ${heaps[m.heap]! - m.take}`).join('; ')}.` : 'There is no winning move: every move leaves the opponent an XOR that is not 0.',
    ],
    answer: xor ? `The XOR of the Grundy numbers is ${xor}, so the first player wins with best play.` : 'The XOR of the Grundy numbers is 0, so the second player wins with best play.',
  };
}
