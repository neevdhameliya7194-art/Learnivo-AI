/**
 * Search by meaning for a student's own documents (ADR-135).
 *
 * Each passage gets a 384-number "embedding" from a small open model run by the Learnivo API's own
 * host (Cloudflare Workers AI, free daily allowance, no retention, no training). The numbers are
 * stored on the device, 1 byte each. A question is embedded the same way and compared locally, then
 * blended with the keyword search that already works offline. Without vectors, or offline, search
 * is exactly the keyword search it was before.
 */
import { z } from 'zod';
import { search, tokenize, type Bm25Index, type SearchHit } from './retrieval';

export const EMBED_LIMITS = {
  /** Passages per request. */
  batch: 32,
  /** Characters per passage (the model reads about 512 tokens). */
  textChars: 1500,
  queryChars: 500,
  dims: 384,
  /** Passages one document can prepare (larger documents keep keyword search). */
  documentChunks: 2400,
} as const;

export const EMBED_MODEL = 'bge-small-en-v1.5';

export const EmbedRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  kind: z.enum(['passage', 'query']),
  texts: z.array(z.string().trim().min(1).max(EMBED_LIMITS.textChars)).min(1).max(EMBED_LIMITS.batch),
});
export type EmbedRequest = z.infer<typeof EmbedRequestSchema>;

export interface EmbedResponse {
  model: string;
  dims: number;
  /** One per text, in order: base64 of `dims` signed bytes (unit vector × 127). */
  vectors: string[];
  remainingToday: number;
}

// ---------- compact vectors ----------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = new Map([...B64].map((ch, i) => [ch, i]));

/** Unit-normalise and store each component as a signed byte. Returns null for an unusable vector. */
export function quantize(vec: readonly number[]): Int8Array | null {
  let norm = 0;
  for (const x of vec) {
    if (!Number.isFinite(x)) return null;
    norm += x * x;
  }
  norm = Math.sqrt(norm);
  if (!vec.length || norm === 0) return null;
  const out = new Int8Array(vec.length);
  for (let i = 0; i < vec.length; i++) out[i] = Math.max(-127, Math.min(127, Math.round((vec[i]! / norm) * 127)));
  return out;
}

export function encodeVector(v: Int8Array): string {
  const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]! + (i + 1 < b.length ? B64[(n >> 6) & 63]! : '=') + (i + 2 < b.length ? B64[n & 63]! : '=');
  }
  return s;
}

/** Returns null unless the text is valid base64 of exactly `dims` bytes. */
export function decodeVector(text: string, dims: number = EMBED_LIMITS.dims): Int8Array | null {
  if (typeof text !== 'string' || text.length % 4 !== 0 || text.length > dims * 2) return null;
  const clean = text.replace(/=+$/, '');
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let acc = 0;
  let bits = 0;
  let o = 0;
  for (const ch of clean) {
    const v = B64_INDEX.get(ch);
    if (v === undefined) return null;
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[o++] = (acc >> bits) & 255;
    }
  }
  if (o !== dims) return null;
  return new Int8Array(bytes.buffer, 0, dims);
}

/** Cosine similarity of two quantized unit vectors, about -1..1. */
export function similarity(a: Int8Array, b: Int8Array): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

// ---------- blended search ----------

export interface HybridHit extends SearchHit {
  /** Similarity in meaning to the question (only when the passage has a vector). */
  similarity?: number;
}

/**
 * Thresholds for this model, measured live on engineering passages on 2026-12-09 (npm run
 * test:embed): questions on another subject scored at most 0.46 against any passage, a wrong passage
 * from the same field at most 0.59, and the passage that answers the question 0.59–0.72 (always
 * ranked first).
 */
export const SEMANTIC = {
  /** Below this a passage is not shown for its meaning alone. */
  minSimilarity: 0.55,
  /** At or above this the best passage counts as evidence even with no shared words. */
  evidenceSimilarity: 0.62,
  rrfK: 60,
} as const;

/**
 * Keyword search blended with meaning (reciprocal-rank fusion). Passages with neither a keyword
 * match nor enough similarity never appear, so an unrelated question still finds nothing.
 */
export function hybridSearch(index: Bm25Index, query: string, queryVector: Int8Array | null, vectors: ReadonlyMap<string, Int8Array>, k = 5): HybridHit[] {
  const pool = Math.max(30, k * 4);
  const keyword = search(index, query, pool);
  if (!queryVector || !vectors.size) return keyword.slice(0, k);

  const sims = new Map<string, number>();
  const semantic: { chunkId: string; sim: number }[] = [];
  for (const d of index.docs) {
    const v = vectors.get(d.chunk.id);
    if (!v) continue;
    const sim = similarity(queryVector, v);
    sims.set(d.chunk.id, sim);
    if (sim >= SEMANTIC.minSimilarity) semantic.push({ chunkId: d.chunk.id, sim });
  }
  semantic.sort((a, b) => b.sim - a.sim || a.chunkId.localeCompare(b.chunkId));
  semantic.length = Math.min(semantic.length, pool);

  const byId = new Map(index.docs.map((d) => [d.chunk.id, d.chunk]));
  const qTerms = new Set(tokenize(query));
  const fused = new Map<string, HybridHit>();
  keyword.forEach((h, i) => fused.set(h.chunk.id, { ...h, score: 1 / (SEMANTIC.rrfK + i + 1), similarity: sims.get(h.chunk.id) }));
  semantic.forEach((s, i) => {
    const add = 1 / (SEMANTIC.rrfK + i + 1);
    const prev = fused.get(s.chunkId);
    if (prev) prev.score += add;
    else {
      const chunk = byId.get(s.chunkId)!;
      const have = new Set(tokenize(chunk.text));
      fused.set(s.chunkId, { chunk, score: add, matchedTerms: [...qTerms].filter((t) => have.has(t)), similarity: s.sim });
    }
  });
  return [...fused.values()].sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id)).slice(0, k);
}

/** The evidence gate for blended results: enough shared words, or a passage clearly about the same thing. */
export function hasHybridEvidence(query: string, hits: readonly HybridHit[], minCoverage = 0.5): boolean {
  if (!hits.length) return false;
  const qTerms = new Set(tokenize(query));
  if (qTerms.size && hits[0]!.matchedTerms.length / qTerms.size >= minCoverage) return true;
  return hits.some((h) => (h.similarity ?? 0) >= SEMANTIC.evidenceSimilarity);
}
