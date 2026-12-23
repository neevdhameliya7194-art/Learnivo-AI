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

test('Boosted trees lab: residuals, stumps, learning rate, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('xgboost');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 654');
  await page.getByTestId('lab-boosted').click();
  await expect(page).toHaveURL(/\/lab\/gradboost$/);

  await expect(page.getByTestId('gb-answer')).toHaveText('The mean alone has a mean squared error of 9.5. After 4 trees it is 0.1055.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start with the mean of y: 6. Mean squared error: 9.5.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Tree 1: x < 2.5 gives −3, otherwise 3. Add 0.5 times that. Mean squared error: 2.75.');
  await expect(page.getByTestId('gb-table')).toContainText('4.5');
  await both(page, '/lab/gradboost step', findings);
  await page.getByTestId('gb-example-1').click();
  await expect(page.getByTestId('gb-answer')).toHaveText('The mean alone has a mean squared error of 8.484. After 12 trees it is 0.4625.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('Tree 12: x < 3.5');
  await both(page, '/lab/gradboost hill', findings);
  await page.getByTestId('gb-example-3').click();
  await expect(page.getByTestId('gb-answer')).toContainText('After 12 trees it is 4.522.');

  // Mistakes keep the last answer.
  await page.getByTestId('gb-rate').fill('2');
  await expect(page.getByTestId('gb-error')).toHaveText('The learning rate must be 0.01 to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('gb-answer')).toContainText('4.522');
  await page.getByTestId('gb-rate').fill('0.5');
  await expect(page.getByTestId('gb-error')).toHaveCount(0);
  await expect(page.getByTestId('gb-answer')).toContainText('After 12 trees it is 0.4625.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=gradboost&seed=7');
  const set = practiceSet(7, 5, ['gradboost']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gradient boosting');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
