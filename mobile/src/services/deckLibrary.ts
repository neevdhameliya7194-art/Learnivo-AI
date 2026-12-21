/**
 * Ready-made decks (packages/shared/src/deckLibrary.ts) copied into the student's own decks.
 * The copy is an ordinary deck with ordinary cards, so spaced repetition, editing, sync and export
 * all work as usual. Its `sourceDocId` holds `library:<id>` so adding the same deck again opens the
 * existing copy instead of making a duplicate (on every synced device).
 */
import { newSrsState } from '@learnivo/shared';
import { DECK_LIBRARY, libraryIdOf, libraryRef, type LibraryDeck } from '@learnivo/shared/src/deckLibrary';
import type { Deck } from '@/types/models';
import { getState, live } from '@/stores/db';

/** Student subjects that count as the library subject (case-insensitive). */
const SUBJECT_ALIASES: Record<string, string[]> = {
  mathematics: ['mathematics', 'maths', 'math'],
  'computer science': ['computer science', 'cse', 'computer science and engineering', 'computer science & engineering'],
};

/** The student's copy of a library deck, if they already added it and have not deleted it. */
export function libraryCopy(libraryId: string): Deck | null {
  return live(getState().data.decks).find((d) => libraryIdOf(d.sourceDocId) === libraryId) ?? null;
}

/** Library ids the student has already added, mapped to their deck ids. */
export function addedLibraryDecks(decks: readonly Deck[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const d of decks) {
    const id = libraryIdOf(d.sourceDocId);
    if (id && !out.has(id)) out.set(id, d.id);
  }
  return out;
}

function matchingSubjectId(subject: string): string | null {
  const names = SUBJECT_ALIASES[subject.toLowerCase()] ?? [subject.toLowerCase()];
  return live(getState().data.subjects).find((s) => names.includes(s.name.trim().toLowerCase()))?.id ?? null;
}

/**
 * Adds a library deck to the student's decks with every card new (due now). Adding a deck that is
 * already there changes nothing and returns the existing copy.
 */
export function addLibraryDeck(libraryId: string, now = new Date()): { deck: Deck; added: number; existing: boolean } {
  const source: LibraryDeck | undefined = DECK_LIBRARY.find((d) => d.id === libraryId);
  if (!source) throw new Error('That deck is not in the library.');
  const existing = libraryCopy(libraryId);
  if (existing) return { deck: existing, added: 0, existing: true };
  const s = getState();
  const deck = s.create('decks', { title: source.title, subjectId: matchingSubjectId(source.subject), topicName: source.title, origin: 'import', sourceDocId: libraryRef(source.id) });
  s.createMany('cards', source.cards.map((c) => ({ deckId: deck.id, front: c.front, back: c.back, srs: newSrsState(now) })));
  return { deck, added: source.cards.length, existing: false };
}
