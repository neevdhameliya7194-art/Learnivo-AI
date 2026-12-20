import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The CPU burst prediction lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('CPU burst prediction lab: exponential averaging, weights, best α, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('exponential averaging');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 422');
  await page.getByTestId('lab-burst').click();
  await expect(page).toHaveURL(/\/lab\/burstpred$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('With α = 0.5 and a first guess τ(1) = 10 ms, the next CPU burst is predicted to be 12 ms. τ(8) = α·t(7) + (1 − α)·τ(7) = 0.5 × 13 + 0.5 × 11 = 12 ms. Over the 7 measured bursts the mean absolute error is 3.429 ms; of α = 0, 0.1, …, 1 the smallest error, 2.714 ms, comes with α = 1.');
  await expect(page.getByTestId('bp-steps')).toContainText('−4');
  await expect(page.getByTestId('bp-best')).toHaveText('For these bursts α = 1 had the smallest mean error, 2.714 ms. That is hindsight: a scheduler has to pick α before the bursts arrive.');
  await both(page, '/lab/burstpred textbook', findings);

  await page.getByTestId('bp-example-1').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('With α = 0.2 and a first guess τ(1) = 10 ms, the next CPU burst is predicted to be 9.919 ms. τ(8) = α·t(7) + (1 − α)·τ(7) = 0.2 × 13 + 0.8 × 9.149 = 9.919 ms. Over the 7 measured bursts the mean absolute error is 4.253 ms; of α = 0, 0.1, …, 1 the smallest error, 2.714 ms, comes with α = 1.');
  await page.getByTestId('bp-example-2').click();
  await expect(page.getByTestId('bp-answer')).toContainText('predicted to be 6.293 ms');
  await expect(page.getByTestId('bp-answer')).toContainText('the smallest error, 3.5 ms, comes with α = 0.');
  await page.getByTestId('bp-example-3').click();
  await expect(page.getByTestId('bp-answer')).toContainText('α = 1 trusts only the last burst, so the next prediction is simply t(6) = 9 ms.');
  await both(page, '/lab/burstpred alpha 1', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bp-example-0').click();
  await page.getByTestId('bp-alpha').fill('1.5');
  await expect(page.getByTestId('bp-error')).toHaveText('α is a number from 0 to 1, such as 0.5. Showing the last answer that worked.');
  await expect(page.getByTestId('bp-answer')).toContainText('predicted to be 12 ms');
  await page.getByTestId('bp-alpha').fill('0.5');
  await page.getByTestId('bp-bursts').fill('6 4 6 4 13 13 13 20');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-answer')).toContainText('τ(9) = α·t(8) + (1 − α)·τ(8) = 0.5 × 20 + 0.5 × 12 = 16 ms.');
  await page.getByTestId('bp-bursts').fill('6 0');
  await expect(page.getByTestId('bp-error')).toHaveText('"0" is not a burst length. Each burst is a number of milliseconds above 0 and at most 10000. Showing the last answer that worked.');
  await expect(page.getByTestId('bp-answer')).toContainText('= 16 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=burstpred&seed=7');
  const set = practiceSet(7, 5, ['burstpred']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Burst prediction for SJF');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
