import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The mean value theorem lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Mean value theorem lab: Rolle, Lagrange, the working, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('parallel tangent');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 553');
  await page.getByTestId('lab-mean').click();
  await expect(page).toHaveURL(/\/lab\/mvt$/);

  await expect(page.getByTestId('mv-answer')).toHaveText('Rolle’s theorem: f(1) = f(3) = 0, so f′(c) = 0 at c = 1.423 and 2.577.');
  await expect(page.getByTestId('mv-derivative')).toHaveText('f′(x) = 3x² − 12x + 11');
  await expect(page.getByTestId('mv-line-3')).toHaveText('Solve 3c² − 12c + 11 = 0 for c in (1, 3).');
  await both(page, '/lab/mvt rolle', findings);

  await page.getByTestId('mv-example-1').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('Lagrange’s mean value theorem: the chord slope is 3, and f′(c) = 3 at c = 1.155.');
  await expect(page.getByTestId('mv-line-2')).toHaveText('Slope of the chord = (f(b) − f(a))/(b − a) = (6 − 0)/(2 − 0) = 3.');
  await page.getByTestId('mv-example-3').click();
  await expect(page.getByTestId('mv-answer')).toHaveText('Rolle’s theorem: f(−2) = f(2) = 8, so f′(c) = 0 at c = −1, 0 and 1.');
  await both(page, '/lab/mvt three points', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mv-example-1').click();
  await page.getByTestId('mv-poly').fill('x^5');
  await expect(page.getByTestId('mv-error')).toHaveText('Use powers of x up to x^4. Showing the last answer that worked.');
  await expect(page.getByTestId('mv-answer')).toContainText('the chord slope is 3');
  await page.getByTestId('mv-poly').fill('x^3 − x');
  await page.getByTestId('mv-b').fill('0');
  await expect(page.getByTestId('mv-error')).toHaveText('b must be greater than a. Showing the last answer that worked.');
  await page.getByTestId('mv-b').fill('1');
  await expect(page.getByTestId('mv-error')).toHaveCount(0);
  await expect(page.getByTestId('mv-answer')).toHaveText('Rolle’s theorem: f(0) = f(1) = 0, so f′(c) = 0 at c = 0.5774.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mvt&seed=7');
  const set = practiceSet(7, 5, ['mvt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Mean value theorems');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
