import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The moving-average filter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Moving-average filter lab: gain, nulls, delay, noise, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('moving-average');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 810');
  await page.getByTestId('lab-moving-average').click();
  await expect(page).toHaveURL(/\/lab\/movavg$/);

  await expect(page.getByTestId('mv-answer')).toHaveText('A 5-point moving average sampled at 1000 Hz passes 50 Hz with gain 0.904 (−0.8763 dB) and delays every frequency by 2 samples (2 ms). It removes 200 Hz and 400 Hz, is 3 dB down at 90.16 Hz, and divides random noise by √5 = 2.236 (6.99 dB).');
  await expect(page.getByTestId('mv-working')).toHaveText('|H| = |sin(π × 50 × 5 ÷ 1000) ÷ (5 × sin(π × 50 ÷ 1000))| = 0.904');
  await expect(page.getByTestId('mv-nulls')).toHaveText('Removed completely: 200, 400 Hz (every multiple of fs/M = 200 Hz up to fs/2).');
  await expect(page.getByTestId('mv-wave')).toHaveText('From sample 4 on, the output is the input scaled by 0.904 and shifted 2 samples (2 ms) later. Before that the window is still filling.');
  await both(page, '/lab/movavg 5 points', findings);

  // One full cycle of 50 Hz hum fits in 20 samples at 1 kHz: it vanishes.
  await page.getByTestId('mv-example-1').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('A 20-point moving average sampled at 1000 Hz removes 50 Hz completely (gain 0) and delays every frequency by 9.5 samples (9.5 ms). It also removes 100 Hz, 150 Hz and so on up to 500 Hz, is 3 dB down at 22.17 Hz, and divides random noise by √20 = 4.472 (13.01 dB).');
  await expect(page.getByTestId('mv-working')).toHaveText('50 × 20 ÷ 1000 = 1 whole cycle in the window, so the 20 samples average to 0: |H| = 0.');
  await expect(page.getByTestId('mv-nulls')).toHaveText('Removed completely: 50, 100, 150, 200, … , 500 Hz (every multiple of fs/M = 50 Hz up to fs/2).');
  await both(page, '/lab/movavg hum removed', findings);

  await page.getByTestId('mv-example-2').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('An 8-point moving average sampled at 8000 Hz passes 1500 Hz with gain 0.225 (−12.96 dB) and delays every frequency by 3.5 samples (437.5 µs). It removes 1000 Hz, 2000 Hz and so on up to 4000 Hz, is 3 dB down at 446 Hz, and divides random noise by √8 = 2.828 (9.031 dB).');
  await both(page, '/lab/movavg side lobe', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mv-f').fill('5000');
  await expect(page.getByTestId('mv-error')).toHaveText('The signal frequency must be at most half the sampling frequency (4000 Hz); above that it would alias. Showing the last answer that worked.');
  await expect(page.getByTestId('mv-answer')).toContainText('An 8-point moving average sampled at 8000 Hz passes 1500 Hz');
  await page.getByTestId('mv-f').fill('0');
  await page.getByTestId('mv-points').fill('4');
  await page.getByTestId('mv-fs').fill('48000');
  await expect(page.getByTestId('mv-error')).toHaveCount(0);
  await expect(page.getByTestId('mv-answer')).toHaveText('A 4-point moving average sampled at 48000 Hz passes a steady level unchanged (gain 1, 0 dB) and delays every frequency by 1.5 samples (31.25 µs). It removes 12000 Hz and 24000 Hz, is 3 dB down at 5465 Hz, and divides random noise by √4 = 2 (6.021 dB).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=movavg&seed=7');
  const set = practiceSet(7, 5, ['movavg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Moving-average filter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
