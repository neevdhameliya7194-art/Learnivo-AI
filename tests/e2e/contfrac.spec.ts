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

test('Continued fractions lab: squares, convergents, roots, Pell, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('convergents');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 572');
  await page.getByTestId('lab-continued').click();
  await expect(page).toHaveURL(/\/lab\/contfrac$/);

  await expect(page.getByTestId('cf-answer')).toHaveText('45/16 = [2; 1, 4, 3].');
  await both(page, '/lab/contfrac first term', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Term 1 is 1: 1 square fits into the strip that was left. Stopping here gives 3/1, too large by 0.1875.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('45/16, which is exact.');
  await both(page, '/lab/contfrac squares', findings);

  await page.getByTestId('cf-example-1').click();
  await expect(page.getByTestId('cf-conv').nth(3)).toHaveText('1 → 355/113');
  await page.getByTestId('cf-example-3').click();
  await expect(page.getByTestId('cf-answer')).toHaveText('√13 = [3; 1, 1, 1, 1, 6, 1, 1, 1, 1, …]. The block 1, 1, 1, 1, 6 repeats for ever.');
  await expect(page.getByTestId('cf-line').last()).toContainText('x = 649, y = 180.');
  await both(page, '/lab/contfrac root', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cf-text').fill('√9');
  await expect(page.getByTestId('cf-error')).toHaveText('√9 is the whole number 3. Choose a number that is not a square. Showing the last answer that worked.');
  await expect(page.getByTestId('cf-answer')).toContainText('√13');
  await page.getByTestId('cf-text').fill('sqrt 2');
  await expect(page.getByTestId('cf-error')).toHaveCount(0);
  await expect(page.getByTestId('cf-answer')).toHaveText('√2 = [1; 2, 2, 2, 2, 2, 2, 2, 2, 2, …]. The block 2 repeats for ever.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=contfrac&seed=7');
  const set = practiceSet(7, 5, ['contfrac']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Continued fractions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
