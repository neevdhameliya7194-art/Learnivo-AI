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

test('Fault level lab: per-unit sums, busbars, base, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fault level');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 586');
  await page.getByTestId('lab-short-circuit').click();
  await expect(page).toHaveURL(/\/lab\/faultlevel$/);

  await expect(page.getByTestId('fl-answer')).toHaveText('Three-phase fault at the end, 132 kV: 1.093 kA, a fault level of 250 MVA (X = 0.4 pu).');
  await expect(page.getByTestId('fl-line').nth(2)).toHaveText('Line: 17.42 × 100 ÷ 132² = 0.1 pu.');
  await both(page, '/lab/faultlevel station', findings);
  await page.getByTestId('fl-example-1').click();
  await expect(page.getByTestId('fl-answer')).toHaveText('Three-phase fault at the end, 11 kV: 4.214 kA, a fault level of 80.29 MVA (X = 1.245 pu).');
  await expect(page.getByTestId('fl-line').nth(1)).toHaveText('Transformer 1: 0.12 × 100 ÷ 50 = 0.24 pu, and 2 side by side give 0.12 pu.');
  await expect(page.getByTestId('fl-table')).toContainText('Transformer 2');
  await both(page, '/lab/faultlevel town', findings);
  // Another base changes the per-unit values, but not the current.
  await page.getByTestId('fl-base').fill('50');
  await expect(page.getByTestId('fl-answer')).toHaveText('Three-phase fault at the end, 11 kV: 4.214 kA, a fault level of 80.29 MVA (X = 0.6227 pu).');
  await page.getByTestId('fl-example-2').click();
  await expect(page.getByTestId('fl-answer')).toHaveText('Three-phase fault at the end, 0.415 kV: 25.76 kA, a fault level of 18.52 MVA (X = 0.054 pu).');
  await page.getByTestId('fl-example-3').click();
  await expect(page.getByTestId('fl-answer')).toContainText('33 kV: 3.803 kA');
  await both(page, '/lab/faultlevel generators', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fl-parts').fill('gen 25 11 15\ntr 50 33/132 8');
  await expect(page.getByTestId('fl-error')).toHaveText('Line 2: the transformer starts at 33 kV, but the part before it ends at 11 kV. Showing the last answer that worked.');
  await expect(page.getByTestId('fl-answer')).toContainText('33 kV: 3.803 kA');
  await page.getByTestId('fl-parts').fill('gen 25 11 15');
  await expect(page.getByTestId('fl-error')).toHaveCount(0);
  await expect(page.getByTestId('fl-answer')).toHaveText('Three-phase fault at the end, 11 kV: 8.748 kA, a fault level of 166.7 MVA (X = 0.3 pu).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=faultlevel&seed=7');
  const set = practiceSet(7, 5, ['faultlevel']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fault level by per unit');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
