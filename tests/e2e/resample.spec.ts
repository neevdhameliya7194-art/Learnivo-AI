import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The sampling rate lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('sampling rate lab: images, aliases, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multirate');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 811');
  await page.getByTestId('lab-changing').click();
  await expect(page).toHaveURL(/\/lab\/resample$/);

  await expect(page.getByTestId('rs-answer')).toHaveText('8000 Hz × 1/2 = 4000 Hz. With the filter at 2000 Hz, 500 Hz is kept and 3000 Hz is removed.');
  await both(page, '/lab/resample half', findings);
  await page.getByTestId('rs-nofilter').click();
  await expect(page.getByTestId('rs-answer')).toHaveText('8000 Hz × 1/2 = 4000 Hz. Without the filter, a false tone appears at 1000 Hz.');
  await expect(page.getByTestId('rs-table')).toContainText('false');
  await both(page, '/lab/resample alias', findings);
  await page.getByTestId('rs-example-3').click();
  await expect(page.getByTestId('rs-answer')).toHaveText('48000 Hz × 2/3 = 32000 Hz. With the filter at 16000 Hz, 4000, 10000 Hz are kept and 20000 Hz is removed.');
  await expect(page.getByTestId('rs-steps')).toContainText('Images appear at 28000, 38000, 44000 Hz, and every line has 1/2 of its height.');
  await both(page, '/lab/resample two thirds', findings);
  await page.getByTestId('rs-nofilter').click();
  await expect(page.getByTestId('rs-table')).toContainText('real and false');
  await page.getByTestId('rs-filter').click();

  // Mistakes keep the last answer.
  await page.getByTestId('rs-tones').fill('4000 24000');
  await expect(page.getByTestId('rs-error')).toContainText('24000 Hz is not below half the sampling rate (24000 Hz)');
  await expect(page.getByTestId('rs-answer')).toContainText('48000 Hz × 2/3');
  await page.getByTestId('rs-example-2').click();
  await expect(page.getByTestId('rs-error')).toHaveCount(0);
  await expect(page.getByTestId('rs-answer')).toHaveText('8000 Hz × 3/1 = 24000 Hz. With the filter at 4000 Hz, 1000, 2500 Hz are kept.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=resample&seed=7');
  const set = practiceSet(7, 5, ['resample']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Changing the sampling rate');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
