import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Goertzel lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Goertzel lab: one bin, wrong bin, two tones, leakage, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('goertzel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 827');
  await page.getByTestId('lab-goertzel').click();
  await expect(page).toHaveURL(/\/lab\/goertzel$/);

  await expect(page.getByTestId('gz-answer')).toHaveText('|X[2]| = 4 (power 16) after 8 samples with coeff = 2cos(2π·2/8) = 0: X[2] = 4 + 0j, the same as the direct DFT.');
  await expect(page.getByTestId('gz-peak')).toHaveText('The strongest bin from 0 to 4 is k = 2 (|X| = 4). Cost for one bin: 8 real multiplications in the loop; a radix-2 FFT of 8 points needs about 12 complex ones for all bins, so Goertzel wins when you need fewer than about 3 bins.');
  await expect(page.getByTestId('gz-rows')).toContainText('−4');
  await both(page, '/lab/goertzel bin 2', findings);

  await page.getByTestId('gz-example-1').click();
  await expect(page.getByTestId('gz-answer')).toHaveText('|X[1]| = 0 (power 0) after 8 samples with coeff = 2cos(2π·1/8) = 1.414: X[1] = 0 + 0j, the same as the direct DFT.');
  await page.getByTestId('gz-example-2').click();
  await expect(page.getByTestId('gz-answer')).toHaveText('|X[3]| = 7.999 (power 63.99) after 16 samples with coeff = 2cos(2π·3/16) = 0.7654: X[3] = 7.999 + 0j, the same as the direct DFT.');
  await page.getByTestId('gz-example-3').click();
  await expect(page.getByTestId('gz-answer')).toHaveText('|X[2]| = 4.772 (power 22.77) after 16 samples with coeff = 2cos(2π·2/16) = 1.414: X[2] = 1 + 4.666j, the same as the direct DFT.');
  await expect(page.getByTestId('gz-peak')).toContainText('The strongest bin from 0 to 8 is k = 3 (|X| = 5.436).');
  await both(page, '/lab/goertzel leakage', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('gz-k').fill('16');
  await expect(page.getByTestId('gz-error')).toHaveText('The bin k is a whole number from 0 to 15 (N = 16). Showing the last answer that worked.');
  await expect(page.getByTestId('gz-answer')).toContainText('|X[2]| = 4.772');
  await page.getByTestId('gz-k').fill('3');
  await expect(page.getByTestId('gz-error')).toHaveCount(0);
  await expect(page.getByTestId('gz-answer')).toHaveText('|X[3]| = 5.436 (power 29.55) after 16 samples with coeff = 2cos(2π·3/16) = 0.7654: X[3] = 1 − 5.344j, the same as the direct DFT.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=goertzel&seed=7');
  const set = practiceSet(7, 5, ['goertzel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Goertzel algorithm');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
