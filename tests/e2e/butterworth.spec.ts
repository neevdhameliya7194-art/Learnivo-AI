import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Butterworth lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Butterworth lab: order, cutoff, poles, high-pass, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('butterworth');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 297');
  await page.getByTestId('lab-butterworth').click();
  await expect(page).toHaveURL(/\/lab\/butterworth$/);

  await expect(page.getByTestId('bw-answer')).toHaveText('A 5th-order Butterworth low-pass filter with fc = 1145 Hz meets the specification: 24.25 dB of loss at 2000 Hz.');
  await expect(page.getByTestId('bw-line').nth(1)).toHaveText('n ≥ log10(99 ÷ 0.2589) ÷ (2 log10 2) = 4.289, so n = 5');
  await expect(page.getByTestId('bw-line').nth(4)).toHaveText('Normalised poles s_k = e^(jπ(2k + n − 1)/2n): −0.309 + j0.9511, −0.809 + j0.5878, −1 + j0, −0.809 − j0.5878, −0.309 − j0.9511');
  await expect(page.getByTestId('bw-factors')).toHaveText('5 poles, 36° apart on the left half of the unit circle: (s + 1)(s² + 0.618s + 1)(s² + 1.618s + 1)');
  await both(page, '/lab/butterworth low-pass', findings);

  await page.getByTestId('bw-example-2').click();
  await expect(page.getByTestId('bw-answer')).toHaveText('A 3rd-order Butterworth low-pass filter with fc = 1001 Hz meets the specification: 41.92 dB of loss at 5000 Hz.');
  await expect(page.getByTestId('bw-factors')).toHaveText('3 poles, 60° apart on the left half of the unit circle: (s + 1)(s² + s + 1)');
  await page.getByTestId('bw-example-3').click();
  await expect(page.getByTestId('bw-answer')).toHaveText('A 3rd-order Butterworth high-pass filter with fc = 1597 Hz meets the specification: 30.26 dB of loss at 500 Hz.');
  await expect(page.getByTestId('bw-line').nth(5)).toHaveText('Normalised prototype denominator: (s + 1)(s² + s + 1); then replace s by ωc ÷ s with ωc = 2πfc = 10030 rad/s');
  await both(page, '/lab/butterworth high-pass', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bw-lowpass').click();
  await expect(page.getByTestId('bw-error')).toHaveText('For a low-pass filter the stopband edge fs must be above the passband edge fp. Showing the last answer that worked.');
  await expect(page.getByTestId('bw-answer')).toHaveText('A 3rd-order Butterworth high-pass filter with fc = 1597 Hz meets the specification: 30.26 dB of loss at 500 Hz.');
  await page.getByTestId('bw-fs').fill('4000');
  await expect(page.getByTestId('bw-error')).toHaveCount(0);
  await page.getByTestId('bw-example-1').click();
  await expect(page.getByTestId('bw-answer')).toHaveText('A 12th-order Butterworth low-pass filter with fc = 21830 Hz meets the specification: 63.11 dB of loss at 40000 Hz.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=butter&seed=7');
  const set = practiceSet(7, 5, ['butter']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Butterworth filter design');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
