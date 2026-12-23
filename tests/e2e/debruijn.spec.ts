import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('De Bruijn lab: ring, graph walk, own ring, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bruijn doubled');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 571');
  await page.getByTestId('lab-de').click();
  await expect(page).toHaveURL(/\/lab\/debruijn$/);

  await expect(page.getByTestId('db-answer')).toHaveText('The ring 00111010 holds all 8 words of 3 letters, each exactly once. Typing it as a line takes 10 key presses instead of 24.');
  await expect(page.getByTestId('lab-note')).toHaveText('The last 2 letters are 00. Write 1, the largest letter. New word: 001 (1 of 8).');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The last 2 letters are 11. 111 is already used, so write 0. New word: 110 (4 of 8).');
  await expect(page.getByTestId('db-left')).toHaveText('Words still to come: 4');
  await both(page, '/lab/debruijn 3-bit words', findings);

  await page.getByTestId('db-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('db-answer')).toContainText('Typing it as a line takes 17 key presses instead of 32.');
  await expect(page.getByTestId('db-line').nth(3)).toHaveText('Different rings: (k!)^(k^(n−1)) / k^n = 20736.');
  await both(page, '/lab/debruijn PIN', findings);
  await page.getByTestId('db-example-3').click();
  await expect(page.getByTestId('db-check')).toHaveText('Your ring of 8 is not a De Bruijn sequence. Missing: 010, 111. Met more than once: 011, 110.');
  await page.getByTestId('db-own').fill('00010111');
  await expect(page.getByTestId('db-check')).toHaveText('Your ring is a De Bruijn sequence: all 8 words appear exactly once.');

  // Mistakes keep the last answer.
  await page.getByTestId('db-own').fill('00010112');
  await expect(page.getByTestId('db-error')).toHaveText('"2" is not one of the letters 0 to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('db-check')).toContainText('all 8 words');
  await page.getByTestId('db-own').fill('');
  await page.getByTestId('db-n').fill('6');
  await expect(page.getByTestId('db-error')).toHaveCount(0);
  await expect(page.getByTestId('db-answer')).toContainText('all 64 words of 6 letters');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=debruijn&seed=7');
  const set = practiceSet(7, 5, ['debruijn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('De Bruijn sequences');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
