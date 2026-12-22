import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The heat equation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Heat equation lab: Bender–Schmidt, Crank–Nicolson, instability, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nicolson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 498');
  await page.getByTestId('lab-pde').click();
  await expect(page).toHaveURL(/\/lab\/heateq$/);

  await expect(page.getByTestId('he-answer')).toHaveText('With Bender–Schmidt (explicit, r = ½), r = αk/h² = 1 × 0.02/0.2² = 0.5. After 5 steps, u(0.4, 0.1) ≈ 0.3296; the exact value is 0.3545.');
  await expect(page.getByTestId('he-table')).toContainText('0.4755');
  await both(page, '/lab/heateq Bender–Schmidt', findings);

  await page.getByTestId('he-example-1').click();
  await expect(page.getByTestId('he-answer')).toHaveText('With Crank–Nicolson, r = αk/h² = 1 × 0.04/0.2² = 1. After 3 steps, u(0.4, 0.12) ≈ 0.2981; the exact value is 0.291.');
  await expect(page.getByTestId('he-grid')).toHaveText('h = L/N = 0.2; 4 inside nodes; t runs to 0.12. Largest error against the exact solution at the end: 0.00713.');

  await page.getByTestId('he-example-3').click();
  await expect(page.getByTestId('he-answer')).toHaveText('With the explicit (Schmidt) scheme, r = αk/h² = 1 × 0.02/0.25² = 0.32. After 20 steps, u(0.5, 0.4) ≈ 58.86.');

  await page.getByTestId('he-example-4').click();
  await expect(page.getByTestId('he-answer')).toHaveText('With the explicit (Schmidt) scheme, r = αk/h² = 1 × 0.03/0.2² = 0.75. After 12 steps, u(0.4, 0.36) ≈ 375.1. Warning: r = 0.75 is above ½, so the explicit scheme is unstable and errors grow every step.');
  await page.getByTestId('he-cn').click();
  await expect(page.getByTestId('he-answer')).toContainText('With Crank–Nicolson, r = αk/h² = 1 × 0.03/0.2² = 0.75.');
  await expect(page.getByTestId('he-answer')).not.toContainText('Warning');
  await both(page, '/lab/heateq Crank–Nicolson values', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('he-values').fill('0, 1, 0');
  await expect(page.getByTestId('he-error')).toHaveText('Give 4 starting values, one for each inside node (N − 1 = 4); you gave 3. Showing the last answer that worked.');
  await expect(page.getByTestId('he-answer')).toContainText('r = αk/h² = 1 × 0.03/0.2² = 0.75');
  await page.getByTestId('he-values').fill('0, 1, 0, 1');
  await expect(page.getByTestId('he-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=heateq&seed=7');
  const set = practiceSet(7, 5, ['heateq']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Heat equation (finite differences)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
