/**
 * Continued fractions: the terms of a fraction, a decimal or a square root, the convergents and
 * how close they come, the repeating block of √N and the smallest solution of x² − Ny² = 1.
 * Whole-number arithmetic throughout (BigInt), so nothing is rounded. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export type ContFracInput = { kind: 'ratio'; p: bigint; q: bigint } | { kind: 'root'; n: number };

export interface Convergent {
  a: bigint;
  p: bigint;
  q: bigint;
  /** Convergent − number, as a plain number: its sign shows the side. */
  error: number;
}

export interface ContFracResult {
  input: ContFracInput;
  value: number;
  /** The terms shown: all of them for a fraction, the first ones for a square root. */
  steps: Convergent[];
  /** Repeating block of a square root. */
  period: bigint[];
  pell: { x: bigint; y: bigint } | null;
  lines: string[];
  answer: string;
}

/** The size of an error; the display helper would round the tiniest ones to 0. */
export const contFracGap = (e: number) => (Math.abs(e) < 1e-12 ? 'less than 10⁻¹²' : showPlate(Math.abs(e)));
const SHOWN = 10;

export function parseContFrac(text: string): { values?: ContFracInput; error?: string } {
  const t = text.trim().toLowerCase().replace(/\s+/g, '');
  const root = /^(?:√|sqrt)\(?(\d{1,6})\)?$/.exec(t);
  if (root) {
    const n = Number(root[1]);
    if (n < 2 || n > 999) return { error: 'The number under the root must be 2 to 999.' };
    if (Number.isInteger(Math.sqrt(n))) return { error: `√${n} is the whole number ${Math.sqrt(n)}. Choose a number that is not a square.` };
    return { values: { kind: 'root', n } };
  }
  const ratio = /^(\d+)\/(\d+)$/.exec(t);
  const dec = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!ratio && !dec) return { error: 'Type a fraction such as 355/113, a decimal such as 3.1416, or a root such as √7 or sqrt 7.' };
  let [p, q] = ratio ? [BigInt(ratio[1]!), BigInt(ratio[2]!)] : [BigInt(dec![1]! + (dec![2] ?? '')), 10n ** BigInt((dec![2] ?? '').length)];
  if (q === 0n) return { error: 'The number under the line cannot be 0.' };
  if (p === 0n) return { error: 'The number must be larger than 0.' };
  let [a, b] = [p, q];
  while (b) [a, b] = [b, a % b];
  [p, q] = [p / a, q / a];
  if (p > 10n ** 9n || q > 10n ** 9n) return { error: 'Use at most 9 digits above and below the line.' };
  return { values: { kind: 'ratio', p, q } };
}

/** Terms of √n: the whole part, then one repeating block. */
export function rootTerms(n: number): { first: bigint; period: bigint[] } {
  const a0 = Math.floor(Math.sqrt(n));
  let [m, d, a] = [0, 1, a0];
  const period: bigint[] = [];
  do {
    m = d * a - m;
    d = (n - m * m) / d;
    a = Math.floor((a0 + m) / d);
    period.push(BigInt(a));
  } while (a !== 2 * a0);
  return { first: BigInt(a0), period };
}

function convergents(terms: bigint[]): { a: bigint; p: bigint; q: bigint }[] {
  let [p0, q0, p1, q1] = [0n, 1n, 1n, 0n];
  return terms.map((a) => {
    [p0, q0, p1, q1] = [p1, q1, a * p1 + p0, a * q1 + q0];
    return { a, p: p1, q: q1 };
  });
}

export function solveContFrac(input: ContFracInput): ContFracResult {
  let terms: bigint[] = [];
  let period: bigint[] = [];
  let pell: { x: bigint; y: bigint } | null = null;
  let value: number;
  let error: (p: bigint, q: bigint) => number;
  const lines: string[] = [];
  if (input.kind === 'ratio') {
    const { p, q } = input;
    value = Number(p) / Number(q);
    error = (a, b) => Number(a * q - p * b) / (Number(b) * Number(q));
    let [a, b] = [p, q];
    const divisions: string[] = [];
    while (b) {
      terms.push(a / b);
      divisions.push(`${a} = ${a / b} × ${b} + ${a % b}`);
      [a, b] = [b, a % b];
    }
    lines.push(`Divide again and again, as in Euclid’s algorithm: ${divisions.slice(0, 6).join('; ')}${divisions.length > 6 ? '; and so on' : ''}. The quotients are the terms.`);
  } else {
    const { n } = input;
    const block = rootTerms(n);
    period = block.period;
    value = Math.sqrt(n);
    // p/q − √n = (p² − nq²) ÷ (q²(p/q + √n)), which keeps its accuracy when the two nearly agree.
    error = (p, q) => Number(p * p - BigInt(n) * q * q) / (Number(q) * (Number(p) + Number(q) * Math.sqrt(n)));
    const len = period.length;
    // x² − ny² = 1 is met just before the last term of the first block (even length) or the second (odd).
    const need = len % 2 ? 2 * len : len;
    const all = convergents([block.first, ...Array.from({ length: need - 1 }, (_, i) => period[i % len]!)]);
    const end = all.at(-1)!;
    pell = { x: end.p, y: end.q };
    terms = [block.first, ...Array.from({ length: SHOWN - 1 }, (_, i) => period[i % len]!)];
    lines.push(`Take off the whole part, turn the rest upside down, and repeat: the terms of √${n} start with ${block.first} and then repeat ${period.slice(0, 16).join(', ')}${len > 16 ? ', …' : ''}, a block of ${len}.`);
  }
  const steps = convergents(terms).map((x) => ({ ...x, error: error(x.p, x.q) }));
  const k = Math.min(steps.length - 1, 2);
  if (k >= 1) {
    const [a, b, x] = [steps[k - 2], steps[k - 1]!, steps[k]!];
    lines.push(`Each convergent uses the two before it. For example ${x.p}/${x.q}: top ${x.a} × ${b.p} + ${a ? a.p : 1} = ${x.p}, bottom ${x.a} × ${b.q} + ${a ? a.q : 0} = ${x.q}.`);
    const cross = x.p * b.q - b.p * x.q;
    lines.push(`Neighbours always differ by one part: ${x.p} × ${b.q} − ${b.p} × ${x.q} = ${cross < 0n ? '−1' : '1'}, so every convergent is in lowest terms.`);
  } else lines.push('This is a whole number, so there is only one term.');
  const near = steps.filter((x) => x.error !== 0);
  if (near.length > 1) {
    const x = near[Math.min(near.length - 1, 3)]!;
    lines.push(`The convergents fall below and above the number in turn. ${x.p}/${x.q} is off by ${contFracGap(x.error)}, and no fraction with a smaller bottom comes closer.`);
  }
  if (input.kind === 'root') lines.push(`Smallest whole numbers with x² − ${input.n}y² = 1: x = ${pell!.x}, y = ${pell!.y}. They come from the convergent just before the last term of the ${period.length % 2 ? 'second block, because the block length is odd' : 'first block, because the block length is even'}.`);
  const list = `[${terms[0]}${terms.length > 1 ? `; ${terms.slice(1).join(', ')}` : ''}${input.kind === 'root' ? ', …' : ''}]`;
  return {
    input,
    value,
    steps,
    period,
    pell,
    lines,
    answer: input.kind === 'ratio' ? `${input.p}/${input.q} = ${list}.` : `√${input.n} = ${list}. The block ${period.length > 12 ? `of ${period.length} terms` : period.join(', ')} repeats for ever.`,
  };
}

/** One step in words. */
export function contFracNote(r: ContFracResult, k: number): string {
  const x = r.steps[k]!;
  const squares = x.a === 1n ? '1 square fits' : `${x.a} squares fit`;
  const how = k ? `Term ${k} is ${x.a}: ${squares} into the strip that was left.` : `The whole part is ${x.a}: ${x.a ? `${squares}${x.a === 1n ? '' : ' side by side'}` : 'not even one square fits, so the next term cuts across'}.`;
  return `${how} Stopping here gives ${x.p}/${x.q}${x.error === 0 ? ', which is exact.' : `, too ${x.error > 0 ? 'large' : 'small'} by ${contFracGap(x.error)}.`}`;
}
