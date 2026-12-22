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

test('Roofline lab: ridge, memory and processor limits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('roofline');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 548');
  await page.getByTestId('lab-roofline').click();
  await expect(page).toHaveURL(/\/lab\/roofline$/);

  await expect(page.getByTestId('rf-answer')).toHaveText('The ridge is at 4 flops per byte. Limited by memory: DAXPY, Stencil. Limited by the processor: MatMul.');
  await expect(page.getByTestId('lab-note')).toContainText('DAXPY: 2 ÷ 24 = 0.08333 flops per byte. min(64, 16 × 0.08333 = 1.333) = 1.333 GFLOP/s.');
  await both(page, '/lab/roofline laptop core', findings);
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('Stencil: 8 ÷ 16 = 0.5 flops per byte. min(64, 16 × 0.5 = 8) = 8 GFLOP/s.');
  await expect(page.getByTestId('lab-note')).toContainText('It reaches this roof even without SIMD.');

  await page.getByTestId('rf-example-1').click();
  await expect(page.getByTestId('lab-note')).toContainText('Measured: 1.2, which is 90% of the roof.');
  await both(page, '/lab/roofline measured', findings);
  await page.getByTestId('rf-example-3').click();
  await expect(page.getByTestId('rf-answer')).toContainText('Exactly at the ridge: Ridge.');

  // Mistakes keep the last answer.
  await page.getByTestId('rf-kernels').fill('Left 1/1 @ 70');
  await expect(page.getByTestId('rf-error')).toHaveText('Left cannot run at 70 GFLOP/s: its roof is 50. Check the peak, the bandwidth or the byte count. Showing the last answer that worked.');
  await expect(page.getByTestId('rf-answer')).toContainText('Exactly at the ridge: Ridge.');
  await page.getByTestId('rf-kernels').fill('Left 1/1 @ 40');
  await expect(page.getByTestId('rf-error')).toHaveCount(0);
  await expect(page.getByTestId('rf-answer')).toHaveText('The ridge is at 2 flops per byte. Limited by memory: Left.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=roofline&seed=7');
  const set = practiceSet(7, 5, ['roofline']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Roofline model');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
