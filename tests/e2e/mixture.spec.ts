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

test('Gaussian mixture lab: shares, rounds, three groups, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('expectation–maximisation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 575');
  await page.getByTestId('lab-gaussian').click();
  await expect(page).toHaveURL(/\/lab\/mixture$/);

  await expect(page.getByTestId('gm-answer')).toHaveText('After 3 rounds: 44.4% around 1.75 (spread 0.559) and 55.6% around 7 (spread 0.7071).');
  await expect(page.getByTestId('gm-line').nth(2)).toHaveText('Its centre is the average with the shares as weights: 7.011 ÷ 3.954 = 1.773. Its spread becomes 0.6758.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 1: the centres move to 1.773 and 6.934, and the shares are worked out again. Log-likelihood −15.3.');
  await both(page, '/lab/mixture two groups', findings);

  await page.getByTestId('gm-example-1').click();
  await expect(page.getByTestId('gm-answer')).toHaveText('After 50 rounds: 59.1% around 160.9 (spread 6.744) and 40.9% around 177.1 (spread 5.538).');
  await expect(page.getByTestId('gm-line').nth(4)).toHaveText('Hardest to place: 170, with shares 51.9% and 48.1%.');
  await page.getByTestId('gm-example-2').click();
  await expect(page.getByTestId('gm-answer')).toHaveText('After 5 rounds: 33.3% around 2 (spread 0.7071), 33.3% around 10 (spread 0.7071) and 33.3% around 20 (spread 0.7071).');
  await expect(page.getByTestId('gm-line').nth(0)).toHaveText('E-step at the start, for the first point 1: shares 99.9%, 0.127% and under 0.01%.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/mixture three groups', findings);
  await page.getByTestId('gm-example-4').click();
  await expect(page.getByTestId('gm-line').nth(6)).toHaveText('One group shrank onto too few points. Its spread is held at 0.99, a hundredth of the range.');

  // Mistakes keep the last answer.
  await page.getByTestId('gm-means').fill('3, 3');
  await expect(page.getByTestId('gm-error')).toHaveText('The starting centres must differ. Equal groups would stay equal for ever. Showing the last answer that worked.');
  await expect(page.getByTestId('gm-answer')).toContainText('16.7% around 100');
  await page.getByTestId('gm-example-3').click();
  await expect(page.getByTestId('gm-error')).toHaveCount(0);
  await expect(page.getByTestId('gm-answer')).toHaveText('After 1 round: 75% around 4.54 (spread 3.654) and 25% around 10.38 (spread 0.5958).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mixture&seed=7');
  const set = practiceSet(7, 5, ['mixture']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Gaussian mixture (EM)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
