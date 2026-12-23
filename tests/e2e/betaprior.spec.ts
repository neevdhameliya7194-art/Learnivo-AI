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

test('Bayesian updating lab: batches, priors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('credible');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 574');
  await page.getByTestId('lab-bayesian').click();
  await expect(page).toHaveURL(/\/lab\/betaprior$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('After 50 of 80, p is about 0.619, and lies between 0.5134 and 0.7193 with 95% probability.');
  await expect(page.getByTestId('lab-note')).toHaveText('Before any data: Beta(2, 2). The best guess for p is 0.5.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Batch 1: 7 of 10. Add 7 to a and 3 to b: Beta(9, 5). The best guess moves from 0.5 to 0.6429.');
  await expect(page.getByTestId('bp-line').nth(7)).toHaveText('Chance that p is above 0.5: 98.62%. Before the data it was 50%.');
  await both(page, '/lab/betaprior coin', findings);

  await page.getByTestId('bp-example-2').click();
  await expect(page.getByTestId('bp-line').nth(4)).toHaveText('The mean is a mix: 90.91% prior mean and 9.091% share in the data.');
  await page.getByTestId('bp-example-3').click();
  await expect(page.getByTestId('bp-line').nth(1)).toHaveText('All data: 1 success in 200 trials, a share of 0.005.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/betaprior rare faults', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bp-data').fill('8/7');
  await expect(page.getByTestId('bp-error')).toHaveText('8/7 has more successes than trials. Showing the last answer that worked.');
  await expect(page.getByTestId('bp-answer')).toContainText('After 1 of 200');
  await page.getByTestId('bp-data').fill('0/10');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-answer')).toContainText('After 0 of 10, p is about 0.05,');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=betaprior&seed=7');
  const set = practiceSet(7, 5, ['betaprior']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bayesian updating');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
