import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The signal operations lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Signal operations lab: fold and shift, compression, even and odd parts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('reversal');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 399');
  await page.getByTestId('lab-signal').click();
  await expect(page).toHaveURL(/\/lab\/sigops$/);

  await expect(page.getByTestId('so-answer')).toHaveText('y[n] = x[2 − n] = 4, 3, 2, 1 for n = −1 to 2.');
  await expect(page.getByTestId('so-step-1')).toHaveText('2. Shift first: v[n] = x[n + 2] moves x 2 steps to the left: 1, 2, 3, 4 for n = −2 to 1.');
  await expect(page.getByTestId('so-step-4')).toHaveText('5. Even part xe[n] = (x[n] + x[−n])/2 = 2, 1.5, 1, 1, 1, 1.5, 2 for n = −3 to 3; odd part xo[n] = (x[n] − x[−n])/2 = −2, −1.5, −1, 0, 1, 1.5, 2 for n = −3 to 3. Adding them gives x back.');
  await expect(page.getByTestId('so-energy')).toHaveText('Energy: x has 30, y has 30.');
  await both(page, '/lab/sigops fold and shift', findings);

  await page.getByTestId('so-example-2').click();
  await expect(page.getByTestId('so-answer')).toHaveText('y[n] = x[2n] = 2, 4, 6 for n = −1 to 1.');
  await expect(page.getByTestId('so-energy')).toHaveText('Energy: x has 140, y has 56.');
  await page.getByTestId('so-example-3').click();
  await expect(page.getByTestId('so-answer')).toHaveText('y[n] = x[1 − 2n] = −2, 1, 3, 2 for n = −1 to 2.');
  await both(page, '/lab/sigops fold and compress', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('so-k').fill('0');
  await expect(page.getByTestId('so-error')).toHaveText('k is a whole number from −3 to 3, not 0 (negative k folds the signal, |k| > 1 compresses it). Showing the last answer that worked.');
  await expect(page.getByTestId('so-answer')).toContainText('x[1 − 2n]');
  await page.getByTestId('so-samples').fill('1 2 3 4');
  await page.getByTestId('so-start').fill('−1');
  await page.getByTestId('so-k').fill('1');
  await page.getByTestId('so-m').fill('−2');
  await expect(page.getByTestId('so-error')).toHaveCount(0);
  await expect(page.getByTestId('so-answer')).toHaveText('y[n] = x[n − 2] = 1, 2, 3, 4 for n = 1 to 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sigops&seed=7');
  const set = practiceSet(7, 5, ['sigops']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Signal operations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
