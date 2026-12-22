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

test('Cellular frequency reuse lab: cluster, reuse distance, SIR, sectors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('honeycomb');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 555');
  await page.getByTestId('lab-cellular').click();
  await expect(page).toHaveURL(/\/lab\/cellular$/);

  await expect(page.getByTestId('cr-answer')).toHaveText('N = 7: about 70 channels in each cell, the same channels again 9.165 km away, and an SIR of 18.66 dB, enough for the 18 dB wanted.');
  await expect(page.getByTestId('cr-line').nth(1)).toHaveText('Reuse distance: D = R√(3N) = 2 × √21 = 9.165 km, so D/R = 4.583.');
  await both(page, '/lab/cellular seven', findings);

  await page.getByTestId('cr-example-2').click();
  await expect(page.getByTestId('cr-answer')).toContainText('an SIR of 12.05 dB, too low for the 15 dB wanted.');
  await expect(page.getByTestId('cr-line').nth(5)).toHaveText('For 15 dB the smallest cluster is N = 12 (i = 2, j = 2), which gives 15.56 dB.');
  await page.getByTestId('cr-sectors-3').click();
  await expect(page.getByTestId('cr-answer')).toContainText('an SIR of 16.82 dB, enough for the 15 dB wanted.');
  await both(page, '/lab/cellular sectors', findings);
  await page.getByTestId('cr-i-4').click();
  await page.getByTestId('cr-j-4').click();
  await expect(page.getByTestId('cr-answer')).toContainText('N = 48: about 7.5 channels in each cell');
  await both(page, '/lab/cellular large cluster', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cr-channels').fill('20');
  await expect(page.getByTestId('cr-error')).toHaveText('20 channels are too few for 48 cells of 3 sectors. Each needs at least one. Showing the last answer that worked.');
  await expect(page.getByTestId('cr-answer')).toContainText('N = 48');
  await page.getByTestId('cr-channels').fill('960');
  await expect(page.getByTestId('cr-error')).toHaveCount(0);
  await expect(page.getByTestId('cr-answer')).toContainText('about 20 channels in each cell');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cellular&seed=7');
  const set = practiceSet(7, 5, ['cellular']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cellular frequency reuse');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
