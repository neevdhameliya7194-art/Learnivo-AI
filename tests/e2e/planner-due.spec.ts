import { expect, test } from '@playwright/test';
import { onboard, waitForSample } from './helpers';

/**
 * Guard (2026-12-07): the Planner tab stays mounted. Its due-card count now passes the card data it
 * subscribes to, because the React Compiler memoizes on a function's arguments; a call that read the
 * store by itself would keep showing the first count.
 */
test('the planner’s due-card count updates after reviewing, without reloading', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  await page.getByRole('tab', { name: 'Planner' }).click();
  const block = page.getByText(/^Review \d+ due flashcards?$/);
  await expect(block).toBeVisible();
  const before = Number((await block.innerText()).match(/\d+/)![0]);
  expect(before).toBeGreaterThan(0);

  // Open the review from the planner (in-app navigation keeps the Planner tab mounted), grade one card.
  await block.click();
  await page.getByTestId('show-answer').click();
  await page.getByTestId('rate-good').click();
  await page.goBack();
  await expect(page.getByRole('tab', { name: 'Planner' })).toBeVisible();

  if (before === 1) await expect(page.getByText(/^Review \d+ due flashcards?$/)).toHaveCount(0);
  else await expect(page.getByText(`Review ${before - 1} due flashcard${before - 1 === 1 ? '' : 's'}`)).toBeVisible();
});
