import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Legendre polynomials lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Legendre polynomials lab: recurrence, series, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('legendre polynomials');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 780');
  await page.getByTestId('lab-legendre').click();
  await expect(page).toHaveURL(/\/lab\/legendrepoly$/);

  await expect(page.getByTestId('lg-answer')).toHaveText('P3(x) = (5x³ − 3x)/2, and P3(0.5) = −0.4375.');
  await expect(page.getByTestId('lg-recurrence')).toContainText('P2 = (3·x·P1 − 1·P0)/2 = (3 × 0.5 × 0.5 − 1 × 1)/2 = −0.125.');
  await expect(page.getByTestId('lg-series')).toHaveText('x³ = (2/5)P3 + (3/5)P1');
  await expect(page.getByTestId('lg-norm')).toHaveText('The integral of P3² from −1 to 1 is 2/(2 × 3 + 1) = 2/7.');
  await both(page, '/lab/legendrepoly P3', findings);
  await page.getByTestId('lg-example-2').click();
  await expect(page.getByTestId('lg-answer')).toHaveText('P6(x) = (231x⁶ − 315x⁴ + 105x² − 5)/16, and P6(0.9) = −0.2412.');
  await expect(page.getByTestId('lg-series')).toHaveText('x⁴ = (8/35)P4 + (4/7)P2 + (1/5)P0');
  await both(page, '/lab/legendrepoly P6', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lg-x').fill('1.5');
  await expect(page.getByTestId('lg-error')).toContainText('x is a number from −1 to 1.');
  await expect(page.getByTestId('lg-answer')).toContainText('P6(0.9)');
  await page.getByTestId('lg-example-1').click();
  await expect(page.getByTestId('lg-error')).toHaveCount(0);
  await expect(page.getByTestId('lg-series')).toHaveText('2x³ + 7x² + 6x + 4 = (4/5)P3 + (14/3)P2 + (36/5)P1 + (19/3)P0');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=legendrepoly&seed=7');
  const set = practiceSet(7, 5, ['legendrepoly']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Legendre polynomials');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
