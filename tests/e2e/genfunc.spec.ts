import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The generating functions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Generating functions lab: bounded variables, coins, dice, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('generating');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-generating').click();
  await expect(page).toHaveURL(/\/lab\/genfunc$/);

  await expect(page.getByTestId('gf-answer')).toHaveText('There are 10 solutions: the coefficient of x⁶ in the product of the 3 factors is 10.');
  await expect(page.getByTestId('gf-product')).toHaveText('(1 + x + x² + x³) × (1 + x + x² + x³) × (1 + x + x² + x³)');
  await expect(page.getByTestId('gf-ie')).toHaveText('Start with C(6 + 2, 2) = 28 solutions with no upper limits, then remove those that break a limit (inclusion–exclusion): 28 − 18 = 10.');
  await expect(page.getByTestId('gf-partial')).toContainText('12');
  await both(page, '/lab/genfunc bounded', findings);

  await page.getByTestId('gf-example-1').click();
  await expect(page.getByTestId('gf-answer')).toHaveText('There are 10 solutions: the coefficient of x¹⁰ in the product of the 3 factors is 10.');
  await expect(page.getByTestId('gf-series-2')).toHaveText('x₃: 1 + x⁵ + x¹⁰ + …');
  await expect(page.getByTestId('gf-ie')).toHaveCount(0);
  await both(page, '/lab/genfunc coins', findings);

  await page.getByTestId('gf-example-3').click();
  await expect(page.getByTestId('gf-answer')).toHaveText('There are 27 solutions: the coefficient of x¹⁰ in the product of the 3 factors is 27.');
  await expect(page.getByTestId('gf-ie')).toHaveText('Subtract the lower limits: n′ = 7. Start with C(7 + 2, 2) = 36 solutions with no upper limits, then remove those that break a limit (inclusion–exclusion): 36 − 9 = 27.');

  await page.getByTestId('gf-example-4').click();
  await expect(page.getByTestId('gf-answer')).toHaveText('There are 6 solutions: the coefficient of x⁷ in the product of the 3 factors is 6.');

  // Mistakes keep the last answer.
  await page.getByTestId('gf-factors').fill('0..3\n5..2');
  await expect(page.getByTestId('gf-error')).toHaveText('Line 2: the lower limit 5 is above the upper limit 2. Showing the last answer that worked.');
  await expect(page.getByTestId('gf-answer')).toContainText('There are 6 solutions');
  await page.getByTestId('gf-factors').fill('0..3\n0..3\n0..3');
  await page.getByTestId('gf-n').fill('5');
  await expect(page.getByTestId('gf-error')).toHaveCount(0);
  await expect(page.getByTestId('gf-answer')).toHaveText('There are 12 solutions: the coefficient of x⁵ in the product of the 3 factors is 12.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=genfunc&seed=7');
  const set = practiceSet(7, 5, ['genfunc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Generating functions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
