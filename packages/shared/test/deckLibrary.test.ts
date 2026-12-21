import { describe, expect, it } from 'vitest';
import { DECK_LIBRARY, LIBRARY_SUBJECTS, libraryFor, libraryIdOf, libraryRef } from '../src/deckLibrary';
import { STAGES } from '../src/audience';

const allCards = DECK_LIBRARY.flatMap((d) => d.cards.map((c) => ({ deck: d.id, ...c })));

describe('deck library content', () => {
  it('has at least 12 decks of 20 to 40 cards', () => {
    expect(DECK_LIBRARY.length).toBeGreaterThanOrEqual(12);
    for (const d of DECK_LIBRARY) {
      expect(d.cards.length, d.id).toBeGreaterThanOrEqual(20);
      expect(d.cards.length, d.id).toBeLessThanOrEqual(40);
    }
  });

  it('uses unique, URL-safe deck ids and non-empty titles, subjects and stages', () => {
    const ids = DECK_LIBRARY.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    const stageIds = STAGES.map((s) => s.id as string);
    for (const d of DECK_LIBRARY) {
      expect(d.id).toMatch(/^[a-z0-9-]{3,60}$/);
      expect(d.title.trim().length).toBeGreaterThan(3);
      expect(d.subject.trim().length).toBeGreaterThan(2);
      expect(d.description.trim().length).toBeGreaterThan(10);
      expect(d.stages.length).toBeGreaterThan(0);
      for (const s of d.stages) expect(stageIds).toContain(s);
      expect(new Set(d.stages).size).toBe(d.stages.length);
    }
    expect(new Set(DECK_LIBRARY.map((d) => d.title)).size).toBe(DECK_LIBRARY.length);
  });

  it('has non-empty, distinct fronts within each deck, and no card whose back repeats its front', () => {
    for (const d of DECK_LIBRARY) {
      const fronts = d.cards.map((c) => c.front.trim().toLowerCase());
      expect(new Set(fronts).size, d.id).toBe(fronts.length);
      for (const c of d.cards) {
        expect(c.front.trim().length, `${d.id}: ${c.front}`).toBeGreaterThan(1);
        expect(c.back.trim().length, `${d.id}: ${c.front}`).toBeGreaterThan(0);
        expect(c.front.trim().toLowerCase()).not.toBe(c.back.trim().toLowerCase());
        expect(c.front).toBe(c.front.trim());
        expect(c.back).toBe(c.back.trim());
      }
    }
  });

  it('contains no links, URLs or Markdown markup (cards render as plain text everywhere)', () => {
    for (const c of allCards) {
      for (const side of [c.front, c.back]) {
        expect(side, `${c.deck}: ${c.front}`).not.toMatch(/https?:|www\.|\]\(|<a\b|`|\*|_/i);
        // Nothing a Markdown renderer would turn into a heading, quote or list.
        expect(side, `${c.deck}: ${c.front}`).not.toMatch(/^(#|>|[-+] |\d+[.)] )/);
        expect(side).not.toMatch(/\n/);
      }
    }
  });

  it('keeps cards within the app flashcard limits', () => {
    for (const c of allCards) {
      expect(c.front.length).toBeLessThanOrEqual(300);
      expect(c.back.length).toBeLessThanOrEqual(800);
    }
  });
});

describe('deck library helpers', () => {
  it('lists the student stage first, keeping library order within each group', () => {
    const school = libraryFor('school');
    expect(school.length).toBe(DECK_LIBRARY.length);
    expect(school[0]!.stages[0]).toBe('school');
    const firstCollege = school.findIndex((d) => !d.stages.includes('school'));
    expect(school.slice(firstCollege).every((d) => !d.stages.includes('school'))).toBe(true);
    const college = libraryFor('college');
    expect(college.slice(0, 4).every((d) => d.stages.includes('college'))).toBe(true);
    // Decks that put the stage first come before decks that list it later.
    const neet = libraryFor('neet');
    expect(neet[0]!.stages[0]).toBe('neet');
  });

  it('filters by subject', () => {
    expect(LIBRARY_SUBJECTS).toContain('Physics');
    const physics = libraryFor('jee', 'Physics');
    expect(physics.length).toBeGreaterThanOrEqual(2);
    expect(physics.every((d) => d.subject === 'Physics')).toBe(true);
  });

  it('round-trips the reference kept on the student copy', () => {
    const id = DECK_LIBRARY[0]!.id;
    expect(libraryIdOf(libraryRef(id))).toBe(id);
    expect(libraryIdOf('library:unknown-deck')).toBeNull();
    expect(libraryIdOf('3f2c0d7e-1111-4222-8333-944455556666')).toBeNull();
    expect(libraryIdOf(null)).toBeNull();
  });
});
