import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The correlation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Correlation lab: lags, delay of an echo, autocorrelation, stepping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('autocorrelation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 361');
  await page.getByTestId('lab-cross-correlation').click();
  await expect(page).toHaveURL(/\/lab\/xcorr$/);

  const FIRST = 'Peak r_xy[1] = 5: x looks like y delayed by 1 sample. Normalised peak 0.9449.';
  await expect(page.getByTestId('xc-answer')).toHaveText(FIRST);
  await expect(page.getByTestId('xc-line').nth(3)).toHaveText('l = 1: 2×1 + 3×1 = 5');
  await expect(page.getByTestId('lab-note')).toHaveText('l = −1: x[0] y[1] = 1×1 = 1');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('xc-step')).toHaveText('Lag 1: r_xy[1] = 5');
  await expect(page.getByTestId('lab-note')).toHaveText('l = 1: x[1] y[0] = 2×1 + x[2] y[1] = 3×1 = 5');
  await both(page, '/lab/xcorr short pair', findings);

  await page.getByTestId('xc-example-1').click();
  await expect(page.getByTestId('xc-answer')).toHaveText('Peak r_xy[3] = 15: x looks like y delayed by 3 samples. Normalised peak 1.');
  await expect(page.getByTestId('xc-line').nth(6)).toHaveText('l = 2: 0×1 + 1×3 + 3×(−2) + −2×1 = −5');
  await page.getByTestId('xc-example-2').click();
  await expect(page.getByTestId('xc-answer')).toHaveText('r_xx[0] = 30, the energy of x, is the largest value; the autocorrelation is even, r_xx[−l] = r_xx[l], and the next largest is r_xx[±1] = 20.');
  await expect(page.getByTestId('xc-y')).toHaveCount(0);
  await page.getByTestId('xc-example-3').click();
  await expect(page.getByTestId('xc-answer')).toHaveText('r_xx[0] = 7, the energy of x, is the largest value; the autocorrelation is even, r_xx[−l] = r_xx[l], and the next largest is r_xx[±1] = 0.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('xc-step')).toHaveText('Lag 6: r_xx[6] = −1');
  await both(page, '/lab/xcorr barker', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('xc-example-0').click();
  await page.getByTestId('xc-y').fill('1, q');
  await expect(page.getByTestId('xc-error')).toContainText('y[n]: "q" is not a number. Showing the last answer that worked.');
  await expect(page.getByTestId('xc-answer')).toHaveText(FIRST);
  await page.getByTestId('xc-y').fill('1, 1');
  await expect(page.getByTestId('xc-error')).toHaveCount(0);
  await page.getByTestId('xc-mode-auto').click();
  await expect(page.getByTestId('xc-answer')).toHaveText('r_xx[0] = 14, the energy of x, is the largest value; the autocorrelation is even, r_xx[−l] = r_xx[l], and the next largest is r_xx[±1] = 8.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=xcorr&seed=7');
  const set = practiceSet(7, 5, ['xcorr']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cross-correlation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
