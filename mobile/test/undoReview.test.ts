import { newSrsState } from '@learnivo/shared';
import { dueCards, reviewCardAction, undoReview } from '@/services/learning';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

beforeEach(freshStore);

describe('undo the last review', () => {
  it('restores the schedule and removes the review and its evidence', () => {
    const s = getState();
    const deck = s.create('decks', { title: 'Networks', origin: 'manual' });
    const before = newSrsState(new Date(Date.now() - 60_000));
    const card = s.create('cards', { deckId: deck.id, front: 'TCP', back: 'Reliable transport', srs: before });
    const res = reviewCardAction(card, 'again');
    expect(getState().data.cards[card.id]!.srs.lapses).toBe(1);
    expect(live(getState().data.reviews)).toHaveLength(1);
    expect(live(getState().data.evidence)).toHaveLength(1);

    undoReview(res.undo);
    expect(getState().data.cards[card.id]!.srs).toEqual(before);
    expect(live(getState().data.reviews)).toHaveLength(0);
    expect(live(getState().data.evidence)).toHaveLength(0);
  });
});

describe('paused cards', () => {
  it('are never due until resumed', () => {
    const s = getState();
    const deck = s.create('decks', { title: 'OS', origin: 'manual' });
    const card = s.create('cards', { deckId: deck.id, front: 'TLB', back: 'Caches page-table entries', srs: newSrsState(new Date(Date.now() - 60_000)) });
    expect(dueCards().map((c) => c.id)).toContain(card.id);
    s.update('cards', card.id, { suspended: true });
    expect(dueCards().map((c) => c.id)).not.toContain(card.id);
    s.update('cards', card.id, { suspended: false });
    expect(dueCards().map((c) => c.id)).toContain(card.id);
  });
});

describe('undo and the 10-review study session', () => {
  it('undoing the 10th review removes its session, so redoing it logs only one', () => {
    const s = getState();
    const deck = s.create('decks', { title: 'DBMS', origin: 'manual' });
    const cards = Array.from({ length: 10 }, (_, i) => s.create('cards', { deckId: deck.id, front: `Q${i}`, back: `A${i}`, srs: newSrsState(new Date(Date.now() - 60_000)) }));
    let res = reviewCardAction(cards[0]!, 'good');
    for (const c of cards.slice(1)) res = reviewCardAction(c, 'good');
    expect(live(getState().data.sessions)).toHaveLength(1);
    undoReview(res.undo);
    expect(live(getState().data.sessions)).toHaveLength(0);
    reviewCardAction(getState().data.cards[cards[9]!.id]!, 'good');
    expect(live(getState().data.sessions)).toHaveLength(1);
  });
});
