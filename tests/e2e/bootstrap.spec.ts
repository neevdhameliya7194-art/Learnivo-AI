import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bootstrap lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('bootstrap lab: mean and median intervals, seeds, the t interval, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bootstrap');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 561');
  await page.getByTestId('lab-bootstrap').click();
  await expect(page).toHaveURL(/\/lab\/bootstrap$/);

  await expect(page.getByTestId('bs-answer')).toHaveText('The sample mean is 14.2; from 1000 resamples the bootstrap standard error is 1.096 and the 95 % percentile interval is 12.1 to 16.4.');
  await expect(page.getByTestId('bs-details')).toContainText('The interval ends are the sorted statistics at ranks 25 and 975 of 1000. Estimated bias: 0.0284.');
  await expect(page.getByTestId('bs-details')).toContainText('For comparison: the ideal bootstrap SE σ̂/√n is 1.094, and the t interval x̄ ± t·s/√n is 11.59 to 16.81.');
  await both(page, '/lab/bootstrap mean', findings);

  // Another seed moves the answer a little.
  await page.getByTestId('bs-seed').fill('2');
  await expect(page.getByTestId('bs-answer')).toHaveText('The sample mean is 14.2; from 1000 resamples the bootstrap standard error is 1.107 and the 95 % percentile interval is 11.9 to 16.4.');
  await page.getByTestId('bs-seed').fill('1');
  await page.getByTestId('bs-stat-median').click();
  await expect(page.getByTestId('bs-answer')).toHaveText('The sample median is 14.5; from 1000 resamples the bootstrap standard error is 1.711 and the 95 % percentile interval is 11 to 17.');
  await expect(page.getByTestId('bs-details')).toContainText('The median has no simple standard error formula');

  await page.getByTestId('bs-example-1').click();
  await expect(page.getByTestId('bs-answer')).toHaveText('The sample median is 2.65; from 2000 resamples the bootstrap standard error is 0.3274 and the 90 % percentile interval is 2.4 to 3.');
  await both(page, '/lab/bootstrap median', findings);

  await page.getByTestId('bs-example-2').click();
  await expect(page.getByTestId('bs-answer')).toHaveText('The sample mean is 5.333; from 500 resamples the bootstrap standard error is 0.706 and the 95 % percentile interval is 4 to 7.');
  await expect(page.getByTestId('bs-details')).toContainText('the t interval x̄ ± t·s/√n is 1.539 to 9.128.');

  // Mistakes keep the last answer.
  await page.getByTestId('bs-b').fill('10');
  await expect(page.getByTestId('bs-error')).toHaveText('The number of resamples B must be a whole number from 20 to 5000. Showing the last answer that worked.');
  await expect(page.getByTestId('bs-answer')).toContainText('The sample mean is 5.333');
  await page.getByTestId('bs-b').fill('500');
  await page.getByTestId('bs-data').fill('4');
  await expect(page.getByTestId('bs-error')).toHaveText('Type at least 2 data values, separated by spaces or commas. Showing the last answer that worked.');
  await page.getByTestId('bs-data').fill('4 7 5');
  await expect(page.getByTestId('bs-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bootstrap&seed=7');
  const set = practiceSet(7, 5, ['bootstrap']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bootstrap confidence interval');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
