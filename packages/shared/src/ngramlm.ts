/**
 * A bigram language model. Each training sentence gets a start mark and an end mark.
 *   P(w | h) = count(h w) / count(h)                      without smoothing
 *   P(w | h) = (count(h w) + k) / (count(h) + k·V)        with add-k smoothing
 * V counts the different training words, the end mark and one entry for unknown words; the start
 * mark is never predicted. A test sentence with n words has N = n + 1 predictions, because its end
 * is predicted too, and perplexity = (product of the probabilities)^(−1/N). Deterministic, no AI.
 */

export const NGRAMLM_LIMITS = { sentences: 8, words: 10, k: 10 } as const;
export const NGRAMLM_START = '<s>';
export const NGRAMLM_END = '</s>';
export const NGRAMLM_UNKNOWN = '<unk>';

export interface NgramLmInput {
  sentences: string[][];
  test: string[];
  /** 0 means no smoothing. */
  k: number;
}

export interface NgramLmFields {
  text: string;
  test: string;
  smooth: boolean;
  k: string;
}

export interface NgramLmStep {
  before: string;
  word: string;
  /** How often the pair and the first word (as a word with something after it) occur. */
  pair: number;
  times: number;
  p: number;
  /** The likeliest next words after `before`, best first, with the actual word always among them. */
  next: { word: string; p: number }[];
  note: string;
}

export interface NgramLmResult {
  input: NgramLmInput;
  /** Everything that can be predicted: words, end mark, unknown. */
  vocabulary: string[];
  steps: NgramLmStep[];
  unknown: string[];
  probability: number;
  /** Infinite when some probability is 0. */
  perplexity: number;
  answer: string;
}

const TEXT = 'the current flows\nthe voltage drops\nthe current drops\na voltage rises';
export const NGRAMLM_EXAMPLES: { label: string; fields: NgramLmFields }[] = [
  { label: 'Seen pairs', fields: { text: TEXT, test: 'the voltage rises', smooth: false, k: '1' } },
  { label: 'Unseen pair', fields: { text: TEXT, test: 'the voltage flows', smooth: false, k: '1' } },
  { label: 'Smoothed', fields: { text: TEXT, test: 'the voltage flows', smooth: true, k: '1' } },
];

export function fmtNgramLm(v: number): string {
  return Number.isFinite(v) ? String(Number(v.toPrecision(4))) : '∞';
}

const split = (s: string) => s.toLowerCase().replace(/[.,!?;:"]/g, ' ').split(/\s+/).filter(Boolean);

export function parseNgramLm(f: NgramLmFields): { values?: NgramLmInput; error?: string } {
  const L = NGRAMLM_LIMITS;
  const sentences = f.text.split(/\n+/).map(split).filter((s) => s.length);
  if (sentences.length < 1 || sentences.length > L.sentences) return { error: `Type 1 to ${L.sentences} training sentences, one on each line.` };
  const test = split(f.test);
  if (!test.length) return { error: 'Type a sentence to test.' };
  for (const [i, s] of [...sentences, test].entries()) {
    const which = i < sentences.length ? `Sentence ${i + 1}` : 'The test sentence';
    if (s.length > L.words) return { error: `${which} is too long; use at most ${L.words} words.` };
    const bad = s.find((w) => !/^[a-z0-9'’-]{1,14}$/.test(w));
    if (bad) return { error: `${which}: "${bad}" is not a word of up to 14 English letters or digits.` };
  }
  if (!f.smooth) return { values: { sentences, test, k: 0 } };
  const k = /^\d*\.?\d+$/.test(f.k.trim()) ? Number(f.k) : NaN;
  if (!(k > 0 && k <= L.k)) return { error: `k must be a number above 0 and up to ${L.k}.` };
  return { values: { sentences, test, k } };
}

/** Marks in words that a reader understands. */
export function ngramLmShow(w: string): string {
  return w === NGRAMLM_START ? '(start)' : w === NGRAMLM_END ? '(end)' : w === NGRAMLM_UNKNOWN ? '(unknown)' : w;
}

export function solveNgramLm(input: NgramLmInput): NgramLmResult {
  const { sentences, test, k } = input;
  const pairs = new Map<string, Map<string, number>>();
  for (const s of sentences) {
    const all = [NGRAMLM_START, ...s, NGRAMLM_END];
    for (let i = 1; i < all.length; i++) {
      const row = pairs.get(all[i - 1]!) ?? new Map<string, number>();
      row.set(all[i]!, (row.get(all[i]!) ?? 0) + 1);
      pairs.set(all[i - 1]!, row);
    }
  }
  const known = [...new Set(sentences.flat())];
  const vocabulary = [...known, NGRAMLM_END, NGRAMLM_UNKNOWN];
  const V = vocabulary.length;
  const unknown = [...new Set(test.filter((w) => !known.includes(w)))];
  const path = [NGRAMLM_START, ...test.map((w) => (known.includes(w) ? w : NGRAMLM_UNKNOWN)), NGRAMLM_END];
  const f = fmtNgramLm;
  const steps: NgramLmStep[] = [];
  let logs = 0;
  for (let i = 1; i < path.length; i++) {
    const [before, word] = [path[i - 1]!, path[i]!];
    const row = pairs.get(before);
    const times = [...(row?.values() ?? [])].reduce((a, b) => a + b, 0);
    const prob = (w: string) => (times + k * V > 0 ? ((row?.get(w) ?? 0) + k) / (times + k * V) : 0);
    const pair = row?.get(word) ?? 0;
    const p = prob(word);
    logs += Math.log(p);
    const ranked = vocabulary.map((w) => ({ word: w, p: prob(w) })).sort((a, b) => b.p - a.p);
    const next = ranked.slice(0, 5);
    if (!next.some((q) => q.word === word)) next[4 < next.length ? 4 : next.length] = ranked.find((q) => q.word === word)!;
    const [a, b] = [ngramLmShow(before), ngramLmShow(word)];
    const seen = times ? `${a} is followed by something ${times} time${times === 1 ? '' : 's'}, by ${b} ${pair} time${pair === 1 ? '' : 's'}.` : `${a} never occurs in the training text.`;
    const sum = k ? `(${pair} + ${f(k)}) / (${times} + ${f(k)} × ${V}) = ${f(p)}` : times ? `${pair} / ${times} = ${f(p)}` : 'nothing to count, so 0';
    steps.push({ before, word, pair, times, p, next, note: `${seen} P = ${sum}.` });
  }
  const perplexity = Math.exp(-logs / steps.length);
  const zero = steps.find((s) => s.p === 0);
  const answer = zero
    ? `The sentence gets probability 0, because ${ngramLmShow(zero.word)} never follows ${ngramLmShow(zero.before)} in the training text. Its perplexity is infinite.`
    : `Probability ${f(Math.exp(logs))}, perplexity ${f(perplexity)}: on average, as hard to guess as a choice among ${f(perplexity)} equally likely words.`;
  return { input, vocabulary, steps, unknown, probability: Math.exp(logs), perplexity, answer };
}
