import { describe, expect, it } from 'vitest';
import { buildIndex, type Chunk } from '../src/retrieval';
import { EMBED_LIMITS, EmbedRequestSchema, decodeVector, encodeVector, hasHybridEvidence, hybridSearch, quantize, similarity } from '../src/semantic';

const unit = (angle: number, dims = EMBED_LIMITS.dims) => Array.from({ length: dims }, (_, i) => (i === 0 ? Math.cos(angle) : i === 1 ? Math.sin(angle) : 0));
const q = (angle: number) => quantize(unit(angle))!;
const chunk = (id: string, text: string, page = 1): Chunk => ({ id, documentId: 'd', page, index: 0, text });

describe('compact vectors', () => {
  it('round-trips through base64 at 1 byte per number', () => {
    const v = quantize(Array.from({ length: 384 }, (_, i) => Math.sin(i)))!;
    const text = encodeVector(v);
    expect(text.length).toBe(512);
    expect([...decodeVector(text)!]).toEqual([...v]);
    const odd = quantize([3, -4, 0, 1, 2])!;
    expect([...decodeVector(encodeVector(odd), 5)!]).toEqual([...odd]);
  });

  it('keeps cosine similarity after quantizing', () => {
    expect(similarity(q(0), q(0))).toBeCloseTo(1, 3);
    expect(similarity(q(0), q(Math.PI / 3))).toBeCloseTo(0.5, 2);
    expect(similarity(q(0), q(Math.PI / 2))).toBeCloseTo(0, 2);
    expect(similarity(q(0), q(Math.PI))).toBeCloseTo(-1, 3);
    expect(similarity(quantize([1000, 0])!, quantize([0.001, 0])!)).toBeCloseTo(1, 3);
  });

  it('rejects unusable input', () => {
    expect(quantize([])).toBeNull();
    expect(quantize([0, 0, 0])).toBeNull();
    expect(quantize([1, Number.NaN])).toBeNull();
    expect(decodeVector('not base64!!')).toBeNull();
    expect(decodeVector(encodeVector(quantize([1, 2, 3])!))).toBeNull(); // wrong length
    expect(decodeVector('A'.repeat(4000))).toBeNull();
    expect(similarity(q(0), quantize([1, 0])!)).toBe(0);
  });

  it('validates requests', () => {
    expect(EmbedRequestSchema.safeParse({ requestId: 'abcdefgh', kind: 'query', texts: ['what is paging?'] }).success).toBe(true);
    expect(EmbedRequestSchema.safeParse({ requestId: 'abcdefgh', kind: 'query', texts: [] }).success).toBe(false);
    expect(EmbedRequestSchema.safeParse({ requestId: 'abcdefgh', kind: 'query', texts: ['   '] }).success).toBe(false);
  });
});

describe('blended search', () => {
  const chunks = [
    chunk('a', 'A deadlock is a state where each process waits for a resource held by another.', 1),
    chunk('b', 'Processes that are stuck forever because each one holds what the next one needs.', 2),
    chunk('c', 'Paging divides memory into fixed-size frames.', 3),
    chunk('d', 'The banker algorithm avoids deadlock by checking for a safe state.', 4),
  ];
  const index = buildIndex(chunks);
  // b says the same thing as a without the word "deadlock"; c is unrelated.
  const vectors = new Map([
    ['a', q(0.1)],
    ['b', q(0.2)],
    ['c', q(1.5)],
    ['d', q(0.7)],
  ]);

  it('is exactly keyword search without vectors', () => {
    const plain = hybridSearch(index, 'deadlock', null, new Map(), 5);
    expect(plain.map((h) => h.chunk.id).sort()).toEqual(['a', 'd']);
    expect(hybridSearch(index, 'deadlock', q(0), new Map(), 5)).toEqual(plain);
  });

  it('adds a passage that means the same but shares no word', () => {
    const hits = hybridSearch(index, 'deadlock', q(0), vectors, 5);
    expect(hits.map((h) => h.chunk.id)).toEqual(['a', 'd', 'b']);
    const b = hits.find((h) => h.chunk.id === 'b')!;
    expect(b.matchedTerms).toEqual([]);
    expect(b.similarity).toBeGreaterThan(0.95);
    expect(hits.some((h) => h.chunk.id === 'c')).toBe(false);
  });

  it('puts a passage found both ways first', () => {
    const hits = hybridSearch(index, 'banker safe state', q(0.7), vectors, 2);
    expect(hits[0]!.chunk.id).toBe('d');
    expect(hits).toHaveLength(2);
  });

  it('finds nothing for an unrelated question', () => {
    expect(hybridSearch(index, 'photosynthesis chlorophyll', q(3), vectors, 5)).toEqual([]);
  });

  it('counts strong similarity as evidence, weak similarity not', () => {
    const meaning = hybridSearch(index, 'programs blocked indefinitely', q(0.2), vectors, 5);
    expect(meaning[0]!.chunk.id).toBe('b');
    expect(hasHybridEvidence('programs blocked indefinitely', meaning)).toBe(true);
    const weak = [{ chunk: chunks[2]!, score: 0.01, matchedTerms: [], similarity: 0.6 }];
    expect(hasHybridEvidence('programs blocked indefinitely', weak)).toBe(false);
    expect(hasHybridEvidence('deadlock', hybridSearch(index, 'deadlock', null, new Map(), 5))).toBe(true);
    expect(hasHybridEvidence('anything', [])).toBe(false);
  });
});
