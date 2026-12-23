import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The double integrals lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Double integrals lab: strips, change of order, area and centroid, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('double integrals');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 567');
  await page.getByTestId('lab-double').click();
  await expect(page).toHaveURL(/\/lab\/doubleint$/);

  await expect(page.getByTestId('di-answer')).toHaveText('∬ f dA = 0.125 (order dy dx). The region has area 0.5 and centroid (0.6667, 0.3333); the average value of f over it is 0.25.');
  await expect(page.getByTestId('di-setup')).toHaveText('∫ from x = 0 to 1 [ ∫ from y = 0 to x of x*y dy ] dx');
  await expect(page.getByTestId('lab-note')).toHaveText('Strip 1 at x = 0.08333: y runs from 0 to 0.08333, and ∫ f dy along it = 0.0002894.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Strip 3 at x = 0.4167: y runs from 0 to 0.4167, and ∫ f dy along it = 0.03617.');
  await expect(page.getByTestId('di-table')).toContainText('0.2109');
  await both(page, '/lab/doubleint triangle', findings);

  // The same region read the other way gives the same value.
  await page.getByTestId('di-example-1').click();
  await expect(page.getByTestId('di-answer')).toHaveText('∬ f dA = 0.125 (order dx dy). The region has area 0.5 and centroid (0.6667, 0.3333); the average value of f over it is 0.25.');
  await expect(page.getByTestId('lab-note')).toHaveText('Strip 1 at y = 0.08333: x runs from 0.08333 to 1, and ∫ f dx along it = 0.04138.');

  await page.getByTestId('di-example-2').click();
  await expect(page.getByTestId('di-answer')).toHaveText('∬ f dA = 0.3333 (order dy dx). The region has area 0.3333 and centroid (0.45, 0.45); the average value of f over it is 1.');
  await page.getByTestId('di-example-3').click();
  await expect(page.getByTestId('di-answer')).toHaveText('∬ f dA = 0.3927 (order dy dx). The region has area 0.7854 and centroid (0.4244, 0.4244); the average value of f over it is 0.5.');
  await both(page, '/lab/doubleint quarter circle', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('di-inlo').fill('y');
  await expect(page.getByTestId('di-error')).toHaveText('The lower limit of y can use only x, not y. Showing the last answer that worked.');
  await expect(page.getByTestId('di-answer')).toContainText('∬ f dA = 0.3927');
  await page.getByTestId('di-inlo').fill('0');
  await page.getByTestId('di-order-dxdy').click();
  await expect(page.getByTestId('di-error')).toHaveText('The upper limit of x can use only y, not x. Showing the last answer that worked.');
  await page.getByTestId('di-inhi').fill('sqrt(1 - y^2)');
  await expect(page.getByTestId('di-error')).toHaveCount(0);
  await expect(page.getByTestId('di-answer')).toHaveText('∬ f dA = 0.3927 (order dx dy). The region has area 0.7854 and centroid (0.4244, 0.4244); the average value of f over it is 0.5.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=doubleint&seed=7');
  const set = practiceSet(7, 5, ['doubleint']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Double integrals over a region');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
