import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The finite-differences lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Finite differences lab: forward, central, step-size sweep, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('differentiation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 717');
  await page.getByTestId('lab-derivatives').click();
  await expect(page).toHaveURL(/\/lab\/numdiff$/);

  await expect(page.getByTestId('nd-answer')).toHaveText('f′(1) = cos x = 0.54030231. With h = 0.1, the central difference gives 0.53940225 (error 9.001 × 10^−4) and the forward difference 0.49736375 (error 0.04294).');
  await expect(page.getByTestId('nd-table')).toContainText('0.58144075');
  await expect(page.getByTestId('nd-sweep')).toHaveText('Over h = 10^−1 to 10^−12 the forward difference is most accurate at h = 10^−8 (error 2.97 × 10^−9) and the central difference at h = 10^−5 (error 1.114 × 10^−11). Smaller steps lose more to round-off than they gain.');
  await both(page, '/lab/numdiff sin', findings);

  await page.getByTestId('nd-example-1').click();
  await expect(page.getByTestId('nd-answer')).toHaveText('f′(0) = eˣ = 1. With h = 0.01, the central difference gives 1.0000167 (error 1.667 × 10^−5) and the forward difference 1.0050167 (error 0.005017).');
  await page.getByTestId('nd-fn-cube').click();
  await page.getByTestId('nd-x').fill('2');
  await page.getByTestId('nd-h').fill('0.1');
  await expect(page.getByTestId('nd-answer')).toHaveText('f′(2) = 3x² = 12. With h = 0.1, the central difference gives 12.01 (error 0.01) and the forward difference 12.61 (error 0.61).');
  await both(page, '/lab/numdiff cube', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('nd-fn-ln').click();
  await expect(page.getByTestId('nd-answer')).toContainText('f′(2) = 1/x = 0.5. With h = 0.1,');
  await page.getByTestId('nd-x').fill('0.05');
  await expect(page.getByTestId('nd-error')).toHaveText('x − h and x + h must stay where ln x is defined (x > 0): use a smaller h. Showing the last answer that worked.');
  await expect(page.getByTestId('nd-answer')).toContainText('f′(2) = 1/x = 0.5. With h = 0.1,');
  await page.getByTestId('nd-h').fill('0.5');
  await page.getByTestId('nd-x').fill('2');
  await expect(page.getByTestId('nd-error')).toHaveCount(0);
  await expect(page.getByTestId('nd-answer')).toHaveText('f′(2) = 1/x = 0.5. With h = 0.5, the central difference gives 0.51082562 (error 0.01083) and the forward difference 0.4462871 (error 0.05371).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=numdiff&seed=7');
  const set = practiceSet(7, 5, ['numdiff']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Numerical differentiation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
