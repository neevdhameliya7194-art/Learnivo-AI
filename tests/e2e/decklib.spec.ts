import { expect, test } from '@playwright/test';
import { DECK_LIBRARY } from '../../packages/shared/src/deckLibrary';
import { auditBoth, onboardAs, records, type Finding } from './helpers';

/** Ready-made decks (/deck-library): add one, find it in Study, review it, and adding again opens the copy. */

test.beforeEach(async ({ page }) => {
  await page.route('**/api/ai/**', (r) => r.abort());
});

test('school student adds a ready-made deck, reviews it from Study, and adding it again opens the same deck', async ({ page }) => {
  const findings: Finding[] = [];
  const lib = DECK_LIBRARY.find((d) => d.id === 'science-9-10-essentials')!;
  await onboardAs(page, 'school', '10');

  await page.getByRole('tab', { name: 'Study' }).click();
  // Study opens on Explore (ADR-283); the decks are under My library.
  await page.getByRole('tab', { name: 'My library' }).click();
  await page.getByRole('button', { name: 'Flashcards' }).click();
  await page.getByTestId('open-deck-library').click();
  await expect(page).toHaveURL(/\/deck-library$/);
  const card = page.getByTestId(`library-deck-${lib.id}`);
  await expect(card).toContainText(`${lib.subject} · ${lib.cards.length} cards`);
  await expect(card).toContainText('For School');
  await auditBoth(page, '/deck-library', findings);

  // Preview shows the first cards without adding anything.
  await page.getByTestId(`library-preview-${lib.id}`).click();
  await expect(page.getByText(lib.cards[0]!.front, { exact: true })).toBeVisible();
  await auditBoth(page, '/deck-library (preview)', findings);
  await page.getByTestId('library-preview-add').click();
  await expect(page.getByText(`Added “${lib.title}”: ${lib.cards.length} cards ready to review`)).toBeVisible();
  await expect(card).toContainText('In your decks');
  await expect(page.getByTestId(`library-open-${lib.id}`)).toBeVisible();
  await expect(page.getByTestId(`library-add-${lib.id}`)).toHaveCount(0);
  let decks: { title: string; sourceDocId: string | null }[] = [];
  await expect.poll(async () => (decks = (await records<{ title: string; sourceDocId: string | null }>(page, 'decks')).filter((d) => d.sourceDocId === `library:${lib.id}`)).length).toBe(1);
  const deckId = (decks[0] as unknown as { id: string }).id;
  await expect.poll(async () => (await records<{ deckId: string }>(page, 'cards')).filter((c) => c.deckId === deckId).length).toBe(lib.cards.length);

  // It is an ordinary deck in Study, every card due now.
  await page.goto('/study?tab=cards');
  const inStudy = page.getByRole('button', { name: new RegExp(`^${lib.title} `) });
  await expect(inStudy).toBeVisible();
  await expect(inStudy).toContainText(`${lib.cards.length} cards`);
  await expect(inStudy).toContainText(`${lib.cards.length} due`);
  await inStudy.click();
  await expect(page).toHaveURL(new RegExp(`/deck/${deckId}$`));
  await page.getByTestId('review-deck').click();
  await expect(page).toHaveURL(/\/review/);
  await expect(page.getByTestId('flashcard')).toBeVisible();
  const shown = await page.getByTestId('flashcard').innerText();
  expect(lib.cards.some((c) => shown.includes(c.front))).toBe(true);
  await page.getByTestId('show-answer').click();
  await page.getByTestId('rate-good').click();
  await expect.poll(async () => (await records<{ deckId: string }>(page, 'reviews')).filter((r) => r.deckId === deckId).length).toBe(1);

  // Adding the same deck again: the library offers Open, which goes to the existing copy (no duplicate).
  await page.goto('/deck-library');
  await page.getByTestId(`library-preview-${lib.id}`).click();
  await expect(page.getByTestId('library-preview-open')).toBeVisible();
  await expect(page.getByTestId('library-preview-add')).toHaveCount(0);
  await page.getByTestId('library-preview-open').click();
  await expect(page).toHaveURL(new RegExp(`/deck/${deckId}$`));
  await page.goto('/deck-library');
  await page.getByTestId(`library-open-${lib.id}`).click();
  await expect(page).toHaveURL(new RegExp(`/deck/${deckId}$`));
  expect((await records<{ sourceDocId: string | null }>(page, 'decks')).filter((d) => d.sourceDocId === `library:${lib.id}`)).toHaveLength(1);

  // Filtering by subject.
  await page.goto('/deck-library');
  await page.getByTestId('library-subject-computer-science').click();
  await expect(page.getByTestId(`library-deck-${lib.id}`)).toHaveCount(0);
  await expect(page.getByTestId('library-deck-dsa-complexities')).toBeVisible();
  expect(findings).toEqual([]);
});
