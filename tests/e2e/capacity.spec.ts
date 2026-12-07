import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The channel capacity lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('channel capacity lab: Shannon, Nyquist, PCM, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-channel').click();
  await expect(page).toHaveURL(/\/lab\/capacity$/);

  // Shannon: the telephone line from the textbook.
  await expect(page.getByTestId('cap-answer')).toHaveText('Capacity = 34.88 kbps');
  await expect(page.getByTestId('cap-step').first()).toHaveText('1. C = B × log₂(1 + S/N) = 3 kHz × log₂(3163) = 3 kHz × 11.63 = 34.88 kbps.');
  await both(page, '/lab/capacity shannon', findings);
  await page.getByTestId('cap-example-1').click();
  await expect(page.getByTestId('cap-answer')).toHaveText('Capacity = 6 Mbps');
  await page.getByTestId('cap-example-2').click();
  await expect(page.getByTestId('cap-answer')).toHaveText('Capacity = 39.87 kbps');
  await expect(page.getByTestId('cap-step').first()).toHaveText('1. S/N as a ratio = 10^(dB ÷ 10) = 10^(30 ÷ 10) = 1000.');
  // A mistake keeps the last answer on screen.
  await page.getByTestId('cap-bandwidth').fill('3 kbps');
  await expect(page.getByTestId('cap-error')).toContainText('"kbps" is not a frequency unit.');
  await expect(page.getByTestId('cap-answer')).toHaveText('Capacity = 39.87 kbps');

  // Nyquist.
  await page.getByTestId('cap-tab-nyquist').click();
  await expect(page.getByTestId('cap-answer')).toHaveText('Maximum bit rate = 12 kbps');
  await page.getByTestId('nyq-levels').fill('3');
  await expect(page.getByTestId('cap-note')).toContainText('3 is not a power of 2');
  await page.getByTestId('nyq-levels').fill('1');
  await expect(page.getByTestId('cap-error')).toHaveText('The number of signal levels must be a whole number from 2 to 65536. Showing the last answer that worked.');
  await both(page, '/lab/capacity nyquist', findings);

  // PCM.
  await page.getByTestId('cap-tab-pcm').click();
  await expect(page.getByTestId('cap-answer')).toHaveText('Bit rate = 64 kbps, sampled at 8 kHz');
  await expect(page.getByTestId('cap-step')).toHaveCount(4);
  await page.getByTestId('pcm-example-1').click();
  await expect(page.getByTestId('cap-answer')).toHaveText('Bit rate = 705.6 kbps, sampled at 44.1 kHz');
  await both(page, '/lab/capacity pcm', findings);

  // Practise: answers typed with "kbps" are accepted.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=capacity&seed=7');
  const set = practiceSet(7, 5, ['capacity']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Channel capacity and bit rate');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
