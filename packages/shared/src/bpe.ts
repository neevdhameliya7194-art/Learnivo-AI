/**
 * Byte-pair encoding: how a language model gets its tokens. Start from single letters, join the
 * pair of neighbours that is seen most often, and repeat; then split a new word with the same
 * joins in the same order. Deterministic, no AI.
 */
export interface BpeInput {
  words: { word: string; count: number }[];
  merges: number;
  word: string;
}

export interface BpeMerge {
  left: string;
  right: string;
  count: number;
  /** Other pairs that were seen just as often. */
  ties: number;
}

export interface BpeFrame {
  /** Every training word in its present pieces. */
  splits: string[][];
  /** The new word in its present pieces. */
  tokens: string[];
  note: string;
}

export interface BpeResult {
  input: BpeInput;
  merges: BpeMerge[];
  /** Frame 0 is the start in single letters; frame i is the state after merge i. */
  frames: BpeFrame[];
  tokens: { text: string; known: boolean }[];
  /** Single letters and the end mark seen in training. */
  letters: string[];
  /** Pieces in the whole training text, before and after. */
  before: number;
  after: number;
  lines: string[];
  answer: string;
}

export const BPE_LIMITS = { words: 10, letters: 12, count: 99, merges: 20 } as const;
/** The mark for the end of a word. */
export const BPE_END = '_';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function parseBpe(f: { text: string; merges: string; word: string }): { values?: BpeInput; error?: string } {
  const words: BpeInput['words'] = [];
  for (const part of f.text.toLowerCase().split(/[\s,]+/).filter(Boolean)) {
    const m = /^([a-z]+)(?:[*×](\d+))?$/.exec(part);
    if (!m) return { error: `“${part}” is not clear. Write words of the letters a to z, such as low or low*5.` };
    const [word, count] = [m[1]!, m[2] === undefined ? 1 : Number(m[2])];
    if (word.length > BPE_LIMITS.letters) return { error: `“${word}” is too long. Use words of at most ${BPE_LIMITS.letters} letters.` };
    if (count < 1 || count > BPE_LIMITS.count) return { error: `The count of “${word}” must be 1 to ${BPE_LIMITS.count}.` };
    const old = words.find((w) => w.word === word);
    if (old) old.count += count;
    else words.push({ word, count });
  }
  if (!words.length) return { error: 'Type some words to learn from.' };
  if (words.length > BPE_LIMITS.words) return { error: `Use at most ${BPE_LIMITS.words} different words.` };
  const merges = Number(f.merges.trim() || NaN);
  if (!Number.isInteger(merges) || merges < 0 || merges > BPE_LIMITS.merges) return { error: `The number of merges must be a whole number from 0 to ${BPE_LIMITS.merges}.` };
  const word = f.word.trim().toLowerCase();
  if (!/^[a-z]+$/.test(word)) return { error: 'The word to split must be one word of the letters a to z.' };
  if (word.length > BPE_LIMITS.letters) return { error: `Split a word of at most ${BPE_LIMITS.letters} letters.` };
  return { values: { words, merges, word } };
}

/** Joins every left + right in a row of pieces, from left to right. */
function join(pieces: string[], left: string, right: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < pieces.length; i++) {
    if (pieces[i] === left && pieces[i + 1] === right) {
      out.push(left + right);
      i++;
    } else out.push(pieces[i]!);
  }
  return out;
}

export function solveBpe(input: BpeInput): BpeResult {
  const start = (word: string) => [...word, BPE_END];
  let splits = input.words.map((w) => start(w.word));
  let tokens = start(input.word);
  const letters = [...new Set(splits.flat())];
  const size = (rows: string[][]) => rows.reduce((a, row, i) => a + row.length * input.words[i]!.count, 0);
  const before = size(splits);
  const merges: BpeMerge[] = [];
  const frames: BpeFrame[] = [{ splits, tokens, note: `Start: every word in single letters, with ${BPE_END} for the end of a word. That is ${plural(before, 'piece')} in all.` }];
  let ended = false;
  while (merges.length < input.merges) {
    // Pairs in the order in which they are first seen, so the first of equal counts wins.
    const pairs = new Map<string, BpeMerge>();
    splits.forEach((row, w) => {
      for (let i = 0; i + 1 < row.length; i++) {
        const key = `${row[i]} ${row[i + 1]}`;
        const p = pairs.get(key) ?? { left: row[i]!, right: row[i + 1]!, count: 0, ties: 0 };
        p.count += input.words[w]!.count;
        pairs.set(key, p);
      }
    });
    const all = [...pairs.values()];
    const count = Math.max(0, ...all.map((p) => p.count));
    if (count < 2) {
      ended = true;
      break;
    }
    const equal = all.filter((p) => p.count === count);
    const best = { ...equal[0]!, ties: equal.length - 1 };
    merges.push(best);
    splits = splits.map((row) => join(row, best.left, best.right));
    const next = join(tokens, best.left, best.right);
    const used = next.length < tokens.length;
    tokens = next;
    frames.push({
      splits,
      tokens,
      note: `Merge ${merges.length}: ${best.left} and ${best.right} stand side by side ${count} times${best.ties ? `, as often as ${plural(best.ties, 'other pair')}, and come first` : ', more than any other pair'}. The new token is ${best.left}${best.right}.${used ? ` It is used in “${input.word}”.` : ''}`,
    });
  }
  const after = size(splits);
  const known = tokens.map((text) => ({ text, known: text.length > 1 || letters.includes(text) }));
  const strange = known.filter((t) => !t.known).map((t) => t.text);
  const n = merges.length;
  return {
    input,
    merges,
    frames,
    tokens: known,
    letters,
    before,
    after,
    lines: [
      `Letters to start from: ${letters.join(' ')}. That is ${plural(letters.length, 'token')}.`,
      n ? `Joined, in this order: ${merges.map((m, i) => `${i + 1}. ${m.left} + ${m.right} (${m.count})`).join(', ')}.` : 'Nothing was joined.',
      ...(ended ? [`It stops after ${plural(n, 'merge')}, because no pair is seen twice any more.`] : []),
      `Vocabulary: ${letters.length} + ${n} = ${plural(letters.length + n, 'token')}.`,
      `The training text shrinks from ${plural(before, 'piece')} to ${after}. That is ${Number((before / after).toPrecision(3))} times shorter.`,
      ...(strange.length ? [`${[...new Set(strange)].join(', ')} never came up in training, so this tokeniser has no token for it.`] : []),
    ],
    answer: `“${input.word}” becomes ${plural(tokens.length, 'token')}: ${tokens.join(' | ')}`,
  };
}
