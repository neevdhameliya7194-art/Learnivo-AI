/**
 * Halstead software science metrics from the four basic counts of a program: distinct and
 * total operators and operands. Vocabulary, length, estimated length, volume, difficulty,
 * level, effort, time and delivered bugs. Deterministic, no AI.
 */

export interface HalsteadInput {
  /** Distinct operators. */
  n1: number;
  /** Distinct operands. */
  n2: number;
  /** Total operator uses. */
  bigN1: number;
  /** Total operand uses. */
  bigN2: number;
}

export type HalsteadLineId = 'vocab' | 'length' | 'est' | 'volume' | 'difficulty' | 'level' | 'effort' | 'time' | 'bugs';

export interface HalsteadResult {
  input: HalsteadInput;
  vocabulary: number;
  length: number;
  estLength: number;
  volume: number;
  difficulty: number;
  level: number;
  effort: number;
  /** Seconds, with the Stroud number 18. */
  time: number;
  bugs: number;
  answer: string;
  lines: { id: HalsteadLineId; text: string }[];
}

/** Whole numbers with thousands separators from 1,000 up, otherwise four significant figures. */
export const showHalstead = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  const text = Math.abs(x) >= 1000 ? Math.round(Math.abs(x)).toLocaleString('en-US') : String(Number(Math.abs(x).toPrecision(4)));
  return x < 0 ? `−${text}` : text;
};

const MAX = 1_000_000;

export function parseHalstead(n1Text: string, n2Text: string, bigN1Text: string, bigN2Text: string): { values?: HalsteadInput; error?: string } {
  const read = (text: string, name: string, missing: string): number | string => {
    const t = text.trim().replace(/,/g, '');
    if (t === '') return missing;
    if (!/^\d+$/.test(t)) return `${name}: "${text.trim()}" is not a whole number.`;
    const v = Number(t);
    return v > MAX ? `${name} is too large: use 1,000,000 or less.` : v;
  };
  const n1 = read(n1Text, 'n1', 'Type the number of distinct operators, n1.');
  if (typeof n1 === 'string') return { error: n1 };
  const n2 = read(n2Text, 'n2', 'Type the number of distinct operands, n2.');
  if (typeof n2 === 'string') return { error: n2 };
  const bigN1 = read(bigN1Text, 'N1', 'Type the total number of operators, N1.');
  if (typeof bigN1 === 'string') return { error: bigN1 };
  const bigN2 = read(bigN2Text, 'N2', 'Type the total number of operands, N2.');
  if (typeof bigN2 === 'string') return { error: bigN2 };
  if (n1 < 1) return { error: 'A program has at least 1 distinct operator (n1 ≥ 1).' };
  if (n2 < 1) return { error: 'A program has at least 1 distinct operand (n2 ≥ 1).' };
  if (bigN1 < n1) return { error: 'N1 cannot be less than n1: each distinct operator is used at least once.' };
  if (bigN2 < n2) return { error: 'N2 cannot be less than n2: each distinct operand is used at least once.' };
  return { values: { n1, n2, bigN1, bigN2 } };
}

const lg = (x: number) => Math.log2(x);

export function solveHalstead(input: HalsteadInput): HalsteadResult {
  const { n1, n2, bigN1, bigN2 } = input;
  const s = showHalstead;
  const w = (x: number) => x.toLocaleString('en-US');
  const vocabulary = n1 + n2;
  const length = bigN1 + bigN2;
  const estLength = n1 * lg(n1) + n2 * lg(n2);
  const volume = length * lg(vocabulary);
  const difficulty = (n1 / 2) * (bigN2 / n2);
  const level = 1 / difficulty;
  const effort = difficulty * volume;
  const time = effort / 18;
  const bugs = volume / 3000;
  const ratio = estLength / length;
  const timeText = time >= 3600 ? `${s(time / 3600)} hours` : time >= 60 ? `${s(time / 60)} minutes` : `${s(time)} seconds`;
  const lines: HalsteadResult['lines'] = [
    { id: 'vocab', text: `Vocabulary: n = n1 + n2 = ${w(n1)} + ${w(n2)} = ${w(vocabulary)}` },
    { id: 'length', text: `Length: N = N1 + N2 = ${w(bigN1)} + ${w(bigN2)} = ${w(length)}` },
    {
      id: 'est',
      text: `Estimated length: N̂ = n1 log₂ n1 + n2 log₂ n2 = ${w(n1)} × ${s(lg(n1))} + ${w(n2)} × ${s(lg(n2))} = ${s(estLength)}, which is ${s(ratio * 100)}% of the real length.`,
    },
    { id: 'volume', text: `Volume: V = N log₂ n = ${w(length)} × log₂ ${w(vocabulary)} = ${w(length)} × ${s(lg(vocabulary))} = ${s(volume)} bits` },
    { id: 'difficulty', text: `Difficulty: D = (n1/2) × (N2/n2) = (${w(n1)}/2) × (${w(bigN2)}/${w(n2)}) = ${s(difficulty)}` },
    { id: 'level', text: `Program level: L = 1/D = ${s(level)}` },
    { id: 'effort', text: `Effort: E = D × V = ${s(difficulty)} × ${s(volume)} = ${s(effort)} elementary mental discriminations` },
    { id: 'time', text: `Time to program: T = E/18 = ${s(time)} seconds${time >= 60 ? `, about ${timeText}` : ''}` },
    { id: 'bugs', text: `Delivered bugs: B = V/3000 = ${s(bugs)}` },
  ];
  return {
    input,
    vocabulary,
    length,
    estLength,
    volume,
    difficulty,
    level,
    effort,
    time,
    bugs,
    answer: `V = ${s(volume)} bits, D = ${s(difficulty)}, E = ${s(effort)}`,
    lines,
  };
}
