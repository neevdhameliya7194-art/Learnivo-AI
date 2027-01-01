/**
 * I/O buffering: a device reads blocks one after another and a process works on each.
 * Without a buffer the device writes straight into the process, which waits (T, then C).
 * With k buffers the device fills a free one while the process works; the process first copies
 * the block out (M), which empties the buffer. For equal blocks, time per block is T + C,
 * max(T, C) + M with one buffer, and max(T, C + M) with two or more. Deterministic, no AI.
 */

export interface IoBufInput {
  /** Device time for one block, and copy time out of a buffer. */
  read: number;
  copy: number;
  /** Work on each block. */
  work: number[];
  buffers: number;
}

export interface IoBufBlock {
  readFrom: number;
  readTo: number;
  /** Equal when there is no buffer. */
  copyFrom: number;
  copyTo: number;
  workTo: number;
  /** Time the process waited for this block. */
  waited: number;
}

export interface IoBufRun {
  buffers: number;
  blocks: IoBufBlock[];
  total: number;
  waited: number;
}

export interface IoBufResult {
  input: IoBufInput;
  run: IoBufRun;
  /** 0 to 4 buffers. */
  runs: IoBufRun[];
  /** Time per block in the long run when every block needs the same work. */
  steady: { rule: string; value: number } | null;
  answer: string;
}

export const IOBUF_EXAMPLES: { label: string; read: string; copy: string; work: string; buffers: string }[] = [
  { label: 'One buffer', read: '10', copy: '1', work: '8 8 8 8 8 8', buffers: '1' },
  { label: 'Double buffer', read: '10', copy: '1', work: '8 8 8 8 8 8', buffers: '2' },
  { label: 'Uneven work', read: '10', copy: '1', work: '2 2 2 25 2 2 25 2', buffers: '3' },
  { label: 'No buffer', read: '10', copy: '1', work: '8 8 8 8 8 8', buffers: '0' },
];

export const IOBUF_NAMES = ['no buffer', 'a single buffer', 'a double buffer', 'a circular buffer of 3', 'a circular buffer of 4'];

export function fmtIoBuf(v: number): string {
  return String(Number(v.toPrecision(6)));
}

export function parseIoBuf(t: { read: string; copy: string; work: string; buffers: string }): { values?: IoBufInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d?|\.\d)$/.test(s.trim()) ? Number(s) : NaN);
  const [read, copy] = [n(t.read), n(t.copy)];
  if (!(read > 0 && read <= 100)) return { error: 'The time to read a block is above 0 and up to 100 ms, with at most one decimal.' };
  if (!(copy >= 0 && copy <= 50)) return { error: 'The copy time is from 0 to 50 ms, with at most one decimal.' };
  const work = t.work.trim().split(/[\s,]+/).filter(Boolean).map(n);
  if (work.length < 2 || work.length > 10) return { error: 'Give the work time of 2 to 10 blocks, with spaces between them.' };
  if (!work.every((w) => w >= 0 && w <= 100)) return { error: 'Each work time is from 0 to 100 ms, with at most one decimal.' };
  if (!/^[0-4]$/.test(t.buffers.trim())) return { error: 'The number of buffers is from 0 to 4.' };
  return { values: { read, copy, work, buffers: Number(t.buffers) } };
}

function runWith({ read, copy, work }: IoBufInput, buffers: number): IoBufRun {
  const blocks: IoBufBlock[] = [];
  work.forEach((w, i) => {
    const prev = blocks[i - 1];
    const idleFrom = prev?.workTo ?? 0;
    // The device needs to be free, and so does the place where the block goes.
    const place = buffers === 0 ? idleFrom : (blocks[i - buffers]?.copyTo ?? 0);
    const readFrom = Math.max(prev?.readTo ?? 0, place);
    const readTo = readFrom + read;
    const copyFrom = Math.max(readTo, idleFrom);
    const copyTo = copyFrom + (buffers === 0 ? 0 : copy);
    blocks.push({ readFrom, readTo, copyFrom, copyTo, workTo: copyTo + w, waited: copyFrom - idleFrom });
  });
  return { buffers, blocks, total: blocks.at(-1)!.workTo, waited: blocks.reduce((s, b) => s + b.waited, 0) };
}

export function solveIoBuf(input: IoBufInput): IoBufResult {
  const { read: T, copy: M, work, buffers } = input;
  const runs = [0, 1, 2, 3, 4].map((k) => runWith(input, k));
  const run = runs[buffers]!;
  const f = fmtIoBuf;
  const C = work[0]!;
  const steady = !work.every((w) => w === C)
    ? null
    : buffers === 0
      ? { rule: `T + C = ${f(T)} + ${f(C)}`, value: T + C }
      : buffers === 1
        ? { rule: `max(T, C) + M = max(${f(T)}, ${f(C)}) + ${f(M)}`, value: Math.max(T, C) + M }
        : { rule: `max(T, C + M) = max(${f(T)}, ${f(C + M)})`, value: Math.max(T, C + M) };
  const none = runs[0]!.total;
  const diff = none - run.total;
  const against = buffers === 0 ? '' : diff > 1e-9 ? ` That is ${f(diff)} ms less than without a buffer.` : diff < -1e-9 ? ` That is ${f(-diff)} ms more than without a buffer, because of the copying.` : ' That is no better than without a buffer.';
  return { input, run, runs, steady, answer: `${work.length} blocks take ${f(run.total)} ms with ${IOBUF_NAMES[buffers]}; the process waits for ${f(run.waited)} ms of it.${against}` };
}
