import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The continuous random variables lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Continuous random variables lab: k, moments, interval probability, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('continuous random');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 457');
  await page.getByTestId('lab-continuous').click();
  await expect(page).toHaveURL(/\/lab\/contrv$/);

  await expect(page.getByTestId('cr-answer')).toHaveText('k = 1, mean 0.5, variance 0.05, P(0.25 ≤ X ≤ 0.75) = 0.6875.');
  await expect(page.getByTestId('cr-line').nth(5)).toHaveText('Median: F(m) = 0.5 at m = 0.5');
  await both(page, '/lab/contrv 6x(1 − x)', findings);

  await page.getByTestId('cr-example-1').click();
  await expect(page.getByTestId('cr-answer')).toHaveText('k = 0.1111, mean 2.25, variance 0.3375, P(1 ≤ X ≤ 2) = 0.2593.');
  await expect(page.getByTestId('cr-line').nth(0)).toHaveText('∫ from 0 to 3 of (x²) dx = 9, so k = 1/9 = 0.1111 and f(x) = 0.1111·(x²) on [0, 3], 0 elsewhere');
  await expect(page.getByTestId('cr-line').nth(5)).toHaveText('Median: F(m) = 0.5 at m = 2.381');

  await page.getByTestId('cr-example-2').click();
  await expect(page.getByTestId('cr-answer')).toHaveText('k = 0.25, mean 4, variance 1.333, P(3 ≤ X ≤ 5) = 0.5.');
  await expect(page.getByTestId('cr-line').nth(6)).toHaveText('Mode: f is constant (a uniform distribution), so every x in the range is a mode');
  await both(page, '/lab/contrv uniform', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cr-poly').fill('x - 3');
  await expect(page.getByTestId('cr-error')).toContainText('f(x) is negative at x = 2, so it cannot be a probability density on [2, 6].');
  await expect(page.getByTestId('cr-answer')).toHaveText('k = 0.25, mean 4, variance 1.333, P(3 ≤ X ≤ 5) = 0.5.');
  await page.getByTestId('cr-poly').fill('x');
  await expect(page.getByTestId('cr-error')).toHaveCount(0);
  await expect(page.getByTestId('cr-answer')).toHaveText('k = 0.0625, mean 4.333, variance 1.222, P(3 ≤ X ≤ 5) = 0.5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=contrv&seed=7');
  const set = practiceSet(7, 5, ['contrv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Continuous random variables');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
