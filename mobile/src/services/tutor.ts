/**
 * AI tutor orchestration: builds the request (history, opt-in memory, document
 * passages), streams the reply into the store, supports stop/retry, and falls
 * back to clearly-labelled OFFLINE search when AI is unavailable. Offline
 * replies are never presented as AI.
 */
import { buildIndex, extractiveAnswer, hasSufficientEvidence, search, type ChatRequest, type TutorMode } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { Citation, Message } from '@/types/models';
import { ApiError, streamPost } from './api';
import { documentChunks, searchDocument } from './documents';
import { searchDocumentSmart } from './meaning';
import { awardXp, logSession, todayKey } from './learning';
import { uuid } from '@/utils/ids';

const controllers = new Map<string, AbortController>();

export const MODE_INFO: Record<TutorMode, { label: string; hint: string }> = {
  quick: { label: 'Quick', hint: 'Short, direct answers' },
  deep: { label: 'Deep', hint: 'Build intuition step by step' },
  guided: { label: 'Guided', hint: 'One hint at a time — you solve it' },
  exam: { label: 'Exam', hint: 'Exam-ready structured answers' },
  coding: { label: 'Code', hint: 'Debug and explain code' },
  viva: { label: 'Viva', hint: 'Practice oral questions' },
  feynman: { label: 'Feynman', hint: 'Explain it; get feedback' },
  revision: { label: 'Revise', hint: 'Recap + recall questions' },
};

export function newConversation(mode: TutorMode, documentId?: string | null, title = 'New chat') {
  return getState().create('conversations', { title, mode, documentId: documentId ?? null });
}

export function conversationMessages(conversationId: string): Message[] {
  return live(getState().data.messages)
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

async function buildPassages(documentId: string, question: string, signal?: AbortSignal) {
  const doc = getState().data.documents[documentId];
  if (!doc || doc.scanned) return { passages: [], hits: [] as ReturnType<typeof searchDocument> };
  // Keyword search, plus passages that mean the same when the student prepared this document for it.
  const { hits } = await searchDocumentSmart(documentId, question, 6, signal);
  return {
    hits,
    passages: hits.map((h) => ({ id: h.chunk.id, docTitle: doc.title, page: h.chunk.page, text: h.chunk.text.slice(0, 1200) })),
  };
}

function citationsFrom(text: string, documentId: string, hits: ReturnType<typeof searchDocument>): Citation[] {
  const doc = getState().data.documents[documentId];
  if (!doc) return [];
  const pages = new Set([...text.matchAll(/\[(?:p\.?|page)\s?(\d{1,4})\]/gi)].map((m) => Number(m[1])));
  const out: Citation[] = [];
  for (const h of hits) {
    if (pages.has(h.chunk.page) && !out.some((c) => c.page === h.chunk.page)) out.push({ page: h.chunk.page, chunkId: h.chunk.id, docTitle: doc.title, documentId });
  }
  return out;
}

export function stopGeneration(messageId: string) {
  controllers.get(messageId)?.abort();
}

export function isGenerating(messageId: string): boolean {
  return controllers.has(messageId);
}

/** Offline fallback: search the student's own material. Clearly labelled, never claims to be AI. */
export function offlineAnswer(question: string, documentId: string | null | undefined, reason: string): { content: string; citations: Citation[] } {
  const s = getState();
  if (documentId) {
    const doc = s.data.documents[documentId];
    const hits = searchDocument(documentId, question, 5);
    if (doc && hasSufficientEvidence(question, hits)) {
      const sentences = extractiveAnswer(question, hits, 4);
      return {
        content: `**Offline search of “${doc.title}” — not an AI answer.** ${reason}\n\nMost relevant passages:\n\n${sentences.map((x) => `> ${x.sentence} [p.${x.page}]`).join('\n\n')}`,
        citations: sentences
          .filter((x, i, a) => a.findIndex((y) => y.page === x.page) === i)
          .map((x) => ({ page: x.page, chunkId: x.chunkId, docTitle: doc.title, documentId })),
      };
    }
    return { content: `**I couldn’t find this in “${doc?.title ?? 'your document'}”.** ${reason}\n\nTry different keywords, or ask about a topic covered in the document.`, citations: [] };
  }
  // Search notes + all documents
  const notes = live(s.data.notes);
  const pseudoChunks = [
    ...notes.map((n) => ({ id: `note:${n.id}`, documentId: `note:${n.id}`, page: 1, index: 0, text: `${n.title}\n${n.body}`.slice(0, 4000) })),
    ...live(s.data.documents).flatMap((d) => documentChunks(d.id).map((c) => ({ id: c.id, documentId: c.documentId, page: c.page, index: c.index, text: c.text }))),
  ];
  const hits = search(buildIndex(pseudoChunks), question, 4);
  if (hits.length && hasSufficientEvidence(question, hits, 0.4)) {
    const top = hits.slice(0, 3);
    const lines = top.map((h) => {
      const isNote = h.chunk.documentId.startsWith('note:');
      const title = isNote ? s.data.notes[h.chunk.documentId.slice(5)]?.title : s.data.documents[h.chunk.documentId]?.title;
      return `> ${plainExcerpt(h.chunk.text, 320)}\n>\n> — *${title ?? 'Your library'}*${isNote ? '' : ` [p.${h.chunk.page}]`}`;
    });
    // Only document passages have pages to open; one citation per page.
    const citations: Citation[] = top
      .filter((h) => !h.chunk.documentId.startsWith('note:'))
      .filter((h, i, a) => a.findIndex((x) => x.chunk.page === h.chunk.page) === i)
      .map((h) => ({ page: h.chunk.page, chunkId: h.chunk.id, docTitle: s.data.documents[h.chunk.documentId]?.title ?? 'Document', documentId: h.chunk.documentId }));
    return { content: `**Offline search of your library — not an AI answer.** ${reason}\n\n${lines.join('\n\n')}`, citations };
  }
  return {
    content: `**The AI tutor isn’t available right now.** ${reason}\n\nNothing in your saved notes or documents matched this question. Meanwhile you can review flashcards, take a saved quiz, or import material to search offline.`,
    citations: [],
  };
}

/** Markdown/notes text → one readable line for quoting (no headings, emphasis or list markers). */
function plainExcerpt(text: string, max: number): string {
  const flat = text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/\[p\.\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > max ? `${flat.slice(0, max).replace(/\s\S*$/, '')}…` : flat;
}

function reasonFor(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'ai_not_configured') return 'AI isn’t configured on the server yet.';
    if (e.code === 'network_error') return 'You seem to be offline, or the Learnivo server isn’t running.';
    if (e.code === 'no_private_provider') return 'No AI provider approved for private documents is configured, so your document stayed on this device.';
    if (e.status === 429) return e.message;
    return e.message;
  }
  return 'Something went wrong reaching the AI.';
}

/**
 * Send a question. Creates the user message and a streaming assistant message.
 * Returns the assistant message id.
 */
export async function sendMessage(conversationId: string, text: string, mode: TutorMode): Promise<string> {
  const s = getState();
  const conv = s.data.conversations[conversationId];
  if (!conv) throw new Error('Conversation not found');
  const history = conversationMessages(conversationId).filter((m) => m.status === 'done' && !m.offline).slice(-10);
  s.create('messages', { conversationId, role: 'user', content: text, status: 'done' });
  if (conv.title === 'New chat') s.update('conversations', conversationId, { title: text.slice(0, 60) });
  if (conv.mode !== mode) s.update('conversations', conversationId, { mode });
  const assistant = s.create('messages', { conversationId, role: 'assistant', content: '', status: 'streaming' });
  void runCompletion(assistant.id, conversationId, [...history.map((m) => ({ role: m.role, content: m.content })), { role: 'user' as const, content: text }], mode, conv.documentId ?? null, text);
  return assistant.id;
}

/** Retry: regenerate the last assistant answer for the preceding user message. */
export async function retryMessage(messageId: string): Promise<void> {
  const s = getState();
  const msg = s.data.messages[messageId];
  if (!msg) return;
  const conv = s.data.conversations[msg.conversationId];
  if (!conv) return;
  const all = conversationMessages(msg.conversationId);
  const idx = all.findIndex((m) => m.id === messageId);
  const prevUser = [...all.slice(0, idx)].reverse().find((m) => m.role === 'user');
  if (!prevUser) return;
  const history = all.slice(0, idx).filter((m) => m.status === 'done' && !m.offline && m.id !== prevUser.id).slice(-10);
  s.update('messages', messageId, { content: '', status: 'streaming', error: null, offline: false, citations: [], provider: null, model: null });
  await runCompletion(messageId, msg.conversationId, [...history.map((m) => ({ role: m.role, content: m.content })), { role: 'user' as const, content: prevUser.content }], conv.mode, conv.documentId ?? null, prevUser.content);
}

async function runCompletion(messageId: string, conversationId: string, messages: { role: 'user' | 'assistant'; content: string }[], mode: TutorMode, documentId: string | null, question: string) {
  const s = getState();
  const ctrl = new AbortController();
  controllers.set(messageId, ctrl);
  const { passages, hits } = documentId ? await buildPassages(documentId, question, ctrl.signal) : { passages: [], hits: [] };
  const memory = s.settings.memoryEnabled ? live(s.data.memory).filter((m) => m.enabled).slice(0, 10).map((m) => m.text.slice(0, 300)) : undefined;
  const req: ChatRequest = {
    requestId: uuid(),
    mode,
    messages: messages.map((m) => ({ role: m.role, content: m.content.slice(0, 8000) })),
    passages: passages.length ? passages : undefined,
    memory: memory?.length ? memory : undefined,
    academic: { branch: s.profile.branch || undefined, year: s.profile.year || undefined },
    privateSource: passages.length > 0,
  };
  let content = '';
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    flushTimer = null;
    getState().update('messages', messageId, { content });
  };
  let streamError: string | null = null;
  try {
    await streamPost(
      '/api/ai/chat',
      req,
      (e) => {
        if (e.type === 'meta') getState().update('messages', messageId, { provider: e.provider, model: e.model });
        else if (e.type === 'delta') {
          content += e.text;
          if (!flushTimer) flushTimer = setTimeout(flush, 60);
        } else if (e.type === 'error') {
          streamError = e.message;
          if (!e.partial) throw new ApiError(e.message, e.code, e.code === 'providers_busy' ? 429 : 503);
        }
      },
      ctrl.signal,
    );
    if (flushTimer) clearTimeout(flushTimer);
    getState().update('messages', messageId, {
      content,
      status: streamError ? 'error' : 'done',
      error: streamError,
      citations: documentId ? citationsFrom(content, documentId, hits) : [],
    });
    awardXp('session', `tutor:${conversationId}:${todayKey()}`);
    logSession('tutor', 3);
  } catch (e) {
    if (flushTimer) clearTimeout(flushTimer);
    if (ctrl.signal.aborted || (e instanceof ApiError && e.code === 'cancelled')) {
      getState().update('messages', messageId, { content, status: 'stopped' });
    } else if (e instanceof ApiError && e.aiUnavailable && !content) {
      const off = offlineAnswer(question, documentId, reasonFor(e));
      getState().update('messages', messageId, { content: off.content, citations: off.citations, status: 'done', offline: true, provider: null, model: null });
    } else {
      getState().update('messages', messageId, { content, status: 'error', error: reasonFor(e) });
    }
  } finally {
    controllers.delete(messageId);
  }
}

/** Save an assistant answer into the study workspace as a note. */
export function saveAnswerAsNote(message: Message, title?: string) {
  const s = getState();
  const conv = s.data.conversations[message.conversationId];
  return s.create('notes', {
    title: title ?? conv?.title ?? 'Tutor answer',
    body: message.content,
    origin: message.offline ? 'offline' : 'tutor',
    provider: message.provider ?? null,
    subjectId: null,
    topicName: null,
    source: conv?.documentId ? { documentId: conv.documentId, pages: (message.citations ?? []).map((c) => c.page) } : null,
  });
}
