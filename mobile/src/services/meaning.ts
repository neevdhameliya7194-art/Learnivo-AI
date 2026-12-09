/**
 * Search by meaning for one document (ADR-135). Switched on per document by the student: its
 * passages are sent once to the Learnivo API, which returns compact vectors; those stay on this
 * device only. Searching sends just the question. Offline, or without vectors, this is the
 * keyword search it always was.
 */
import { create } from 'zustand';
import { EMBED_LIMITS, EMBED_MODEL, decodeVector, encodeVector, hybridSearch, type EmbedRequest, type EmbedResponse, type HybridHit } from '@learnivo/shared';
import { storage } from '@/storage/backend';
import { getState } from '@/stores/db';
import { uuid } from '@/utils/ids';
import { postJson } from './api';
import { documentChunks, documentIndex, meaningKey, searchDocument } from './documents';

export class MeaningError extends Error {}

interface Stored {
  model: string;
  v: Record<string, string>;
}

export interface MeaningState {
  ready: number;
  total: number;
  busy: boolean;
}

/** Per-document progress, so screens update while passages are prepared. */
export const useMeaning = create<Record<string, MeaningState>>(() => ({}));

const cache = new Map<string, Map<string, Int8Array>>();
const queryCache = new Map<string, Int8Array>();

async function loadVectors(documentId: string): Promise<Map<string, Int8Array>> {
  const hit = cache.get(documentId);
  if (hit) return hit;
  const out = new Map<string, Int8Array>();
  try {
    const raw = await storage.getMeta(meaningKey(documentId));
    const stored = raw ? (JSON.parse(raw) as Stored) : null;
    if (stored && stored.model === EMBED_MODEL) {
      for (const [id, text] of Object.entries(stored.v)) {
        const v = decodeVector(text);
        if (v) out.set(id, v);
      }
    }
  } catch {
    // unreadable → treated as not prepared
  }
  cache.set(documentId, out);
  return out;
}

async function saveVectors(documentId: string, vectors: Map<string, Int8Array>) {
  const stored: Stored = { model: EMBED_MODEL, v: Object.fromEntries([...vectors].map(([id, v]) => [id, encodeVector(v)])) };
  await storage.setMeta(meaningKey(documentId), JSON.stringify(stored));
}

const usable = (documentId: string) => documentChunks(documentId).filter((ch) => ch.text.trim().length > 0);

/** Reads how much of the document is prepared and publishes it to `useMeaning`. */
export async function refreshMeaning(documentId: string): Promise<MeaningState> {
  const vectors = await loadVectors(documentId);
  const chunks = usable(documentId);
  const state: MeaningState = { ready: chunks.filter((ch) => vectors.has(ch.id)).length, total: chunks.length, busy: useMeaning.getState()[documentId]?.busy ?? false };
  useMeaning.setState({ [documentId]: state });
  return state;
}

/** Sends the passages that have no vector yet, 32 at a time. Safe to stop and resume. */
export async function prepareMeaning(documentId: string, signal?: AbortSignal): Promise<MeaningState> {
  const doc = getState().data.documents[documentId];
  if (!doc) throw new MeaningError('Document not found.');
  if (useMeaning.getState()[documentId]?.busy) return useMeaning.getState()[documentId]!;
  const chunks = usable(documentId);
  if (!chunks.length) throw new MeaningError('This document has no text to prepare.');
  if (chunks.length > EMBED_LIMITS.documentChunks) throw new MeaningError('This document is too large for search by meaning. Keyword search still works; splitting it into chapters helps.');
  const vectors = await loadVectors(documentId);
  const todo = chunks.filter((ch) => !vectors.has(ch.id));
  const publish = (busy: boolean) => useMeaning.setState({ [documentId]: { ready: chunks.length - todo.filter((ch) => !vectors.has(ch.id)).length, total: chunks.length, busy } });
  publish(true);
  try {
    for (let i = 0; i < todo.length; i += EMBED_LIMITS.batch) {
      const batch = todo.slice(i, i + EMBED_LIMITS.batch);
      const req: EmbedRequest = { requestId: uuid(), kind: 'passage', texts: batch.map((ch) => ch.text.trim().slice(0, EMBED_LIMITS.textChars)) };
      const res = await postJson<EmbedResponse>('/api/documents/embed', req, signal, 60_000);
      if (res.model !== EMBED_MODEL || res.vectors.length !== batch.length) throw new MeaningError('The server answered in a form this app does not understand. Update the app and try again.');
      // The document may have been deleted while we waited.
      if (!getState().data.documents[documentId]) throw new MeaningError('Document not found.');
      batch.forEach((ch, k) => {
        const v = decodeVector(res.vectors[k]!);
        if (v) vectors.set(ch.id, v);
      });
      await saveVectors(documentId, vectors);
      publish(true);
    }
  } finally {
    publish(false);
  }
  return useMeaning.getState()[documentId]!;
}

/** Deletes this document's vectors from the device. */
export async function removeMeaning(documentId: string) {
  cache.delete(documentId);
  await storage.setMeta(meaningKey(documentId), '');
  useMeaning.setState({ [documentId]: { ready: 0, total: usable(documentId).length, busy: false } });
}

/** Forget everything held in memory (sign-out, account switch, tests). */
export function resetMeaning() {
  cache.clear();
  queryCache.clear();
  useMeaning.setState({}, true);
}

async function queryVector(question: string, signal?: AbortSignal): Promise<Int8Array | null> {
  const text = question.trim().replace(/\s+/g, ' ').slice(0, EMBED_LIMITS.queryChars);
  if (text.length < 3) return null;
  const cached = queryCache.get(text);
  if (cached) return cached;
  try {
    const res = await postJson<EmbedResponse>('/api/documents/embed', { requestId: uuid(), kind: 'query', texts: [text] } satisfies EmbedRequest, signal, 8000);
    const v = res.model === EMBED_MODEL ? decodeVector(res.vectors[0] ?? '') : null;
    if (v) {
      if (queryCache.size >= 50) queryCache.delete(queryCache.keys().next().value!);
      queryCache.set(text, v);
    }
    return v;
  } catch {
    return null; // offline, over the allowance, signed out: keyword search carries on
  }
}

export interface SmartSearch {
  hits: HybridHit[];
  /** True when meaning was really used for this search (vectors on the device and the question embedded). */
  meaning: boolean;
}

/** Keyword search, blended with meaning when this document has been prepared and the server answers. */
export async function searchDocumentSmart(documentId: string, query: string, k = 5, signal?: AbortSignal): Promise<SmartSearch> {
  const vectors = await loadVectors(documentId);
  if (!vectors.size) return { hits: searchDocument(documentId, query, k), meaning: false };
  const qv = await queryVector(query, signal);
  if (!qv) return { hits: searchDocument(documentId, query, k), meaning: false };
  return { hits: hybridSearch(documentIndex(documentId), query, qv, vectors, k), meaning: true };
}
