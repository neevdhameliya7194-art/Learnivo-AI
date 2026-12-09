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
