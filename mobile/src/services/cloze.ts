import { clozeFromText, newSrsState } from '@learnivo/shared';
import { getState, live } from '@/stores/db';

/**
 * Fill-in-the-blank deck from one note (ADR-149). Offline, not AI. Making it again for the same
 * note opens the existing deck instead of creating a copy; cards already in it are not repeated.
 */
export function makeClozeDeck(noteId: string): { deckId: string; added: number; existing: boolean } {
  const s = getState();
  const note = s.data.notes[noteId];
  if (!note || note.deletedAt) throw new Error('Note not found.');
  const cards = clozeFromText(note.body, 25);
  if (!cards.length) throw new Error('No key terms found to blank out. Mark important words in **bold**, or write a few full sentences.');
  const title = `${note.title || 'Note'} — fill in the blanks`;
  const existing = live(s.data.decks).find((d) => d.title === title && d.origin === 'offline');
  const deck = existing ?? s.create('decks', { title, subjectId: note.subjectId ?? null, topicName: note.title || null, origin: 'offline', sourceDocId: note.source?.documentId ?? null });
  const have = new Set(live(s.data.cards).filter((c) => c.deckId === deck.id).map((c) => c.front));
  const fresh = cards.filter((c) => !have.has(c.front));
  if (fresh.length) s.createMany('cards', fresh.map((c) => ({ deckId: deck.id, front: c.front, back: c.back, srs: newSrsState(new Date()) })));
  return { deckId: deck.id, added: fresh.length, existing: !!existing };
}
