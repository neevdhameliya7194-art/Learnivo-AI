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

test('Exact equations lab: the test, integrating factors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('integrating factor');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 561');
  await page.getByTestId('lab-exact').click();
  await expect(page).toHaveURL(/\/lab\/exactode$/);

  await expect(page.getByTestId('ex-answer')).toHaveText('Exact. Solution: x²y + 3x + 2y² = C, with C = 6 through (1, 1).');
  await expect(page.getByTestId('ex-line').last()).toHaveText('Through (1, 1): C = 6, and the slope there is −M/N = −1.');
  await both(page, '/lab/exactode exact', findings);
  await page.getByTestId('ex-example-2').click();
  await expect(page.getByTestId('ex-answer')).toHaveText('Not exact, but x makes it exact. Solution: x³y + (1/2)x²y² = C, with C = 3/2 through (1, 1).');
  await page.getByTestId('ex-example-3').click();
  await expect(page.getByTestId('ex-answer')).toHaveText('Not exact, but x⁻² makes it exact. Solution: ln x − x⁻¹y = C, with C = −1 through (1, 1).');
  await both(page, '/lab/exactode logarithm', findings);
  await page.getByTestId('ex-example-5').click();
  await expect(page.getByTestId('ex-answer')).toHaveText('Not exact, and no integrating factor x^a·y^b exists. Another method is needed.');
  await both(page, '/lab/exactode no factor', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ex-m').fill('sin x');
  await expect(page.getByTestId('ex-error')).toHaveText('M should be a sum of terms like 3x^2y - 2y + 5. Showing the last answer that worked.');
  await expect(page.getByTestId('ex-answer')).toContainText('Another method is needed.');
  await page.getByTestId('ex-example-1').click();
  await page.getByTestId('ex-y0').fill('0');
  await expect(page.getByTestId('ex-error')).toHaveCount(0);
  await expect(page.getByTestId('ex-line').last()).toHaveText('Through (2, 0): C = 2, where the curve is vertical.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=exactode&seed=7');
  const set = practiceSet(7, 5, ['exactode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Exact differential equations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
