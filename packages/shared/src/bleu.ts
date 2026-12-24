/**
 * BLEU, the standard automatic score for machine translation: clipped n-gram precisions against
 * one or more reference translations, their geometric mean, and a brevity penalty for output that
 * is too short. Unsmoothed, one sentence. Deterministic, no AI.
 */

export const BLEU_LIMITS = { maxWords: 20, maxRefs: 3 } as const;

export interface BleuInput {
  cand: string[];
  refs: string[][];
  /** Longest n-gram used, 1 to 4. */
  n: number;
}

export interface BleuGram {
  gram: string;
  count: number;
  /** The most times it appears in any single reference. */
  maxRef: number;
  clipped: number;
}

export interface BleuLevel {
  n: number;
  grams: BleuGram[];
  matched: number;
  total: number;
  precision: number;
  note: string;
}

export interface BleuResult {
  input: BleuInput;
  levels: BleuLevel[];
  /** Length of the reference closest in length to the candidate (the shorter one on a tie). */
  refLen: number;
  bp: number;
  geoMean: number;
  score: number;
  steps: string[];
  answer: string;
}

export function bleuShow(v: number): string {
  return String(Number(v.toPrecision(4)));
}

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];

export function parseBleu(cand: string, refs: string, n: number): { values?: BleuInput; error?: string } {
  const L = BLEU_LIMITS;
  const c = words(cand);
  if (!c.length) return { error: 'Type the machine’s translation.' };
  if (c.length > L.maxWords) return { error: `Use at most ${L.maxWords} words in the translation.` };
  const rs = refs.split('|').map(words);
  if (rs.some((r) => !r.length)) return { error: 'Type at least one reference; put | between two references.' };
  if (rs.length > L.maxRefs) return { error: `Use at most ${L.maxRefs} references.` };
  if (rs.some((r) => r.length > L.maxWords)) return { error: `Use at most ${L.maxWords} words in each reference.` };
  if (![1, 2, 3, 4].includes(n)) return { error: 'The longest n-gram is 1, 2, 3 or 4 words.' };
  if (c.length < n) return { error: `The translation needs at least ${n} words to have a ${n}-word sequence.` };
  return { values: { cand: c, refs: rs, n } };
}

function countGrams(ws: readonly string[], n: number): Map<string, number> {
  const m = new Map<string, number>();
  for (let i = 0; i + n <= ws.length; i++) {
    const g = ws.slice(i, i + n).join(' ');
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

export function solveBleu(input: BleuInput): BleuResult {
  const s = bleuShow;
  const { cand, refs, n: N } = input;
  const levels: BleuLevel[] = [];
  for (let n = 1; n <= N; n++) {
    const inRefs = refs.map((r) => countGrams(r, n));
    const grams = [...countGrams(cand, n)].map(([gram, count]) => {
      const maxRef = Math.max(...inRefs.map((m) => m.get(gram) ?? 0));
      return { gram, count, maxRef, clipped: Math.min(count, maxRef) };
    });
    const matched = grams.reduce((a, g) => a + g.clipped, 0);
    const total = cand.length - n + 1;
    const cut = grams.filter((g) => g.maxRef > 0 && g.count > g.maxRef);
    const note = `p${n} = ${matched}/${total} = ${s(matched / total)}.${cut.length ? ` Clipped: ${cut.map((g) => `“${g.gram}” appears ${g.count} times but counts ${g.maxRef}`).join('; ')}.` : ''}`;
    levels.push({ n, grams, matched, total, precision: matched / total, note });
  }
  const c = cand.length;
  const refLen = refs.map((r) => r.length).reduce((a, b) => (Math.abs(b - c) < Math.abs(a - c) || (Math.abs(b - c) === Math.abs(a - c) && b < a) ? b : a));
  const bp = c >= refLen ? 1 : Math.exp(1 - refLen / c);
  const zero = levels.find((l) => l.matched === 0);
  const geoMean = zero ? 0 : Math.exp(levels.reduce((a, l) => a + Math.log(l.precision), 0) / N);
  const score = bp * geoMean;
  const product = levels.map((l) => `${l.matched}/${l.total}`).join(' × ');
  return {
    input,
    levels,
    refLen,
    bp,
    geoMean,
    score,
    steps: [
      ...levels.map((l) => l.note),
      zero ? `p${zero.n} is 0, so the geometric mean is 0.` : N === 1 ? `With single words only, the mean is p1 = ${s(geoMean)}.` : `Geometric mean = (${product})^(1/${N}) = ${s(geoMean)}.`,
      c >= refLen ? `Brevity penalty: ${c} words against a reference of ${refLen}, not shorter, so BP = 1.` : `Brevity penalty: ${c} words against a reference of ${refLen}, so BP = e^(1 − ${refLen}/${c}) = ${s(bp)}.`,
      `BLEU-${N} = ${s(bp)} × ${s(geoMean)} = ${s(score)}.`,
    ],
    answer: `BLEU-${N} = ${s(score)}${zero ? `, because no ${zero.n === 1 ? 'word' : `${zero.n}-word sequence`} matches a reference` : ` (brevity penalty ${s(bp)}, mean precision ${s(geoMean)})`}.`,
  };
}
