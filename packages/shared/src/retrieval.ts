/**
 * Source-grounded retrieval without embeddings: page-preserving chunking + BM25.
 * Chunks never span pages, so every citation maps to exactly one page.
 */

export interface PageText {
  page: number; // 1-based
  text: string;
}

export interface Chunk {
  id: string; // `${documentId}:p${page}:c${index}` — stable for the same input
  documentId: string;
  page: number;
  index: number;
  text: string;
}

export interface SearchHit {
  chunk: Chunk;
  score: number;
  matchedTerms: string[];
}

const STOPWORDS = new Set(
  'a an and are as at be been but by can could did do does for from had has have how i if in into is it its of on or our so such than that the their them then there these they this to was we were what when where which while who why will with would you your about also between both each more most other over same some under up very just only not no yes'.split(' '),
);

export function normalizeWhitespace(s: string): string {
  return s.replace(/\r\n?/g, '\n').replace(/[ \t\f\v]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

/** Lowercase alphanumeric tokens with light suffix stemming; keeps short CS tokens like "os", "c++". */
export function tokenize(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z0-9]+(?:\+\+|#)?/g) ?? [];
  const out: string[] = [];
  for (const t of raw) {
    if (STOPWORDS.has(t)) continue;
    if (t.length < 2 && !/\d/.test(t)) continue;
    out.push(stem(t));
  }
  return out;
}

export function stem(t: string): string {
  if (t.length <= 4 || /\d/.test(t)) return t;
  if (t.endsWith('ies') && t.length > 5) return t.slice(0, -3) + 'y';
  if (t.endsWith('ing') && t.length > 6) return t.slice(0, -3);
  if (t.endsWith('ed') && t.length > 5) return t.slice(0, -2);
  if (t.endsWith('es') && t.length > 5 && /(s|x|z|ch|sh)es$/.test(t)) return t.slice(0, -2);
  if (t.endsWith('s') && !t.endsWith('ss') && !t.endsWith('us') && !t.endsWith('is')) return t.slice(0, -1);
  return t;
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function chunkPages(documentId: string, pages: PageText[], opts: { maxChars?: number } = {}): Chunk[] {
  const maxChars = opts.maxChars ?? 900;
  const chunks: Chunk[] = [];
  for (const p of pages) {
    const text = normalizeWhitespace(p.text);
    if (!text) continue;
    const paragraphs = text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
    let buf = '';
    let index = 0;
    const flush = () => {
      if (buf.trim()) chunks.push({ id: `${documentId}:p${p.page}:c${index}`, documentId, page: p.page, index, text: buf.trim() });
      index++;
      buf = '';
    };
    for (const para of paragraphs) {
      const pieces = para.length > maxChars ? splitSentences(para) : [para];
      for (const piece of pieces) {
        // hard-split pathological long "sentences"
        const parts = piece.length > maxChars ? piece.match(new RegExp(`.{1,${maxChars}}`, 'gs')) ?? [piece] : [piece];
        for (const part of parts) {
          if (buf && buf.length + part.length + 1 > maxChars) flush();
          buf += (buf ? '\n' : '') + part;
        }
      }
    }
    flush();
  }
  return chunks;
}

export interface Bm25Index {
  docs: { chunk: Chunk; tf: Map<string, number>; len: number }[];
  df: Map<string, number>;
  avgLen: number;
}

export function buildIndex(chunks: Chunk[]): Bm25Index {
  const df = new Map<string, number>();
  const docs = chunks.map((chunk) => {
    const tokens = tokenize(chunk.text);
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    return { chunk, tf, len: tokens.length };
  });
  const avgLen = docs.length ? docs.reduce((s, d) => s + d.len, 0) / docs.length : 0;
  return { docs, df, avgLen };
}

export function search(index: Bm25Index, query: string, k = 5): SearchHit[] {
  const qTerms = [...new Set(tokenize(query))];
  if (!qTerms.length || !index.docs.length) return [];
  const N = index.docs.length;
  const k1 = 1.4;
  const b = 0.75;
  const hits: SearchHit[] = [];
  for (const d of index.docs) {
    let score = 0;
    const matched: string[] = [];
    for (const q of qTerms) {
      const f = d.tf.get(q);
      if (!f) continue;
      matched.push(q);
      const n = index.df.get(q) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / (index.avgLen || 1))));
    }
    if (score > 0) hits.push({ chunk: d.chunk, score, matchedTerms: matched });
  }
  hits.sort((a, b2) => b2.score - a.score || a.chunk.id.localeCompare(b2.chunk.id));
  return hits.slice(0, k);
}

/**
 * Evidence gate: we only claim the document answers the question when the best
 * hit covers enough of the query's distinct terms.
 */
export function hasSufficientEvidence(query: string, hits: SearchHit[], minCoverage = 0.5): boolean {
  const qTerms = [...new Set(tokenize(query))];
  if (!qTerms.length || !hits.length) return false;
  const best = hits[0]!;
  return best.matchedTerms.length / qTerms.length >= minCoverage;
}

/** Offline extractive answer: the most relevant sentences with their page numbers. */
export function extractiveAnswer(query: string, hits: SearchHit[], maxSentences = 3): { sentence: string; page: number; chunkId: string }[] {
  const qTerms = new Set(tokenize(query));
  const scored: { sentence: string; page: number; chunkId: string; score: number }[] = [];
  for (const h of hits) {
    for (const s of splitSentences(h.chunk.text)) {
      const toks = tokenize(s);
      if (!toks.length) continue;
      const overlap = toks.filter((t) => qTerms.has(t)).length;
      if (overlap) scored.push({ sentence: s, page: h.chunk.page, chunkId: h.chunk.id, score: overlap / Math.sqrt(toks.length) + h.score * 0.05 });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const out: { sentence: string; page: number; chunkId: string }[] = [];
  for (const s of scored) {
    if (seen.has(s.sentence)) continue;
    seen.add(s.sentence);
    out.push({ sentence: s.sentence, page: s.page, chunkId: s.chunkId });
    if (out.length >= maxSentences) break;
  }
  return out;
}

/** Fast, non-cryptographic content hash (FNV-1a 32-bit) used to detect duplicate imports. */
export function contentHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
