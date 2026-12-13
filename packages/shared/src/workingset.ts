/**
 * Denning's working-set model of a process's locality.
 *   WS(t, Δ) = the distinct pages among the last Δ references up to and including time t.
 *   WSS(t) = |WS(t, Δ)|, the frames the process needs at time t.
 * Working-set replacement keeps exactly WS(t) in memory, so a reference at time t faults when its page
 * was not among the previous Δ references (it fell out of the window, or was never used).
 * If the total demand D = Σ WSS exceeds the frames available, the system thrashes.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const WORKING_SET_LIMITS = { maxRefs: 40, maxPage: 99, maxDelta: 20, maxFrames: 64 } as const;

export interface WorkingSetInput {
  refs: number[];
  delta: number;
  /** Time (1-based reference number) to look at. */
  t: number;
  /** Frames the process is given. */
  frames: number;
}

export interface WorkingSetResult {
  input: WorkingSetInput;
  /** WS(t) for every t = 1..n, each sorted ascending. */
  sets: number[][];
  sizes: number[];
  /** True where the reference at that time is a fault under working-set replacement. */
  faults: boolean[];
  faultCount: number;
  average: number;
  peak: number;
  /** First time the peak is reached (1-based). */
  peakAt: number;
  /** Times (1-based) when WSS is more than the frames given. */
  over: number[];
  /** WS at the chosen t. */
  set: number[];
  steps: string[];
  answer: string;
}

/** Distinct pages in refs[from..to] (inclusive, 0-based), sorted. */
function distinct(refs: number[], from: number, to: number): number[] {
  return [...new Set(refs.slice(Math.max(0, from), to + 1))].sort((a, b) => a - b);
}

export function workingSetText(pages: number[]): string {
  return pages.length ? `{${pages.join(', ')}}` : '{}';
}

export function parseWorkingSet(refsText: string, deltaText: string, tText: string, framesText: string): { values?: WorkingSetInput; error?: string } {
  const L = WORKING_SET_LIMITS;
  const parts = refsText.split(/[\s,]+/).filter((p) => p !== '');
  if (parts.length === 0) return { error: 'Type the page references, like "1 2 3 1 4".' };
  if (parts.length > L.maxRefs) return { error: 'Use at most 40 page references.' };
  const refs: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!/^\d+$/.test(p) || v > L.maxPage) return { error: `"${p}" is not a page number: use whole numbers from 0 to 99.` };
    refs.push(v);
  }
  const int = (s: string) => (/^\s*\d+\s*$/.test(s) ? Number(s) : NaN);
  const delta = int(deltaText);
  if (!(delta >= 1 && delta <= L.maxDelta)) return { error: 'The window Δ must be a whole number from 1 to 20 references.' };
  const t = int(tText);
  if (!(t >= 1 && t <= refs.length)) return { error: `The time t must be a whole number from 1 to ${refs.length} (one per reference).` };
  const frames = int(framesText);
  if (!(frames >= 1 && frames <= L.maxFrames)) return { error: 'The frames given must be a whole number from 1 to 64.' };
  return { values: { refs, delta, t, frames } };
}

export function solveWorkingSet(input: WorkingSetInput): WorkingSetResult {
  const { refs, delta, t, frames } = input;
  const n = refs.length;
  const sets = refs.map((_, i) => distinct(refs, i - delta + 1, i));
  const sizes = sets.map((s) => s.length);
  const faults = refs.map((p, i) => !refs.slice(Math.max(0, i - delta), i).includes(p));
  const faultCount = faults.filter(Boolean).length;
  const average = sizes.reduce((a, b) => a + b, 0) / n;
  const peak = Math.max(...sizes);
  const peakAt = sizes.indexOf(peak) + 1;
  const over = sizes.flatMap((sz, i) => (sz > frames ? [i + 1] : []));
  const set = sets[t - 1]!;
  const from = Math.max(1, t - delta + 1);
  const window = refs.slice(from - 1, t);
  const s = sig4;
  const steps = [
    `WS(${t}, ${delta}) looks at references ${from} to ${t}: ${window.join(' ')}${t < delta ? ` (only ${t} so far)` : ''}.`,
    `Distinct pages: ${workingSetText(set)}, so WSS(${t}) = ${set.length}.`,
    `Over all ${n} references the working-set size averages ${s(average)} and peaks at ${peak} (first at t = ${peakAt}).`,
    `Working-set replacement faults when a page was not used in the previous ${delta} references: ${faultCount} faults (at t = ${faults.flatMap((f, i) => (f ? [i + 1] : [])).join(', ')}).`,
    over.length
      ? `With ${frames} frames the working set does not fit at ${over.length} time${over.length === 1 ? '' : 's'} (t = ${over.join(', ')}): give more frames or suspend a process, or it thrashes.`
      : `With ${frames} frames the working set always fits (largest ${peak}).`,
  ];
  const answer = `WS(${t}) = ${workingSetText(set)}, WSS = ${set.length}. Peak ${peak}, average ${s(average)}, ${faultCount} faults with working-set replacement${over.length ? `; more than ${frames} frames needed at ${over.length} time${over.length === 1 ? '' : 's'}.` : `; ${frames} frames are always enough.`}`;
  return { input, sets, sizes, faults, faultCount, average, peak, peakAt, over, set, steps, answer };
}
