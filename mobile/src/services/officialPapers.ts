/**
 * Official NTA JEE (Main) papers on the device (ADR-276).
 *
 * The paper PDF is downloaded from NTA's own file server, never from Learnivo. It is accepted only if
 * it is byte-for-byte the file that was indexed (size and SHA-256), then kept on the device so the
 * paper works offline. Question pictures are cut out of it with the byte ranges in the bundled index.
 */
import {
  COMP_NEGATIVE,
  OFFICIAL_JEE_RULES,
  officialFileMatches,
  officialImageValid,
  officialPaper,
  officialPaperQuestions,
  officialPaperTitle,
  type OfficialImage,
  type OfficialPaperMeta,
  type OfficialSubject,
  officialBankQuestion,
  type OfficialBankEntry,
} from '@learnivo/shared';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import * as FS from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { getState, live } from '@/stores/db';
import type { MockExam } from '@/types/models';
import { bytesToBase64 } from '@/utils/base64';

export type PaperPhase = 'unknown' | 'none' | 'downloading' | 'ready' | 'failed';
export interface PaperStatus {
  phase: PaperPhase;
  progress: number;
  error: string | null;
}

export const useOfficialPapers = create<{ status: Record<string, PaperStatus> }>(() => ({ status: {} }));
const setStatus = (id: string, s: Partial<PaperStatus>) =>
  useOfficialPapers.setState((st) => ({ status: { ...st.status, [id]: { ...(st.status[id] ?? { phase: 'unknown', progress: 0, error: null }), ...s } } }));
export const paperStatus = (id: string): PaperStatus => useOfficialPapers.getState().status[id] ?? { phase: 'unknown', progress: 0, error: null };

const WEB_CACHE = 'learnivo-official-papers-v1';
const nativeDir = () => (FS.documentDirectory ? `${FS.documentDirectory}official-papers/` : null);
const nativeFile = (id: string) => `${nativeDir()}${id}.pdf`;

/** Papers kept in memory (each about 2–4 MB); the oldest is dropped beyond this. */
const MEMORY_LIMIT = 2;
const memory = new Map<string, Uint8Array>();
const remember = (id: string, bytes: Uint8Array) => {
  memory.delete(id);
  memory.set(id, bytes);
  while (memory.size > MEMORY_LIMIT) {
    const oldest = memory.keys().next().value as string;
    memory.delete(oldest);
    dropPictures(oldest);
  }
};

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // A copy with its own plain ArrayBuffer, as the digest APIs expect.
  const own = new Uint8Array(bytes);
  const buf =
    Platform.OS === 'web' && globalThis.crypto?.subtle
      ? await globalThis.crypto.subtle.digest('SHA-256', own)
      : await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, own);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function checked(paper: OfficialPaperMeta, bytes: Uint8Array): Promise<boolean> {
  return officialFileMatches(paper, bytes.length, await sha256Hex(bytes));
}

/** Reads a paper already saved on this device, or null. */
async function readSaved(paper: OfficialPaperMeta): Promise<Uint8Array | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof caches === 'undefined') return null;
      const hit = await (await caches.open(WEB_CACHE)).match(paper.url);
      return hit ? new Uint8Array(await hit.arrayBuffer()) : null;
    }
    const dir = nativeDir();
    if (!dir) return null;
    const info = await FS.getInfoAsync(nativeFile(paper.id));
    if (!info.exists) return null;
    return await new File(nativeFile(paper.id)).bytes();
  } catch {
    return null;
  }
}

/** Whether the paper is saved on this device; updates the status the screens show. */
export async function refreshSaved(id: string): Promise<boolean> {
  const paper = officialPaper(id);
  if (!paper) return false;
  if (memory.has(id)) {
    setStatus(id, { phase: 'ready', progress: 1, error: null });
    return true;
  }
  const cur = paperStatus(id).phase;
  if (cur === 'downloading') return false;
  let saved = false;
  if (Platform.OS === 'web') {
    saved = typeof caches !== 'undefined' && !!(await (await caches.open(WEB_CACHE)).match(paper.url).catch(() => undefined));
  } else if (nativeDir()) {
    const info = await FS.getInfoAsync(nativeFile(id)).catch(() => ({ exists: false, size: 0 }) as const);
    saved = info.exists && (('size' in info ? info.size : 0) ?? 0) === paper.size;
  }
  if (paperStatus(id).phase !== 'downloading') setStatus(id, { phase: saved ? 'ready' : 'none', progress: saved ? 1 : 0, error: null });
  return saved;
}

const inflight = new Map<string, Promise<Uint8Array>>();

/**
 * The paper's bytes: from memory, from this device, or downloaded from NTA (then saved). Throws a
 * student-readable error when it cannot be had or is not the indexed file.
 */
export function loadPaper(id: string): Promise<Uint8Array> {
  const hit = memory.get(id);
  if (hit) return Promise.resolve(hit);
  const running = inflight.get(id);
  if (running) return running;
  const p = doLoad(id).finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
}

async function doLoad(id: string): Promise<Uint8Array> {
  const paper = officialPaper(id);
  if (!paper) throw new Error('This paper is not in Learnivo’s list.');
  const saved = await readSaved(paper);
  if (saved && (await checked(paper, saved))) {
    remember(id, saved);
    setStatus(id, { phase: 'ready', progress: 1, error: null });
    return saved;
  }
  if (saved) await removeSaved(paper);
  setStatus(id, { phase: 'downloading', progress: 0, error: null });
  try {
    const bytes = Platform.OS === 'web' ? await downloadWeb(paper) : await downloadNative(paper);
    if (!(await checked(paper, bytes))) {
      await removeSaved(paper);
      throw new Error('NTA’s file has changed since Learnivo indexed it, so its questions can’t be matched safely. Open the paper on NTA’s website instead.');
    }
    if (Platform.OS === 'web' && typeof caches !== 'undefined') {
      await (await caches.open(WEB_CACHE)).put(paper.url, new Response(bytes as BodyInit, { headers: { 'content-type': 'application/pdf' } })).catch(() => undefined);
    }
    remember(id, bytes);
    setStatus(id, { phase: 'ready', progress: 1, error: null });
    return bytes;
  } catch (e) {
    const msg = e instanceof Error && /^(NTA|The|Couldn|You)/.test(e.message) ? e.message : 'Couldn’t download the paper from NTA. Check your connection and try again.';
    setStatus(id, { phase: 'failed', progress: 0, error: msg });
    throw new Error(msg);
  }
}

async function downloadWeb(paper: OfficialPaperMeta): Promise<Uint8Array> {
  const res = await fetch(paper.url, { cache: 'no-store' });
  if (!res.ok || !res.body) throw new Error('Couldn’t download the paper from NTA. Check your connection and try again.');
  const reader = res.body.getReader();
  const out = new Uint8Array(paper.size);
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > out.length) {
      await reader.cancel();
      throw new Error('NTA’s file has changed since Learnivo indexed it, so its questions can’t be matched safely. Open the paper on NTA’s website instead.');
    }
    out.set(value, got);
    got += value.length;
    setStatus(paper.id, { progress: got / paper.size });
  }
  return got === out.length ? out : out.subarray(0, got);
}

async function downloadNative(paper: OfficialPaperMeta): Promise<Uint8Array> {
  const dir = nativeDir();
  if (!dir) throw new Error('Couldn’t save the paper on this device.');
  await FS.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
  const target = nativeFile(paper.id);
  const part = `${target}.part`;
  await FS.deleteAsync(part, { idempotent: true });
  const task = FS.createDownloadResumable(paper.url, part, { cache: false }, (p) => {
    setStatus(paper.id, { progress: Math.min(1, p.totalBytesWritten / paper.size) });
  });
  const res = await task.downloadAsync();
  if (!res || res.status !== 200) {
    await FS.deleteAsync(part, { idempotent: true });
    throw new Error('Couldn’t download the paper from NTA. Check your connection and try again.');
  }
  const bytes = await new File(part).bytes();
  await FS.deleteAsync(target, { idempotent: true });
  await FS.moveAsync({ from: part, to: target });
  return bytes;
}

async function removeSaved(paper: OfficialPaperMeta): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof caches !== 'undefined') await (await caches.open(WEB_CACHE)).delete(paper.url);
    } else if (nativeDir()) await FS.deleteAsync(nativeFile(paper.id), { idempotent: true });
  } catch {
    // Nothing saved, or already gone.
  }
}

/** Removes a downloaded paper from this device (it can be downloaded again from NTA). */
export async function deletePaper(id: string): Promise<void> {
  const paper = officialPaper(id);
  if (!paper) return;
  memory.delete(id);
  dropPictures(id);
  await removeSaved(paper);
  setStatus(id, { phase: 'none', progress: 0, error: null });
}

// ---------- pictures ----------
const pictures = new Map<string, string>();
function dropPictures(id: string) {
  for (const [k, uri] of pictures) {
    if (!k.startsWith(`${id}:`)) continue;
    if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
    pictures.delete(k);
  }
}

/**
 * A displayable URI for one picture of a loaded paper, or null when the paper is not loaded yet or
 * the bytes are not a JPEG (never shown as a broken picture).
 */
export function pictureUri(paperId: string, img: OfficialImage): string | null {
  const key = `${paperId}:${img[0]}`;
  const hit = pictures.get(key);
  if (hit) return hit;
  const bytes = memory.get(paperId);
  if (!bytes || !officialImageValid(bytes, img)) return null;
  const slice = bytes.subarray(img[0], img[0] + img[1]);
  const uri = Platform.OS === 'web' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(new Blob([slice as BlobPart], { type: 'image/jpeg' })) : `data:image/jpeg;base64,${bytesToBase64(slice)}`;
  pictures.set(key, uri);
  return uri;
}

// ---------- practice and mocks ----------
export const OFFICIAL_TOPIC = 'JEE Main official papers';

/** Saves a subject (or the whole paper) as an untimed quiz in NTA's order. */
export function startOfficialPractice(paperId: string, subject?: OfficialSubject): string {
  const paper = officialPaper(paperId);
  const questions = officialPaperQuestions(paperId, subject).map(({ sourceQuizId: _s, topicLabel: _l, ...q }) => q);
  if (!paper || !questions.length) throw new Error('This paper has no questions Learnivo can show.');
  const title = `JEE Main ${officialPaperTitle(paper)}${subject ? ` · ${subject}` : ''} (official)`;
  return getState().create('quizzes', { title, subjectId: null, topicName: OFFICIAL_TOPIC, questions, origin: 'offline', sourceDocId: null }).id;
}

/** Starts the full paper as a timed exam: 3 hours, +4 / −1, as NTA marks it. */
export function startOfficialMock(paperId: string, now: Date = new Date()): MockExam {
  const running = live(getState().data.mocks).find((m) => m.status === 'active');
  if (running) return running;
  const paper = officialPaper(paperId);
  const questions = officialPaperQuestions(paperId);
  if (!paper || !questions.length) throw new Error('This paper has no questions Learnivo can show.');
  const minutes = OFFICIAL_JEE_RULES.minutes;
  return getState().create('mocks', {
    title: `JEE Main ${officialPaperTitle(paper)} · official paper`,
    kind: 'quiz',
    cutoff: 50,
    quizIds: [],
    questions,
    minutes,
    // One mark per question in the engine, scaled ×4 for display: −0.25 here is NTA's −1.
    negative: COMP_NEGATIVE,
    markScale: OFFICIAL_JEE_RULES.right,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + minutes * 60_000).toISOString(),
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    status: 'active',
    submittedAt: null,
    autoSubmitted: false,
    result: null,
  });
}

// ---------- chapter-wise PYQs (ADR-278) ----------
/** Saves the chosen chapter questions as an untimed quiz, starting from `firstQid` when given. */
export function startChapterPractice(title: string, entries: readonly OfficialBankEntry[], firstQid?: string): string {
  if (!entries.length) throw new Error('No questions match these filters.');
  const at = firstQid ? Math.max(0, entries.findIndex((e) => e.question.ref.qid === firstQid)) : 0;
  const ordered = [...entries.slice(at), ...entries.slice(0, at)];
  const questions = ordered.map(officialBankQuestion).map(({ sourceQuizId: _s, topicLabel: _l, ...q }) => q);
  return getState().create('quizzes', { title, subjectId: null, topicName: OFFICIAL_TOPIC, questions, origin: 'offline', sourceDocId: null }).id;
}

/** A timed test of official questions marked +4 / −1, as NTA marks JEE Main. */
export function startOfficialCustomTest(title: string, entries: readonly OfficialBankEntry[], minutes: number, now: Date = new Date()): MockExam {
  const running = live(getState().data.mocks).find((m) => m.status === 'active');
  if (running) return running;
  if (!entries.length) throw new Error('No questions match these chapters.');
  const questions = entries.map(officialBankQuestion);
  return getState().create('mocks', {
    title,
    kind: 'quiz',
    cutoff: 50,
    quizIds: [],
    questions,
    minutes,
    negative: COMP_NEGATIVE,
    markScale: OFFICIAL_JEE_RULES.right,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + minutes * 60_000).toISOString(),
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    status: 'active',
    submittedAt: null,
    autoSubmitted: false,
    result: null,
  });
}
