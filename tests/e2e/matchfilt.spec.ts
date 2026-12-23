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

test('Matched filter lab: output, peak, SNR, another filter, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('barker');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 605');
  await page.getByTestId('lab-matched').click();
  await expect(page).toHaveURL(/\/lab\/matchfilt$/);

  await expect(page.getByTestId('mf-answer')).toHaveText('The pulse starts at sample 3: the output peaks at n = 9 with 7.2. The best possible SNR is 28 (14.47 dB).');
  await expect(page.getByTestId('lab-note')).toContainText('The pulse is not completely inside yet.');
  await expect(page.getByTestId('mf-side')).toHaveText('Beside the peak, the pulse alone gives at most 14.29% of the peak.');
  for (let i = 0; i < 9; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Pulse laid at samples 3 to 9. y[9] = 1.5·1 + 0.6·1 + 1.2·1 + (−0.7)·(−1) + (−1.4)·(−1) + 0.5·1 + (−1.3)·(−1) = 7.2.');
  await both(page, '/lab/matchfilt radar', findings);

  await page.getByTestId('mf-example-2').click();
  await expect(page.getByTestId('mf-line').nth(4)).toHaveText('The other filter: 8² ÷ 4 = 16. That is 0.5115 dB worse.');
  await expect(page.getByTestId('mf-side')).toContainText('That is a blunt peak');
  await both(page, '/lab/matchfilt other filter', findings);
  await page.getByTestId('mf-example-3').click();
  await expect(page.getByTestId('mf-answer')).toHaveText('No pulse found: the largest output is 2.5, not above half of E = 18. The best possible SNR is 18 (12.55 dB).');

  // Mistakes keep the last answer.
  await page.getByTestId('mf-other').fill('1, 1');
  await expect(page.getByTestId('mf-error')).toHaveText('Other filter: give 4 values, as many as the pulse has. Showing the last answer that worked.');
  await expect(page.getByTestId('mf-answer')).toContainText('No pulse found');
  await page.getByTestId('mf-other').fill('4, 6, 4, 2');
  await expect(page.getByTestId('mf-error')).toHaveCount(0);
  await expect(page.getByTestId('mf-line').nth(4)).toContainText('It is the same filter up to a factor, so nothing is lost.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=matchfilt&seed=7');
  const set = practiceSet(7, 5, ['matchfilt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Matched filter');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
