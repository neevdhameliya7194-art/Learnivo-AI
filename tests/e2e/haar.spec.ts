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

test('Haar wavelet lab: levels, threshold, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wavelet');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 552');
  await page.getByTestId('lab-haar').click();
  await expect(page).toHaveURL(/\/lab\/haar$/);

  await expect(page.getByTestId('hw-answer')).toHaveText('0 of the 4 coefficients are 0. The signal is rebuilt exactly.');
  await expect(page.getByTestId('lab-note')).toHaveText('Level 1, first pair 9 and 7: a = (9 + 7) ÷ √2 = 11.31, d = (9 − 7) ÷ √2 = 1.414. Averages: 11.31, 5.657. Details: 1.414, −1.414.');
  await expect(page.getByTestId('hw-line').first()).toContainText('12, 4, 1.414, −1.414.');
  await both(page, '/lab/haar four samples', findings);
  await page.getByTestId('hw-threshold').fill('2');
  await expect(page.getByTestId('hw-answer')).toHaveText('2 of the 4 coefficients are 0 after dropping 2. The rebuilt signal keeps 97.56% of the energy.');
  await expect(page.getByTestId('hw-line').last()).toContainText('Rebuilt: 8, 8, 4, 4.');

  await page.getByTestId('hw-example-2').click();
  await expect(page.getByTestId('hw-answer')).toContainText('of the 16 coefficients');
  await both(page, '/lab/haar slow wave', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hw-samples').fill('9 7 3');
  await expect(page.getByTestId('hw-error')).toHaveText('Type 2, 4, 8 or 16 samples; there are 3. Showing the last answer that worked.');
  await expect(page.getByTestId('hw-answer')).toContainText('of the 16 coefficients');
  await page.getByTestId('hw-samples').fill('5 5 5 5');
  await expect(page.getByTestId('hw-error')).toHaveCount(0);
  await expect(page.getByTestId('hw-answer')).toHaveText('3 of the 4 coefficients are 0. The signal is rebuilt exactly.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=haar&seed=7');
  const set = practiceSet(7, 5, ['haar']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Haar wavelet transform');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
