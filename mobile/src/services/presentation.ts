/**
 * Presentation maker: an editable slide deck exported as a real PowerPoint (.pptx) file.
 *
 * A deck can come from a saved note (made on the device, no AI), from the AI (one request from
 * the daily allowance), or start blank. The .pptx is written on the device by
 * packages/shared/src/presentation.ts; nothing is uploaded to make it.
 */
import { type AiPresentation, buildPptx, deckFromAi, deckFromMarkdown, deckMarkdown, DECK_LIMITS, type Deck, type DeckSlide, type PresentationRequest } from '@learnivo/shared';
import { getState } from '@/stores/db';
import type { PresentationRec } from '@/types/models';
import { exportBinaryFile, exportTextFile, safeFileName } from '@/utils/exportFile';
import { uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { awardXp, logSession, todayKey } from './learning';

export const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
export const newSlideId = () => uuid().replace(/-/g, '').slice(0, 12);

export function toDeck(p: PresentationRec): Deck {
  return { title: p.title, subtitle: p.subtitle, theme: p.theme, slides: p.slides };
}

/** Builds a deck from a saved note on the device: one slide per section. Uses no AI. */
export function presentationFromNote(noteId: string): PresentationRec {
  const s = getState();
  const note = s.data.notes[noteId];
  if (!note) throw new Error('Note not found');
  const deck = deckFromMarkdown(note.body, note.title, newSlideId);
  if (!deck.slides.some((sl) => sl.bullets.length)) throw new Error('This note has no headings, bullet points or sentences to put on slides yet.');
  const p = s.create('presentations', {
    title: deck.title,
    subtitle: deck.subtitle,
    theme: 'midnight',
    slides: deck.slides,
    subjectId: note.subjectId ?? null,
    origin: 'offline',
    provider: null,
    sourceNoteId: note.id,
  });
  logSession('slides', 3);
  return p;
}

export function newBlankPresentation(title: string, subjectId: string | null = null): PresentationRec {
  return getState().create('presentations', {
    title: title.trim() || 'New presentation',
    subtitle: '',
    theme: 'midnight',
    slides: [{ id: newSlideId(), title: 'Overview', bullets: [''], notes: '' }],
    subjectId,
    origin: 'manual',
    provider: null,
  });
}

/** Asks the AI for a draft deck (one request from the daily allowance) and saves it. */
export async function generatePresentation(
  input: { topic: string; slideCount: number; minutes?: number | null; audience?: string; subjectId?: string | null; noteId?: string | null },
  signal?: AbortSignal,
): Promise<PresentationRec> {
  const s = getState();
  const note = input.noteId ? s.data.notes[input.noteId] : undefined;
  const req: PresentationRequest = {
    requestId: uuid(),
    topic: input.topic.trim().slice(0, DECK_LIMITS.topicChars),
    slideCount: Math.min(15, Math.max(3, Math.round(input.slideCount))),
    ...(input.minutes ? { minutes: input.minutes } : {}),
    ...(input.audience?.trim() ? { audience: input.audience.trim().slice(0, 120) } : {}),
    ...(note ? { sourceText: note.body.slice(0, DECK_LIMITS.sourceChars) } : {}),
  };
  let res: { data: AiPresentation; meta: { provider: string } };
  try {
    res = await postJson<{ data: AiPresentation; meta: { provider: string } }>('/api/ai/presentation', req, signal);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'network_error') {
      throw new ApiError('Making slides with AI needs an internet connection. You can still make a deck from one of your notes, offline.', e.code, e.status);
    }
    throw e;
  }
  const deck = deckFromAi(res.data, newSlideId);
  const p = s.create('presentations', {
    title: deck.title,
    subtitle: deck.subtitle,
    theme: 'midnight',
    slides: deck.slides,
    subjectId: input.subjectId ?? note?.subjectId ?? null,
    origin: 'ai',
    provider: res.meta.provider,
    sourceNoteId: note?.id ?? null,
  });
  logSession('slides', 3);
  return p;
}

export function savePresentation(id: string, patch: Partial<Pick<PresentationRec, 'title' | 'subtitle' | 'theme' | 'slides' | 'subjectId'>>) {
  getState().update('presentations', id, patch);
}

/** Editing helpers: pure functions on the slide list. */
export function moveSlide(slides: DeckSlide[], index: number, by: -1 | 1): DeckSlide[] {
  const to = index + by;
  if (to < 0 || to >= slides.length) return slides;
  const next = slides.slice();
  const [it] = next.splice(index, 1);
  next.splice(to, 0, it!);
  return next;
}

export function insertSlide(slides: DeckSlide[], after: number): DeckSlide[] {
  if (slides.length >= DECK_LIMITS.maxSlides) return slides;
  const next = slides.slice();
  next.splice(after + 1, 0, { id: newSlideId(), title: 'New slide', bullets: [''], notes: '' });
  return next;
}

export function removeSlide(slides: DeckSlide[], index: number): DeckSlide[] {
  if (slides.length <= DECK_LIMITS.minSlides) return slides;
  return slides.filter((_, i) => i !== index);
}

/** Empty bullets are only editing placeholders; they never reach the file. */
export function cleanDeck(deck: Deck): Deck {
  return { ...deck, slides: deck.slides.map((s) => ({ ...s, bullets: s.bullets.map((b) => b.trim()).filter(Boolean) })) };
}

/** Writes the .pptx and hands it to the browser download / share sheet. XP once per deck per day. */
export async function exportPresentation(id: string): Promise<{ fileName: string; xp: number }> {
  const p = getState().data.presentations[id];
  if (!p) throw new Error('Presentation not found');
  const bytes = buildPptx(cleanDeck(toDeck(p)));
  const fileName = safeFileName(p.title, 'pptx');
  await exportBinaryFile(fileName, bytes, PPTX_MIME);
  return { fileName, xp: awardXp('session', `slides:${id}:${todayKey()}`) };
}

export async function exportPresentationMarkdown(id: string): Promise<string> {
  const p = getState().data.presentations[id];
  if (!p) throw new Error('Presentation not found');
  const fileName = safeFileName(p.title, 'md');
  await exportTextFile(fileName, deckMarkdown(cleanDeck(toDeck(p))), 'text/markdown');
  return fileName;
}
