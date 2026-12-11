/**
 * Document import and source-grounded retrieval.
 * PDFs: picked locally, text extracted by the Learnivo API (stateless — the file
 * is not stored on the server), then chunked per page and indexed on device.
 * Text: pasted or .txt/.md files, processed fully on device.
 */
import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { buildIndex, chunkPages, contentHash, LIMITS, search, type Bm25Index, type PageText, type SearchHit } from '@learnivo/shared';
import { getState, live, outboxOp, type Data } from '@/stores/db';
import type { ChunkRec, DocumentRec } from '@/types/models';
import { extractPdf } from './api';
import { logSession } from './learning';
import { nowIso, uuid } from '@/utils/ids';
import { storage } from '@/storage/backend';

export class ImportError extends Error {}

async function readBytes(asset: DocumentPicker.DocumentPickerAsset): Promise<Uint8Array> {
  if (Platform.OS === 'web') {
    if (asset.file) return new Uint8Array(await asset.file.arrayBuffer());
    const res = await fetch(asset.uri);
    return new Uint8Array(await res.arrayBuffer());
  }
  const { File } = await import('expo-file-system');
  return new File(asset.uri).bytes();
}

/** Split pasted text into pages using form feeds or "Page N" markers; otherwise ~3000-char pseudo-pages. */
export function splitTextIntoPages(text: string): PageText[] {
  const clean = text.replace(/\r\n?/g, '\n');
  if (clean.includes('\f')) return clean.split('\f').map((t, i) => ({ page: i + 1, text: t }));
  const marker = /^\s*(?:-{2,}\s*)?page\s+(\d{1,4})(?:\s*-{2,})?\s*$/gim;
  const matches = [...clean.matchAll(marker)];
  if (matches.length >= 2) {
    const pages: PageText[] = [];
    matches.forEach((m, i) => {
      const start = m.index! + m[0].length;
      const end = i + 1 < matches.length ? matches[i + 1]!.index! : clean.length;
      pages.push({ page: Number(m[1]), text: clean.slice(start, end) });
    });
    return pages;
  }
  const paras = clean.split(/\n\s*\n/);
  const pages: PageText[] = [];
  let buf = '';
  for (const p of paras) {
    if (buf.length + p.length > 3000 && buf) {
      pages.push({ page: pages.length + 1, text: buf });
      buf = '';
    }
    buf += (buf ? '\n\n' : '') + p;
  }
  if (buf.trim()) pages.push({ page: pages.length + 1, text: buf });
  return pages;
}

function saveDocument(input: { title: string; fileName?: string | null; kind: DocumentRec['kind']; pages: PageText[]; scanned: boolean; subjectId?: string | null }): DocumentRec {
  const s = getState();
  const all = input.pages.map((p) => p.text).join('\n');
  const hash = contentHash(all);
  const dup = live(s.data.documents).find((d) => d.hash === hash && !d.scanned);
  if (dup && all.trim()) throw new ImportError(`This looks identical to “${dup.title}”, which is already in your library.`);
  const id = uuid();
  const doc = s.create('documents', {
    id,
    title: input.title.trim() || 'Untitled document',
    fileName: input.fileName ?? null,
    kind: input.kind,
    pageCount: input.pages.length,
    charCount: all.length,
    hash,
    scanned: input.scanned,
    subjectId: input.subjectId ?? null,
  });
  if (!input.scanned) {
    const chunks = chunkPages(id, input.pages);
    s.createMany('chunks', chunks.map((c) => ({ ...c })));
  }
  invalidateIndex(id);
  logSession('document', 5);
  return doc;
}

/** Pages read by AI from photos (scan pages). Pages it could not read are kept, empty, so numbers match the photos. */
export function saveScannedDocument(title: string, pages: PageText[], subjectId?: string | null): DocumentRec {
  if (!pages.some((p) => p.text.trim())) throw new ImportError('No text was read from these photos, so nothing was saved. Try brighter, straighter photos.');
  return saveDocument({ title, fileName: null, kind: 'photos', pages, scanned: false, subjectId });
}

export async function pickAndImportPdf(subjectId?: string | null): Promise<DocumentRec | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  if (asset.size && asset.size > LIMITS.pdfBytes) throw new ImportError(`That PDF is ${(asset.size / 1024 / 1024).toFixed(1)} MB. The limit is ${LIMITS.pdfBytes / 1024 / 1024} MB — try splitting it by chapter.`);
  const bytes = await readBytes(asset);
  if (bytes.byteLength > LIMITS.pdfBytes) throw new ImportError('That PDF is larger than 10 MB.');
  const head = String.fromCharCode(...bytes.slice(0, 5));
  if (head !== '%PDF-') throw new ImportError('That file is not a valid PDF.');
  const out = await extractPdf(bytes);
  return saveDocument({ title: asset.name.replace(/\.pdf$/i, ''), fileName: asset.name, kind: 'pdf', pages: out.pages, scanned: out.scanned, subjectId });
}

/** Picks a PDF or text file and returns its text without saving a document (used for resumes). */
export async function pickFileText(): Promise<{ name: string; text: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'text/plain', 'text/markdown'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const bytes = await readBytes(asset);
  if (bytes.byteLength > LIMITS.pdfBytes) throw new ImportError('That file is larger than 10 MB.');
  const name = asset.name.replace(/\.(pdf|txt|md)$/i, '');
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') return { name, text: new TextDecoder().decode(bytes) };
  const out = await extractPdf(bytes);
  if (out.scanned || !out.pages.some((p) => p.text.trim())) throw new ImportError('This PDF has no readable text (it may be a scan or an image). Paste the text of your resume instead.');
  return { name, text: out.pages.map((p) => p.text.trim()).join('\n\n') };
}

export async function pickAndImportTextFile(subjectId?: string | null): Promise<DocumentRec | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/plain', 'text/markdown', 'text/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const bytes = await readBytes(asset);
  if (bytes.byteLength > 2 * 1024 * 1024) throw new ImportError('Text files must be under 2 MB.');
  const text = new TextDecoder().decode(bytes);
  return importText(asset.name.replace(/\.(txt|md)$/i, ''), text, subjectId, asset.name);
}

export function importText(title: string, text: string, subjectId?: string | null, fileName?: string): DocumentRec {
  if (text.trim().length < 40) throw new ImportError('Please paste at least a paragraph of text.');
  if (text.length > 2_000_000) throw new ImportError('That text is too long (2 MB limit). Split it into chapters.');
  return saveDocument({ title, fileName, kind: 'text', pages: splitTextIntoPages(text), scanned: false, subjectId });
}

// ---- retrieval (BM25 per document, cached in memory) ----
const indexCache = new Map<string, Bm25Index>();

export function invalidateIndex(documentId?: string) {
  if (documentId) indexCache.delete(documentId);
  else indexCache.clear();
}

export function documentChunks(documentId: string, chunks = getState().data.chunks) {
  return live(chunks)
    .filter((c) => c.documentId === documentId)
    .sort((a, b) => a.page - b.page || a.index - b.index);
}

/** Where a document's search-by-meaning vectors are kept on this device (see services/meaning.ts). */
export const meaningKey = (documentId: string) => `vec:${documentId}`;

export function documentIndex(documentId: string): Bm25Index {
  let idx = indexCache.get(documentId);
  if (!idx) {
    idx = buildIndex(documentChunks(documentId));
    indexCache.set(documentId, idx);
  }
  return idx;
}

export function searchDocument(documentId: string, query: string, k = 5): SearchHit[] {
  return search(documentIndex(documentId), query, k);
}

export interface DocumentSpan {
  text: string;
  /** First and last page actually included (0 when nothing fits). */
  fromPage: number;
  toPage: number;
  /** Pages asked for (selected pages, or the whole document). */
  pagesWanted: number;
  pagesUsed: number;
  /** True when the limit cut off some of the pages asked for. */
  truncated: boolean;
  /** Characters in everything asked for. */
  totalChars: number;
}

/** Text of selected pages (or the whole document) up to maxChars, with [p.N] markers and what was left out. */
export function documentSpan(documentId: string, pages?: number[], maxChars: number = LIMITS.sourceTextChars, chunksData = getState().data.chunks): DocumentSpan {
  const chunks = documentChunks(documentId, chunksData).filter((c) => !pages?.length || pages.includes(c.page));
  let out = '';
  let lastPage = -1;
  let fromPage = 0;
  let truncated = false;
  const used = new Set<number>();
  const wanted = new Set(chunks.map((c) => c.page));
  let totalChars = 0;
  for (const c of chunks) totalChars += c.text.length;
  for (const c of chunks) {
    const piece = (c.page !== lastPage ? `\n[p.${c.page}]\n` : '\n') + c.text;
    if (out.length + piece.length > maxChars) {
      truncated = true;
      break;
    }
    out += piece;
    if (!fromPage) fromPage = c.page;
    lastPage = c.page;
    used.add(c.page);
  }
  return { text: out.trim(), fromPage, toPage: Math.max(0, lastPage), pagesWanted: wanted.size, pagesUsed: used.size, truncated, totalChars };
}

/** Text of selected pages (or the whole document), capped for AI requests. */
export function documentText(documentId: string, pages?: number[], maxChars: number = LIMITS.sourceTextChars): string {
  return documentSpan(documentId, pages, maxChars).text;
}

export function deleteDocument(documentId: string) {
  const s = getState();
  const doc = s.data.documents[documentId];
  const chunks = Object.values(s.data.chunks).filter((c) => c.documentId === documentId);
  // A synced document's text is also removed from the cloud and the student's other devices.
  if (doc?.cloud) s.enqueueOps(cloudTombstones('chunks', chunks));
  s.remove('documents', documentId);
  s.purge(
    'chunks',
    chunks.map((c) => c.id),
  );
  invalidateIndex(documentId);
  void storage.setMeta(meaningKey(documentId), '');
}

// ---- optional sync of a document's text to the student's other devices (ADR-031) ----

/** Document text one student can keep in the cloud. The database enforces the same limit (migration 20261208060000). */
export const CLOUD_DOC_BYTES = 5 * 1024 * 1024;
/** Stay a little under the server's limit: its count includes JSON formatting the estimate leaves out. */
const CLOUD_DOC_MARGIN = 0.95;

function utf8Bytes(text: string): number {
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c < 0xdc00) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}

/** About how much cloud space a document's text takes (each stored chunk also has ids and dates). */
export function documentCloudBytes(documentId: string, data: Data = getState().data): number {
  return documentChunks(documentId, data.chunks).reduce((sum, c) => sum + utf8Bytes(c.text) + 260, 600);
}

/** Cloud space used by the documents this student has chosen to sync. */
export function cloudBytesUsed(data: Data = getState().data): number {
  return live(data.documents)
    .filter((d) => d.cloud)
    .reduce((sum, d) => sum + documentCloudBytes(d.id, data), 0);
}

export class CloudLimitError extends Error {}

function cloudTombstones(col: 'documents' | 'chunks', recs: { id: string; version: number }[]) {
  const at = nowIso();
  return recs.map((r) => ({ ...outboxOp(col, r.id, 'delete'), tombstone: { version: r.version + 1, at } }));
}

/**
 * Switches sync on or off for one document. On: its text is uploaded to the student's private
 * cloud copy and appears on their other devices. Off: the cloud copy is removed (and so is the
 * copy on their other devices); the document stays on this device. Every change raises the
 * versions so other devices apply it in the right order.
 */
export function setDocumentCloud(documentId: string, on: boolean): void {
  const s = getState();
  const doc = s.data.documents[documentId];
  if (!doc || doc.deletedAt || !!doc.cloud === on) return;
  const chunkIds = documentChunks(documentId).map((c) => c.id);
  if (on) {
    const needed = documentCloudBytes(documentId) + cloudBytesUsed();
    if (needed > CLOUD_DOC_BYTES * CLOUD_DOC_MARGIN) {
      throw new CloudLimitError(`This would use ${(needed / 1048576).toFixed(1)} MB of your ${CLOUD_DOC_BYTES / 1048576} MB for synced documents. Turn sync off for another document, or keep this one on this device only.`);
    }
    s.update('documents', documentId, { cloud: true }); // queued for upload: it now syncs
    const bumped = s.bumpVersions('chunks', chunkIds);
    s.enqueueOps(bumped.map((c) => outboxOp('chunks', c.id, 'upsert')));
  } else {
    const updated = s.update('documents', documentId, { cloud: false }); // not queued: it no longer syncs
    const bumped = s.bumpVersions('chunks', chunkIds);
    // Tombstones at the new versions: other devices drop their copies. They carry this device's own
    // version and time, so when this device reads them back they are not newer than what it keeps.
    s.enqueueOps([
      { ...outboxOp('documents', documentId, 'delete'), tombstone: { version: updated!.version, at: updated!.updatedAt } },
      ...bumped.map((c: ChunkRec) => ({ ...outboxOp('chunks', c.id, 'delete'), tombstone: { version: c.version, at: c.updatedAt } })),
    ]);
  }
}
