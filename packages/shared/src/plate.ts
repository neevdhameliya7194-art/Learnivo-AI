/**
 * Laplace's equation on a square plate with a fixed temperature on each side: the plate becomes a
 * grid, each inner point is the average of its four neighbours, and Gauss–Seidel sweeps (with
 * optional over-relaxation) repeat until nothing changes. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface PlateGridInput {
  top: number;
  right: number;
  bottom: number;
  left: number;
  /** Squares along each side, so there are (n − 1)² unknown points. */
  n: number;
  /** Relaxation factor: 1 is plain Gauss–Seidel. */
  w: number;
  /** Starting guess for every inner point. */
  start: number;
}

export interface PlateGridResult {
  input: PlateGridInput;
  /** The inner points after each sweep, row by row from the top; frame 0 is the guess. */
  frames: number[][][];
  /** Largest change made by each sweep; entry 0 is not used. */
  change: number[];
  sweeps: number;
  /** Factor that needs the fewest sweeps for this grid in theory. */
  best: number;
  sweepsPlain: number;
  sweepsBest: number;
  lines: string[];
  answer: string;
}

/** A sweep that changes every point by less than this ends the run. */
export const PLATE_TOLERANCE = 0.0001;
const MAX_SWEEPS = 3000;
const s4 = showPlate;

export function parsePlateGrid(f: { top: string; right: string; bottom: string; left: string; n: string; w: string; start: string }): { values?: PlateGridInput; error?: string } {
  const num = (t: string) => Number(t.trim().replace('−', '-') || NaN);
  const [top, right, bottom, left, n, w, start] = [f.top, f.right, f.bottom, f.left, f.n, f.w, f.start].map(num) as [number, number, number, number, number, number, number];
  if (![top, right, bottom, left].every((t) => Math.abs(t) <= 1000)) return { error: 'Each side needs a temperature from −1000 to 1000.' };
  if (!(Number.isInteger(n) && n >= 2 && n <= 10)) return { error: 'The number of squares along a side must be a whole number from 2 to 10.' };
  if (!(w >= 0.1 && w <= 1.95)) return { error: 'The relaxation factor must be 0.1 to 1.95. Use 1 for plain Gauss–Seidel. At 2 and above it never settles.' };
  if (!(Math.abs(start) <= 1000)) return { error: 'The starting guess must be from −1000 to 1000.' };
  return { values: { top, right, bottom, left, n, w, start } };
}

function relax({ top, right, bottom, left, n, start }: PlateGridInput, w: number): { frames: number[][][]; change: number[] } {
  const m = n - 1;
  let u = Array.from({ length: m }, () => Array<number>(m).fill(start));
  const frames = [u];
  const change = [0];
  while (frames.length <= MAX_SWEEPS) {
    u = u.map((row) => [...row]);
    let most = 0;
    for (let i = 0; i < m; i++)
      for (let j = 0; j < m; j++) {
        const mean = ((u[i - 1]?.[j] ?? top) + (u[i + 1]?.[j] ?? bottom) + (u[i]![j - 1] ?? left) + (u[i]![j + 1] ?? right)) / 4;
        const step = w * (mean - u[i]![j]!);
        u[i]![j]! += step;
        most = Math.max(most, Math.abs(step));
      }
    frames.push(u);
    change.push(most);
    if (most < PLATE_TOLERANCE) break;
  }
  return { frames, change };
}

export function solvePlateGrid(input: PlateGridInput): PlateGridResult {
  const { top, right, bottom, left, n, w } = input;
  const { frames, change } = relax(input, w);
  const sweeps = frames.length - 1;
  const best = 2 / (1 + Math.sin(Math.PI / n));
  const sweepsPlain = relax(input, 1).frames.length - 1;
  const sweepsBest = relax(input, best).frames.length - 1;
  const u = frames.at(-1)!;
  const m = n - 1;
  const near = { up: top, down: u[1]?.[0] ?? bottom, left, right: u[0]![1] ?? right };
  const mean = (top + right + bottom + left) / 4;
  const flat = u.flat();
  const centre = n % 2 === 0 ? u[n / 2 - 1]![n / 2 - 1]! : null;
  const lines = [
    `The grid has ${m} × ${m} = ${m * m} unknown point${m > 1 ? 's' : ''}. Each one is the average of the points above, below, left and right of it.`,
    `Check the top left point: (${s4(near.up)} + ${s4(near.down)} + ${s4(near.left)} + ${s4(near.right)}) ÷ 4 = ${s4((near.up + near.down + near.left + near.right) / 4)}, and the grid holds ${s4(u[0]![0]!)}.`,
    `${sweeps} sweep${sweeps === 1 ? '' : 's'} with factor ${s4(w)} brought the largest change below ${PLATE_TOLERANCE}.`,
    m > 1 ? `Plain Gauss–Seidel (factor 1) takes ${sweepsPlain}. The best factor in theory is 2 ÷ (1 + sin(π/${n})) = ${s4(best)}, and it takes ${sweepsBest}.` : 'With one unknown point there is nothing to speed up.',
    `No inner point is hotter than the hottest side or colder than the coldest: they run from ${s4(Math.min(...flat))} to ${s4(Math.max(...flat))}.`,
    ...(centre === null ? [] : [`The centre is the average of the four sides, whatever the grid: (${s4(top)} + ${s4(right)} + ${s4(bottom)} + ${s4(left)}) ÷ 4 = ${s4(mean)}.`]),
  ];
  return {
    input,
    frames,
    change,
    sweeps,
    best,
    sweepsPlain,
    sweepsBest,
    lines,
    answer: `The plate settles after ${sweeps} sweep${sweeps === 1 ? '' : 's'}. ${centre === null ? `The top left point is at ${s4(u[0]![0]!)}` : `The centre is at ${s4(centre)}`} and the inner points run from ${s4(Math.min(...flat))} to ${s4(Math.max(...flat))}.`,
  };
}

/** What a sweep did, in words. */
export function plateNote(r: PlateGridResult, k: number): string {
  const { top, bottom, left, right, w, start } = r.input;
  if (!k) return `Every inner point starts at the guess, ${s4(start)}. The sides never change.`;
  const [was, now] = [r.frames[k - 1]!, r.frames[k]!];
  const four = [top, was[1]?.[0] ?? bottom, left, was[0]![1] ?? right];
  const mean = four.reduce((a, b) => a + b) / 4;
  const sum = `(${four.map(s4).join(' + ')}) ÷ 4 = ${s4(mean)}`;
  const first = w === 1 ? `Top left point: ${sum}.` : `Top left point: the average is ${sum}, and the point goes ${s4(w)} times the way from ${s4(was[0]![0]!)}, to ${s4(now[0]![0]!)}.`;
  return `Sweep ${k}. ${first} The largest change anywhere was ${s4(r.change[k]!)}.${k === r.sweeps ? ` That is below ${PLATE_TOLERANCE}, so stop.` : ''}`;
}
