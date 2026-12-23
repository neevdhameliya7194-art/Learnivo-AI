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

test('DCT lab: coefficients, rounding, rebuilding, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('jpeg');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 586');
  await page.getByTestId('lab-dct').click();
  await expect(page).toHaveURL(/\/lab\/dct$/);

  await expect(page.getByTestId('dc-answer')).toHaveText('5 of the 8 coefficients are left. The rebuilt signal is off by 3.16 (root mean square).');
  await expect(page.getByTestId('dc-line').nth(2)).toHaveText('All coefficients: 177.5, −14.43, −5.655, −6.741, 7.071, −3.083, −0.7189, 2.413.');
  await expect(page.getByTestId('dc-line').nth(3)).toHaveText('Divided by 10 and rounded: 18, −1, −1, −1, 1, 0, 0, 0. 3 of 8 are 0 and cost almost nothing to store.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Add X[1] = −1 × 10 = −10: a cosine with 1 half-wave across the samples.');
  await both(page, '/lab/dct photo', findings);

  await page.getByTestId('dc-example-1').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('7 of the 8 coefficients are left. The rebuilt signal is off by 0.6625 (root mean square).');
  await page.getByTestId('dc-example-2').click();
  await expect(page.getByTestId('dc-line').nth(6)).toHaveText('The first 2 coefficients hold 99.76% of the energy (the sum of squares).');
  await page.getByTestId('dc-example-3').click();
  await expect(page.getByTestId('dc-answer')).toHaveText('5 of the 8 coefficients are left. The rebuilt signal is off by 2.176 (root mean square).');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/dct edge', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dc-samples').fill('0 0 0');
  await expect(page.getByTestId('dc-error')).toHaveText('Every sample is 0, so there is nothing to transform. Showing the last answer that worked.');
  await expect(page.getByTestId('dc-answer')).toContainText('off by 2.176');
  await page.getByTestId('dc-samples').fill('7 7 7 7');
  await page.getByTestId('dc-step').fill('1');
  await expect(page.getByTestId('dc-error')).toHaveCount(0);
  await expect(page.getByTestId('dc-answer')).toHaveText('1 of the 4 coefficients is left. The rebuilt signal is exact.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dct&seed=7');
  const set = practiceSet(7, 5, ['dct']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Discrete cosine transform');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
