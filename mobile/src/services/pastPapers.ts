/**
 * Past-paper analyser. A "paper set" is a list of the student's own documents that are question
 * papers of one subject. Each paper costs one AI request, which only lists its questions; every
 * question is then checked against the paper text and all counting is done on the device.
 */
import { type AiPaper, analysePapers, type ExamTopicInput, groundedQuestions, PAPER_LIMITS, type PaperAnalysis, type PaperExtractRequest } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { PaperSetRec } from '@/types/models';
import { nowIso, uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { createWritten } from './assignment';
import { documentText } from './documents';
import { logSession } from './learning';

export class PaperError extends Error {}

export function getPaperSet(id: string): PaperSetRec | undefined {
  return live(getState().data.papers).find((p) => p.id === id);
}

function must(id: string): PaperSetRec {
  const rec = getPaperSet(id);
  if (!rec) throw new PaperError('This analysis was not found.');
  return rec;
}

function entriesFor(documentIds: string[], existing: PaperSetRec['papers'] = []): PaperSetRec['papers'] {
  const docs = getState().data.documents;
  const have = new Set(existing.map((p) => p.documentId));
  const out: PaperSetRec['papers'] = [];
  for (const id of documentIds) {
    const doc = docs[id];
    if (!doc || doc.deletedAt || have.has(id)) continue;
    have.add(id);
    out.push({ documentId: id, title: doc.title, session: null, status: 'pending', error: null, questions: [], dropped: 0, truncated: false });
  }
  return out;
}

export function createPaperSet(opts: { title: string; documentIds: string[] }): PaperSetRec {
  const title = opts.title.trim().slice(0, 80);
  if (title.length < 2) throw new PaperError('Name the subject or exam, for example "Operating Systems end-sem".');
  const papers = entriesFor(opts.documentIds);
  if (!papers.length) throw new PaperError('Choose at least one document that is a question paper.');
  if (papers.length > PAPER_LIMITS.papers) throw new PaperError(`Choose at most ${PAPER_LIMITS.papers} papers.`);
  return getState().create('papers', { title, papers });
}

export function addPapers(id: string, documentIds: string[]): PaperSetRec {
  const rec = must(id);
  const more = entriesFor(documentIds, rec.papers);
  if (rec.papers.length + more.length > PAPER_LIMITS.papers) throw new PaperError(`An analysis can hold at most ${PAPER_LIMITS.papers} papers.`);
  return getState().update('papers', id, { papers: [...rec.papers, ...more] })!;
}

export function removePaper(id: string, documentId: string): PaperSetRec {
  const rec = must(id);
  return getState().update('papers', id, { papers: rec.papers.filter((p) => p.documentId !== documentId) })!;
}

/** Puts papers that failed back in the queue. */
export function retryFailed(id: string): PaperSetRec {
  const rec = must(id);
  return getState().update('papers', id, { papers: rec.papers.map((p) => (p.status === 'failed' ? { ...p, status: 'pending' as const, error: null } : p)) })!;
}

export function deletePaperSet(id: string): void {
  getState().remove('papers', id);
}

export const pendingPapers = (rec: PaperSetRec) => rec.papers.filter((p) => p.status === 'pending').length;

export function analysisFor(rec: PaperSetRec): PaperAnalysis {
  return analysePapers(rec.papers.filter((p) => p.status === 'done').map((p) => ({ id: p.documentId, title: p.title, session: p.session, questions: p.questions })));
}

function patchPaper(id: string, documentId: string, patch: Partial<PaperSetRec['papers'][number]>): PaperSetRec {
  const rec = must(id);
  return getState().update('papers', id, { papers: rec.papers.map((p) => (p.documentId === documentId ? { ...p, ...patch } : p)) })!;
}

/**
 * Reads the next waiting paper (one AI request). A problem with the document itself marks that
 * paper as failed and moves on; a connection or allowance problem is thrown so it can be retried.
 * Returns null when nothing is waiting.
 */
export async function analyseNext(id: string, signal?: AbortSignal): Promise<PaperSetRec | null> {
  const rec = must(id);
  const next = rec.papers.find((p) => p.status === 'pending');
  if (!next) return null;
  const doc = getState().data.documents[next.documentId];
  if (!doc || doc.deletedAt) return patchPaper(id, next.documentId, { status: 'failed', error: 'This document is no longer in your library.' });
  const text = documentText(next.documentId, undefined, PAPER_LIMITS.textChars);
  if (text.length < PAPER_LIMITS.minChars) {
    return patchPaper(id, next.documentId, { status: 'failed', error: doc.scanned ? 'This PDF is a scan with no readable text. Use "Scan pages into a document" to read it first.' : 'This document has too little text to be a question paper.' });
  }
  const done = analysisFor(rec);
  const body: PaperExtractRequest = { requestId: uuid(), text, subject: rec.title, ...(done.topics.length ? { knownTopics: done.topics.slice(0, PAPER_LIMITS.knownTopics).map((t) => t.name.slice(0, 60)) } : {}) };
  let res: { data: AiPaper; meta: { provider: string } };
  try {
    res = await postJson<{ data: AiPaper; meta: { provider: string } }>('/api/ai/paper', body, signal, 120_000);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'network_error') throw new ApiError('Reading a paper needs an internet connection. Papers already read are kept.', e.code, e.status);
    if (e instanceof ApiError && e.code === 'no_private_provider') throw new ApiError('No AI service approved for private material is set up on this server, so nothing was sent.', e.code, e.status);
    if (e instanceof ApiError && e.code === 'invalid_ai_output') return patchPaper(id, next.documentId, { status: 'failed', error: 'The AI could not list questions from this document. Check that it is a question paper.' });
    throw e;
  }
  const questions = groundedQuestions(res.data.questions, text);
  if (!questions.length) return patchPaper(id, next.documentId, { status: 'failed', error: 'No question from the AI could be confirmed against the text of this document, so nothing was counted.' });
  logSession('document', 5);
  return patchPaper(id, next.documentId, {
    status: 'done',
    error: null,
    session: res.data.session?.trim().slice(0, 40) || null,
    questions,
    dropped: res.data.questions.length - questions.length,
    truncated: doc.charCount > text.length + 200,
    provider: res.meta.provider,
    at: nowIso(),
  });
}

/** The most frequent topics as Exam Rescue topics (confidence starts at "Okay" for the student to adjust). */
export function topicsForExam(rec: PaperSetRec, max = 12): ExamTopicInput[] {
  return analysisFor(rec)
    .topics.slice(0, max)
    .map((t) => ({ name: t.name, priority: t.priority, confidence: 3 as const }));
}

/** Starts a written-answer practice for one past question; returns its id. */
export function practiseQuestion(text: string, marks: number | null): string {
  const allowed = [2, 5, 7, 10, 15];
  const maxMarks = marks ? allowed.reduce((best, m) => (Math.abs(m - marks) < Math.abs(best - marks) ? m : best), 5) : 5;
  return createWritten({ question: text, maxMarks, keyPointsText: '' }).id;
}
