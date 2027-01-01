/**
 * A trigram index, with the rules of PostgreSQL's pg_trgm. Every word is put in lower case and gets
 * two spaces in front and one behind; its trigrams are all pieces of three characters. The index
 * keeps, for each trigram, the rows that contain it.
 *   similar:  similarity = shared trigrams / all different trigrams of both texts; rows with at
 *             least the threshold are found. A row that shares nothing is never looked at.
 *   contains: ILIKE '%piece%'. A row must have every trigram inside the piece (no spaces added).
 *             Such rows are only candidates: they are read and checked.
 * Deterministic, no AI.
 */

export const TRIGRAM_LIMITS = { rows: 10, length: 24 } as const;

export interface TrigramInput {
  rows: string[];
  query: string;
  mode: 'similar' | 'contains';
  threshold: number;
}

export interface TrigramFields {
  rows: string;
  query: string;
  mode: 'similar' | 'contains';
  threshold: string;
}

export interface TrigramRow {
  text: string;
  size: number;
  shared: number;
  /** Shared trigrams over all different ones, 0 to 1. */
  similarity: number;
  candidate: boolean;
  found: boolean;
}

export interface TrigramStep {
  gram: string;
  /** Rows on the list of this trigram. */
  list: number[];
  /** Shared trigrams of every row so far. */
  counts: number[];
  note: string;
}

export interface TrigramResult {
  input: TrigramInput;
  /** Trigrams of the query. */
  grams: string[];
  steps: TrigramStep[];
  rows: TrigramRow[];
  candidates: number;
  found: number;
  /** The piece is shorter than three letters, so the index cannot help. */
  scan: boolean;
  answer: string;
}

const NAMES = 'Srinivasan\nShrinivasan\nSreenivas\nSubramanian\nVenkatesan\nNarayanan\nSrivastava';
export const TRIGRAM_EXAMPLES: { label: string; fields: TrigramFields }[] = [
  { label: 'Wrong spelling', fields: { rows: NAMES, query: 'Srinivasen', mode: 'similar', threshold: '0.3' } },
  { label: 'Piece of a word', fields: { rows: NAMES, query: 'vasan', mode: 'contains', threshold: '0.3' } },
  { label: 'False candidate', fields: { rows: 'Power station\nStatic friction\nSubstation\nStatistics\nMotion', query: 'station', mode: 'contains', threshold: '0.3' } },
  { label: 'Two words', fields: { rows: 'operating systems\noperations research\ncontrol systems\nsystem software\ndata structures', query: 'operatng system', mode: 'similar', threshold: '0.3' } },
];

export function fmtTrigram(v: number): string {
  return String(Number(v.toPrecision(3)));
}

const cut = (s: string) => Array.from({ length: Math.max(0, s.length - 2) }, (_, i) => s.slice(i, i + 3));
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** All different trigrams of a text, each word padded with two spaces in front and one behind. */
export function trigramSet(text: string): string[] {
  return [...new Set(words(text).flatMap((w) => cut(`  ${w} `)))];
}

export function parseTrigram(f: TrigramFields): { values?: TrigramInput; error?: string } {
  const L = TRIGRAM_LIMITS;
  const clean = (s: string) => s.trim().replace(/\s+/g, ' ');
  const rows = f.rows.split(/[;\n]+/).map(clean).filter(Boolean);
  if (rows.length < 1 || rows.length > L.rows) return { error: `Type 1 to ${L.rows} rows, one on each line.` };
  for (const r of rows) {
    if (!/^[A-Za-z0-9 ]+$/.test(r)) return { error: `"${r}" has a character that is not used here. Use English letters, digits and spaces.` };
    if (r.length > L.length) return { error: `"${r}" is too long; use at most ${L.length} characters.` };
  }
  const query = clean(f.query);
  if (!/^[A-Za-z0-9 ]+$/.test(query) || query.length > L.length) return { error: `Type what to search for: 1 to ${L.length} English letters, digits or spaces.` };
  if (f.mode === 'contains' && query.includes(' ')) return { error: 'For a piece of a word, leave out the spaces.' };
  const threshold = /^\d*\.?\d+$/.test(f.threshold.trim()) ? Number(f.threshold) : NaN;
  if (!(threshold > 0 && threshold <= 1)) return { error: 'The threshold must be a number above 0 and up to 1.' };
  return { values: { rows, query, mode: f.mode, threshold: f.mode === 'similar' ? threshold : 0.3 } };
}

const show = (g: string) => `"${g.replace(/ /g, '␣')}"`;

export function solveTrigram(input: TrigramInput): TrigramResult {
  const { rows, query, mode, threshold } = input;
  const sets = rows.map((r) => new Set(trigramSet(r)));
  const grams = mode === 'similar' ? trigramSet(query) : [...new Set(cut(query.toLowerCase()))];
  const counts = rows.map(() => 0);
  const steps: TrigramStep[] = grams.map((gram, i) => {
    const list = sets.flatMap((s, k) => (s.has(gram) ? [k] : []));
    for (const k of list) counts[k]!++;
    const left = counts.filter((n) => n === i + 1).length;
    const who = list.length ? `row${list.length > 1 ? 's' : ''} ${list.map((k) => k + 1).join(', ')}` : 'no row';
    const tail = mode === 'similar' ? '' : left ? ` ${left} row${left === 1 ? ' has' : 's have'} every trigram so far.` : ' No row can match any more.';
    return { gram, list, counts: counts.slice(), note: `${show(gram)} is in ${who}.${tail}` };
  });
  const scan = grams.length === 0;
  if (scan) steps.push({ gram: '', list: [], counts: counts.slice(), note: `"${query}" has fewer than three letters, so it has no trigram. Every row must be read.` });
  const out = rows.map((text, k): TrigramRow => {
    const size = sets[k]!.size;
    const shared = counts[k]!;
    const similarity = mode === 'similar' ? shared / (size + grams.length - shared) : 0;
    const candidate = scan || (mode === 'similar' ? shared > 0 : shared === grams.length);
    const found = mode === 'similar' ? similarity >= threshold - 1e-12 : text.toLowerCase().includes(query.toLowerCase());
    return { text, size, shared, similarity, candidate, found };
  });
  const candidates = out.filter((r) => r.candidate).length;
  const found = out.filter((r) => r.found).length;
  const hits = out.filter((r) => r.found).sort((a, b) => b.similarity - a.similarity);
  const names = hits.map((r) => (mode === 'similar' ? `${r.text} (${fmtTrigram(r.similarity)})` : r.text)).join(', ');
  const looked = scan ? `All ${rows.length} rows had to be read` : `The index left ${candidates} of ${rows.length} rows to look at`;
  return { input, grams, steps, rows: out, candidates, found, scan, answer: `${found ? `Found: ${names}.` : 'Nothing found.'} ${looked}.` };
}
