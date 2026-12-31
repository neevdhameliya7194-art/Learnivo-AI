/**
 * How good is the order of a list of search results or recommendations?
 *   precision@k = relevant in the top k ÷ k,   recall@k = relevant in the top k ÷ all relevant,
 *   reciprocal rank = 1 ÷ place of the first relevant result,
 *   average precision = mean of precision@i over the places i of the relevant results,
 *   DCG@k = Σ gain ÷ log₂(place + 1),   nDCG@k = DCG@k ÷ DCG@k of the best possible order.
 * A grade of 0 means "not relevant"; the gain is the grade itself or 2^grade − 1.
 * Deterministic, no AI.
 */

export const RANKMET_LIMITS = { results: 10, grade: 4 } as const;

export type RankGain = 'linear' | 'power';

export interface RankMetInput {
  /** Grades in the order shown to the user. */
  grades: number[];
  k: number;
  gain: RankGain;
}

export interface RankMetRow {
  place: number;
  grade: number;
  /** Precision when the list is cut here. */
  precision: number;
  gain: number;
  discount: number;
  /** gain × discount, 0 below place k. */
  part: number;
  /** Grade and contribution at this place in the best order. */
  idealGrade: number;
  idealPart: number;
}

export interface RankMetResult {
  input: RankMetInput;
  rows: RankMetRow[];
  relevant: number;
  precision: number;
  recall: number;
  reciprocal: number;
  averagePrecision: number;
  dcg: number;
  ideal: number;
  ndcg: number;
  /** The exchange of two results that raises nDCG@k most, or null when the order is already best. */
  swap: { a: number; b: number; ndcg: number } | null;
  answer: string;
}

export interface RankMetFields {
  grades: string;
  k: string;
  gain: RankGain;
}

export const RANKMET_EXAMPLES: { label: string; fields: RankMetFields }[] = [
  { label: 'Mostly right', fields: { grades: '3 2 0 1 0 2', k: '5', gain: 'power' } },
  { label: 'Best result last', fields: { grades: '0 1 0 1 3', k: '5', gain: 'power' } },
  { label: 'Yes or no', fields: { grades: '1 0 1 0 0 1 0 0', k: '3', gain: 'linear' } },
  { label: 'Perfect order', fields: { grades: '3 3 2 1 0 0', k: '4', gain: 'power' } },
];

/** Four significant figures. */
export function fmtRankMet(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseRankMet(f: RankMetFields): { values?: RankMetInput; error?: string } {
  const words = f.grades.split(/[\s,;]+/).filter(Boolean);
  if (words.length < 2 || words.length > RANKMET_LIMITS.results) return { error: `Type the grades of 2 to ${RANKMET_LIMITS.results} results, such as 3 0 2 1.` };
  const bad = words.find((w) => !/^[0-4]$/.test(w));
  if (bad !== undefined) return { error: `"${bad}" is not a grade. Use 0 (useless) to ${RANKMET_LIMITS.grade} (perfect).` };
  const grades = words.map(Number);
  if (grades.every((g) => g === 0)) return { error: 'At least one result must be relevant: a grade above 0.' };
  const k = /^\d+$/.test(f.k.trim()) ? Number(f.k.trim()) : NaN;
  if (!(k >= 1 && k <= grades.length)) return { error: `The cut k is 1 to ${grades.length}, the number of results.` };
  return { values: { grades, k, gain: f.gain } };
}

const gainOf = (g: number, gain: RankGain) => (gain === 'linear' ? g : 2 ** g - 1);

export function rankDcg(grades: readonly number[], k: number, gain: RankGain): number {
  return grades.slice(0, k).reduce((s, g, i) => s + gainOf(g, gain) / Math.log2(i + 2), 0);
}

export function solveRankMet(input: RankMetInput): RankMetResult {
  const { grades, k, gain } = input;
  const best = grades.slice().sort((a, b) => b - a);
  const relevant = grades.filter((g) => g > 0).length;
  let hits = 0;
  const rows = grades.map((grade, i): RankMetRow => {
    if (grade > 0) hits++;
    const discount = 1 / Math.log2(i + 2);
    const inside = i < k ? 1 : 0;
    return { place: i + 1, grade, precision: hits / (i + 1), gain: gainOf(grade, gain), discount, part: inside * gainOf(grade, gain) * discount, idealGrade: best[i]!, idealPart: inside * gainOf(best[i]!, gain) * discount };
  });
  const top = grades.slice(0, k).filter((g) => g > 0).length;
  const [dcg, ideal] = [rankDcg(grades, k, gain), rankDcg(best, k, gain)];
  const ndcg = dcg / ideal;
  let swap: RankMetResult['swap'] = null;
  for (let a = 0; a < grades.length; a++)
    for (let b = a + 1; b < grades.length; b++) {
      const other = grades.slice();
      [other[a], other[b]] = [other[b]!, other[a]!];
      const v = rankDcg(other, k, gain) / ideal;
      if (v > (swap?.ndcg ?? ndcg) + 1e-12) swap = { a: a + 1, b: b + 1, ndcg: v };
    }
  const averagePrecision = rows.filter((x) => x.grade > 0).reduce((s, x) => s + x.precision, 0) / relevant;
  const f = fmtRankMet;
  return {
    input,
    rows,
    relevant,
    precision: top / k,
    recall: top / relevant,
    reciprocal: 1 / (grades.findIndex((g) => g > 0) + 1),
    averagePrecision,
    dcg,
    ideal,
    ndcg,
    swap,
    answer: `nDCG@${k} = ${f(ndcg)}${ndcg > 1 - 1e-12 ? ', the best possible' : ''}. Of the top ${k}, ${top} ${top === 1 ? 'is' : 'are'} relevant: precision ${f(top / k)}, recall ${f(top / relevant)}.`,
  };
}
