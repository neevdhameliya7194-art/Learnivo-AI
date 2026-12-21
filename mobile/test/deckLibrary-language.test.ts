import { DECK_LIBRARY, libraryIdOf } from '@learnivo/shared/src/deckLibrary';
import { withAnswerLanguage } from '@/services/api';
import { addedLibraryDecks, addLibraryDeck, libraryCopy } from '@/services/deckLibrary';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

beforeEach(async () => {
  await freshStore();
});

describe('ready-made decks', () => {
  it('adds a library deck as an ordinary deck with new cards due now', () => {
    const source = DECK_LIBRARY.find((d) => d.id === 'os-essentials')!;
    const now = new Date('2026-12-17T10:00:00+05:30');
    const r = addLibraryDeck(source.id, now);
    expect(r).toMatchObject({ added: source.cards.length, existing: false });
    const deck = live(getState().data.decks)[0]!;
    expect(deck).toMatchObject({ title: source.title, origin: 'import', subjectId: null });
    expect(libraryIdOf(deck.sourceDocId)).toBe(source.id);
    const cards = live(getState().data.cards).filter((c) => c.deckId === deck.id);
    expect(cards).toHaveLength(source.cards.length);
    expect(cards.every((c) => c.srs.reps === 0 && new Date(c.srs.due).getTime() <= now.getTime())).toBe(true);
  });

  it('does not duplicate a deck added twice, and offers the existing copy', () => {
    const first = addLibraryDeck('dbms-sql-essentials');
    const again = addLibraryDeck('dbms-sql-essentials');
    expect(again).toMatchObject({ existing: true, added: 0 });
    expect(again.deck.id).toBe(first.deck.id);
    expect(live(getState().data.decks)).toHaveLength(1);
    expect(addedLibraryDecks(live(getState().data.decks)).get('dbms-sql-essentials')).toBe(first.deck.id);
  });

  it('can be added again after the student deletes their copy', () => {
    const first = addLibraryDeck('dsa-complexities');
    getState().remove('decks', first.deck.id);
    expect(libraryCopy('dsa-complexities')).toBeNull();
    expect(addLibraryDeck('dsa-complexities').existing).toBe(false);
  });

  it('links the deck to a matching subject the student already has', () => {
    const maths = getState().create('subjects', { name: 'Maths', color: '#25E8C0' });
    const r = addLibraryDeck('maths-9-10-formulas');
    expect(r.deck.subjectId).toBe(maths.id);
  });

  it('refuses an unknown library id', () => {
    expect(() => addLibraryDeck('no-such-deck')).toThrow(/not in the library/);
  });
});

describe('AI answer language on requests', () => {
  const body = { requestId: 'abcdefgh-1', topic: 'Paging' };

  it('adds answerLanguage for Hindi and Hinglish on AI routes that write for the student', () => {
    expect(withAnswerLanguage('/api/ai/generate', body, 'hi')).toEqual({ ...body, answerLanguage: 'hi' });
    expect(withAnswerLanguage('/api/ai/chat', body, 'hinglish')).toEqual({ ...body, answerLanguage: 'hinglish' });
    for (const path of ['/api/ai/code', '/api/ai/assignment', '/api/ai/visualize', '/api/ai/doubt', '/api/ai/quiz']) {
      expect(withAnswerLanguage(path, body, 'hi')).toMatchObject({ answerLanguage: 'hi' });
    }
  });

  it('leaves English, unset and other routes unchanged', () => {
    expect(withAnswerLanguage('/api/ai/generate', body, 'en')).toBe(body);
    expect(withAnswerLanguage('/api/ai/generate', body, undefined)).toBe(body);
    expect(withAnswerLanguage('/api/ai/page-scan', body, 'hi')).toBe(body);
    expect(withAnswerLanguage('/api/documents/embed', body, 'hi')).toBe(body);
    expect(withAnswerLanguage('/api/ai/chat', null, 'hi')).toBeNull();
  });

  it('is stored on the profile, off (English) by default', () => {
    expect(getState().profile.aiLanguage).toBeUndefined();
    getState().setProfile({ aiLanguage: 'hi' });
    expect(getState().profile.aiLanguage).toBe('hi');
  });
});
