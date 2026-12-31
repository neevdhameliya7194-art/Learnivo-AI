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

test('Fisher’s exact test lab: exact chances, one and two sides, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lady tasting');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 787');
  await page.getByTestId('lab-fisher’s').click();
  await expect(page).toHaveURL(/\/lab\/fisherexact$/);

  await expect(page.getByTestId('fe-answer')).toHaveText('p = 0.2429, which is above 0.05, so there is not enough evidence that the first group has the higher rate.');
  await expect(page.getByTestId('fe-seen')).toHaveText('1. P(3) = C(4, 3) × C(4, 1) ÷ C(8, 4) = 0.2286.');
  await expect(page.getByTestId('fe-sum')).toHaveText('2. p adds up the table seen and those with more successes in group 1: 0.2286 + 0.01429 = 0.2429.');
  await expect(page.getByTestId('fe-odds')).toHaveText('Odds ratio = (3 × 3) ÷ (1 × 1) = 9.');
  await both(page, '/lab/fisherexact tea', findings);

  await page.getByTestId('fe-tail-two').click();
  await expect(page.getByTestId('fe-answer')).toHaveText('p = 0.4857, which is above 0.05, so there is not enough evidence that the two groups differ.');

  await page.getByTestId('fe-example-1').click();
  await expect(page.getByTestId('fe-answer')).toHaveText('p = 0.03497, which is below 0.05, so there is evidence that the two groups differ.');
  await expect(page.getByTestId('fe-expected')).toContainText('The smallest expected count is 2.625, below 5');
  await both(page, '/lab/fisherexact drug', findings);
  await page.getByTestId('fe-example-2').click();
  await expect(page.getByTestId('fe-answer')).toContainText('p = 0.002759');
  await both(page, '/lab/fisherexact machines', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fe-a').fill('99');
  await expect(page.getByTestId('fe-error')).toHaveText('Each count is a whole number from 0 to 60. Showing the last answer that worked.');
  await expect(page.getByTestId('fe-answer')).toContainText('p = 0.002759');
  await page.getByTestId('fe-a').fill('0');
  await expect(page.getByTestId('fe-error')).toHaveCount(0);
  await expect(page.getByTestId('fe-odds')).toHaveText('Odds ratio = (0 × 3) ÷ (9 × 11) = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fisherexact&seed=7');
  const set = practiceSet(7, 5, ['fisherexact']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fisher’s exact test');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
