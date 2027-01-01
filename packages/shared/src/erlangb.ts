/**
 * Erlang B: calls that find every line busy are lost. Offered traffic A = calls per hour × minutes
 * per call ÷ 60, in erlangs. B(0) = 1 and B(n) = A·B(n−1) ÷ (n + A·B(n−1)). Deterministic, no AI.
 */

export interface ErlangInput {
  /** Calls per hour. */
  calls: number;
  /** Mean length of a call in minutes. */
  minutes: number;
  lines: number;
  /** Largest share of lost calls wanted, in %. */
  target: number;
}

export interface ErlangResult {
  input: ErlangInput;
  offered: number;
  /** Blocking for 0, 1, 2 … lines. */
  curve: number[];
  blocking: number;
  carried: number;
  lostCalls: number;
  /** Mean share of the time that a line is busy. */
  use: number;
  /** Fewest lines that meet the target. */
  needed: number;
  /** Traffic that the last line adds. */
  lastLine: number;
  answer: string;
}

export const ERLANG_EXAMPLES: { label: string; calls: string; minutes: string; lines: string; target: string }[] = [
  { label: 'Small office', calls: '60', minutes: '3', lines: '5', target: '2' },
  { label: 'Cell with 15 channels', calls: '200', minutes: '3', lines: '15', target: '2' },
  { label: 'Two offices joined', calls: '120', minutes: '3', lines: '10', target: '2' },
];

export const ERLANG_MAX_LINES = 200;

export function fmtErlang(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  if (Math.abs(v) < 1e-4) return 'under 0.0001';
  return String(Number(v.toPrecision(4)));
}

export function erlangBlocking(offered: number, lines: number): number {
  let b = 1;
  for (let n = 1; n <= lines; n++) b = (offered * b) / (n + offered * b);
  return b;
}

export function parseErlang(t: { calls: string; minutes: string; lines: string; target: string }): { values?: ErlangInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [calls, minutes, lines, target] = [n(t.calls), n(t.minutes), n(t.lines), n(t.target)];
  if (!(calls > 0 && calls <= 5000)) return { error: 'Calls per hour is a number above 0 and up to 5000.' };
  if (!(minutes > 0 && minutes <= 120)) return { error: 'The mean length of a call is above 0 and up to 120 minutes.' };
  if (!(Number.isInteger(lines) && lines >= 1 && lines <= 150)) return { error: 'The number of lines is a whole number from 1 to 150.' };
  if (!(target >= 0.1 && target <= 50)) return { error: 'The target is from 0.1 to 50% of calls lost.' };
  if ((calls * minutes) / 60 > 150) return { error: 'Keep the traffic to 150 erlangs or less: calls per hour × minutes ÷ 60.' };
  return { values: { calls, minutes, lines, target } };
}

export function solveErlang(input: ErlangInput): ErlangResult {
  const { calls, minutes, lines, target } = input;
  const offered = (calls * minutes) / 60;
  const curve = [1];
  while (curve.length <= lines || curve.at(-1)! > target / 100) {
    const prev = curve.at(-1)!;
    curve.push((offered * prev) / (curve.length + offered * prev));
  }
  const blocking = curve[lines]!;
  const needed = curve.findIndex((b) => b <= target / 100);
  const f = fmtErlang;
  const carried = offered * (1 - blocking);
  const goal = needed === lines ? `That is the fewest lines for at most ${f(target)}%.` : needed < lines ? `${needed} line${needed === 1 ? '' : 's'} would be enough for at most ${f(target)}%.` : `For at most ${f(target)}% you need ${needed} lines.`;
  return {
    input,
    offered,
    curve,
    blocking,
    carried,
    lostCalls: calls * blocking,
    use: carried / lines,
    needed,
    lastLine: offered * (curve[lines - 1]! - blocking),
    answer: `${f(blocking * 100)}% of calls are lost with ${lines} line${lines === 1 ? '' : 's'}. ${goal}`,
  };
}
