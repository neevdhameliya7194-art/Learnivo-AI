/**
 * Learnivo chapter study packs (ADR-280): one small JSON file per chapter on Learnivo's website, kept
 * on the device after the first read so it works offline. Flashcards can be copied into the student's
 * own decks for spaced repetition.
 */
import { newSrsState, parseStudyPack, type StudyPack } from '@learnivo/shared';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { SITE_URL } from './appUpdate';
import { storage } from '@/storage/backend';
import { getState, live } from '@/stores/db';
import type { Deck } from '@/types/models';

const memory = new Map<string, StudyPack | null>();
const site = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : SITE_URL);
/** A pack's key: "<exam>/<chapter>" for JEE / NEET (each exam has its own pack), the chapter id for Class 8–10. */
export const packKey = (chapterId: string, exam?: string | null) => (exam ? `${exam}/${chapterId}` : chapterId);
const path = (key: string) => key.split('/').map(encodeURIComponent).join('/');
const urlOf = (key: string) => `${Platform.OS === 'web' ? '' : SITE_URL}/study/${path(key)}.json`;
export type PdfKind = 'notes' | 'cards' | 'map';
/** One of the pack's printable PDFs (made at build time from the same pack). */
export const studyPdfUrl = (key: string, kind: PdfKind) => `${site()}/study/pdf/${path(key)}-${kind}.pdf`;

export async function loadStudyPack(chapterId: string): Promise<StudyPack | null> {
  if (memory.has(chapterId)) return memory.get(chapterId)!;
  const key = `study-pack:${chapterId}`;
  try {
    const res = await fetch(urlOf(chapterId));
    if (res.ok) {
      const pack = parseStudyPack(await res.json());
      memory.set(chapterId, pack);
      if (pack) void storage.setMeta(key, JSON.stringify(pack)).catch(() => undefined);
      return pack;
    }
    if (res.status === 404) {
      memory.set(chapterId, null);
      return null;
    }
  } catch {
    // Offline: use the copy saved on the device.
  }
  try {
    const saved = await storage.getMeta(key);
    if (saved) {
      const pack = parseStudyPack(JSON.parse(saved));
      if (pack) memory.set(chapterId, pack);
      return pack;
    }
  } catch {
    // Nothing saved.
  }
  return null;
}

export type PackState = { status: 'loading' } | { status: 'ready'; pack: StudyPack } | { status: 'missing' };

export function useStudyPack(chapterId: string): PackState {
  const [state, setState] = useState<{ id: string; s: PackState }>({ id: chapterId, s: { status: 'loading' } });
  useEffect(() => {
    let live = true;
    void loadStudyPack(chapterId).then((pack) => live && setState({ id: chapterId, s: pack ? { status: 'ready', pack } : { status: 'missing' } }));
    return () => {
      live = false;
    };
  }, [chapterId]);
  return state.id === chapterId ? state.s : { status: 'loading' };
}

const refOf = (chapterId: string) => `studypack:${chapterId}`;

/** The student's deck made from this pack, if any. */
export function packDeck(chapterId: string): Deck | null {
  return live(getState().data.decks).find((d) => d.sourceDocId === refOf(chapterId)) ?? null;
}

/** Copies a pack's flashcards into the student's own decks (once); returns the deck. */
export function savePackDeck(chapterId: string, title: string, pack: StudyPack, now = new Date()): { deck: Deck; existing: boolean } {
  const existing = packDeck(chapterId);
  if (existing) return { deck: existing, existing: true };
  const s = getState();
  const deck = s.create('decks', { title: `${title} — Learnivo cards`, subjectId: null, topicName: title, origin: 'import', sourceDocId: refOf(chapterId) });
  s.createMany('cards', pack.flashcards.map((c) => ({ deckId: deck.id, front: c.front, back: c.back, srs: newSrsState(now) })));
  return { deck, existing: false };
}
