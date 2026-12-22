/**
 * Ranking documents for a search: term frequency, inverse document frequency, TF-IDF vectors and the
 * cosine of the angle between the query and each document. Deterministic, no AI.
 */

export const TFIDF_LIMITS = { minDocs: 2, maxDocs: 6, maxWords: 30, maxTerms: 40, maxQuery: 8 } as const;
/** Very common words that can be left out. */
export const TFIDF_STOP = ['a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in', 'is', 'it', 'of', 'on', 'or', 'that', 'the', 'to', 'was', 'with'] as const;

export type TfidfScale = 'raw' | 'log';

export interface TfidfInput {
  docs: string[][];
  query: string[];
  /** raw: the count itself; log: 1 + log₁₀(count). */
  scale: TfidfScale;
}

export interface TfidfResult {
  input: TfidfInput;
  terms: string[];
  /** Documents containing each term. */
  df: number[];
  idf: number[];
  /** counts[document][term] */
  counts: number[][];
  weights: number[][];
  lengths: number[];
  queryWeights: number[];
  queryLength: number;
  cosine: number[];
  /** Documents, best first; ties keep the typed order. */
  ranking: number[];
  /** Query words that are in no document. */
  unknown: string[];
  lines: string[];
  answer: string;
}

export const showTfidf = (x: number): string => String(Number((Math.abs(x) < 1e-9 ? 0 : x).toFixed(4)));
export const tfidfWords = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

export function parseTfidf(f: { docs: string; query: string; scale: TfidfScale; dropStop: boolean }): { values?: TfidfInput; error?: string } {
  const L = TFIDF_LIMITS;
  const keep = (w: string) => !f.dropStop || !(TFIDF_STOP as readonly string[]).includes(w);
  const lines = f.docs.split(/\n+/).filter((l) => l.trim());
  if (lines.length < L.minDocs || lines.length > L.maxDocs) return { error: `Type ${L.minDocs} to ${L.maxDocs} documents, one on each line.` };
  const docs = lines.map((l) => tfidfWords(l).filter(keep));
  const empty = docs.findIndex((d) => !d.length);
  if (empty >= 0) return { error: `Document ${empty + 1} has no words left to count.` };
  const long = docs.findIndex((d) => d.length > L.maxWords);
  if (long >= 0) return { error: `Document ${long + 1} has ${docs[long]!.length} words. Keep each one to ${L.maxWords}.` };
  if (new Set(docs.flat()).size > L.maxTerms) return { error: `Keep the documents to ${L.maxTerms} different words in all.` };
  const query = tfidfWords(f.query).filter(keep);
  if (!query.length) return { error: 'Type at least one word to search for.' };
  if (query.length > L.maxQuery) return { error: `Keep the search to ${L.maxQuery} words.` };
  return { values: { docs, query, scale: f.scale } };
}

export function solveTfidf(input: TfidfInput): TfidfResult {
  const { docs, query, scale } = input;
  const s = showTfidf;
  const N = docs.length;
  const terms = [...new Set(docs.flat())];
  const count = (words: string[], t: string) => words.filter((w) => w === t).length;
  const tf = (n: number) => (n === 0 ? 0 : scale === 'raw' ? n : 1 + Math.log10(n));
  const counts = docs.map((d) => terms.map((t) => count(d, t)));
  const df = terms.map((_, j) => counts.filter((row) => row[j]! > 0).length);
  const idf = df.map((d) => Math.log10(N / d));
  const weights = counts.map((row) => row.map((n, j) => tf(n) * idf[j]!));
  const norm = (v: number[]) => Math.sqrt(v.reduce((t, x) => t + x * x, 0));
  const lengths = weights.map(norm);
  const queryWeights = terms.map((t, j) => tf(count(query, t)) * idf[j]!);
  const queryLength = norm(queryWeights);
  const dots = weights.map((w) => w.reduce((t, x, j) => t + x * queryWeights[j]!, 0));
  const cosine = dots.map((d, i) => (d > 0 ? Math.min(1, d / (lengths[i]! * queryLength)) : 0));
  const ranking = docs.map((_, i) => i).sort((a, b) => (Math.abs(cosine[a]! - cosine[b]!) < 1e-12 ? a - b : cosine[b]! - cosine[a]!));
  const asked = [...new Set(query)];
  const unknown = asked.filter((t) => !terms.includes(t));
  const useless = asked.filter((t) => df[terms.indexOf(t)] === N);
  const best = ranking[0]!;
  const tied = ranking.filter((i) => Math.abs(cosine[i]! - cosine[best]!) < 1e-12);
  const lines = asked.filter((t) => terms.includes(t)).map((t) => {
    const j = terms.indexOf(t);
    return `idf(${t}) = log₁₀(${N}/${df[j]}) = ${s(idf[j]!)}: it is in ${df[j]} of ${N} documents.`;
  });
  if (useless.length) lines.push(`${useless.join(' and ')} ${useless.length === 1 ? 'is' : 'are'} in every document, so ${useless.length === 1 ? 'its' : 'their'} idf is 0 and ${useless.length === 1 ? 'it helps' : 'they help'} nobody.`);
  if (unknown.length) lines.push(`${unknown.join(' and ')} ${unknown.length === 1 ? 'is' : 'are'} in no document and ${unknown.length === 1 ? 'is' : 'are'} left out.`);
  if (cosine[best]! > 0) {
    const parts = terms.flatMap((t, j) => (queryWeights[j]! * weights[best]![j]! > 0 ? [`${s(queryWeights[j]!)}×${s(weights[best]![j]!)}`] : []));
    lines.push(`Document ${best + 1}: q·d = ${parts.join(' + ')} = ${s(dots[best]!)}. |q| = ${s(queryLength)}, |d| = ${s(lengths[best]!)}. cos = ${s(dots[best]!)}/(${s(queryLength)} × ${s(lengths[best]!)}) = ${s(cosine[best]!)}.`);
  }
  return {
    input,
    terms,
    df,
    idf,
    counts,
    weights,
    lengths,
    queryWeights,
    queryLength,
    cosine,
    ranking,
    unknown,
    lines,
    answer:
      cosine[best]! === 0
        ? 'No document matches: every word searched for is in no document or in all of them.'
        : tied.length > 1
          ? `Documents ${tied.map((i) => i + 1).join(' and ')} tie for first place with a cosine of ${s(cosine[best]!)}.`
          : `Document ${best + 1} matches best, with a cosine of ${s(cosine[best]!)}. ${cosine[ranking[1]!]! > 0 ? `Document ${ranking[1]! + 1} comes next with ${s(cosine[ranking[1]!]!)}.` : 'No other document matches.'}`,
  };
}
