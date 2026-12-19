import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The delta modulation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Delta modulation lab: tracking, slope overload, granular noise, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('slope overload');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 407');
  await page.getByTestId('lab-delta').click();
  await expect(page).toHaveURL(/\/lab\/deltamod$/);

  await expect(page.getByTestId('dm-answer')).toHaveText("No slope overload: the staircase climbs up to 6400 V/s, enough for the sine's 6283 V/s. The bit rate is 64 kbit/s.");
  await expect(page.getByTestId('dm-line').nth(3)).toHaveText('Smallest step without overload Δmin = 2π·fm·Am/fs = 0.09817 V; largest amplitude for Δ = 0.1 V is Δ·fs/(2π·fm) = 1.019 V');
  await expect(page.getByTestId('dm-line').nth(5)).toHaveText('Best SNR (Am at the limit, filter W = fm) = 3·fs³/(8π²·fm³) = 9960 = 39.98 dB');
  await expect(page.getByTestId('dm-bits')).toHaveText('First bits: 10111111111011011001001000000000');
  await both(page, '/lab/deltamod tracking', findings);

  await page.getByTestId('dm-example-1').click();
  await expect(page.getByTestId('dm-answer')).toHaveText('Slope overload: the staircase climbs at most 8000 V/s but the sine needs 12570 V/s. Use Δ ≥ 0.3927 V or keep Am ≤ 1.273 V.');
  await expect(page.getByTestId('dm-line').nth(6)).toHaveText('Over one period the staircase is at most 0.6642 V from the sine; 7 of 33 samples are more than one step behind');
  await both(page, '/lab/deltamod overload', findings);

  // The cure: a step of at least Δmin.
  await page.getByTestId('dm-step').fill('0.4');
  await expect(page.getByTestId('dm-answer')).toHaveText("No slope overload: the staircase climbs up to 12800 V/s, enough for the sine's 12570 V/s. The bit rate is 32 kbit/s.");

  await page.getByTestId('dm-example-2').click();
  await expect(page.getByTestId('dm-bits')).toHaveText('First bits: 10101011010110101010101010101001');
  await expect(page.getByTestId('dm-line').nth(4)).toHaveText('Granular noise power ≈ Δ²/3 = 0.01333 V² (the error swings evenly over ±Δ)');

  // Mistakes keep the last answer.
  await page.getByTestId('dm-fs').fill('1');
  await expect(page.getByTestId('dm-error')).toHaveText('Sample at least 4 times per message period (fs ≥ 4·fm); delta modulation needs fs far above the Nyquist rate. Showing the last answer that worked.');
  await expect(page.getByTestId('dm-answer')).toHaveText("No slope overload: the staircase climbs up to 8000 V/s, enough for the sine's 1571 V/s. The bit rate is 40 kbit/s.");
  await page.getByTestId('dm-fs').fill('40');
  await expect(page.getByTestId('dm-error')).toHaveCount(0);
  await page.getByTestId('dm-step').fill('abc');
  await expect(page.getByTestId('dm-error')).toHaveText('Enter the step size Δ (V) as a number. Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=deltamod&seed=7');
  const set = practiceSet(7, 5, ['deltamod']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Delta modulation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
