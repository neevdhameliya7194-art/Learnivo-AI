import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The nonlinear systems lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Nonlinear systems lab: Jacobian steps, failures, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('nonlinear systems');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 808');
  await page.getByTestId('lab-nonlinear').click();
  await expect(page).toHaveURL(/\/lab\/newtsys$/);

  await expect(page.getByTestId('ns-answer')).toHaveText('From (2, 1) Newton’s method reaches the solution x = 1.93185, y = 0.517638 in 5 steps.');
  await expect(page.getByTestId('ns-partials')).toHaveText('J = [f_x, f_y; g_x, g_y] = [2x, 2y; y, x]');
  await expect(page.getByTestId('lab-note')).toHaveText('At (2, 1): f = 1, g = 1, J = [4, 2; 1, 2], det J = 6. Step Δx = 0, Δy = −0.5 gives (2, 0.5).');
  await expect(page.getByTestId('ns-table')).toContainText('det J');
  await both(page, '/lab/newtsys circle', findings);
  await page.getByTestId('ns-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('ns-answer')).toHaveText('From (6, −1) Newton’s method reaches the solution x = 1.93185, y = 0.517638 in 7 steps.');
  await both(page, '/lab/newtsys far', findings);
  await page.getByTestId('ns-example-3').click();
  await expect(page.getByTestId('ns-answer')).toHaveText('Newton’s method stops at (1, 1) after 0 steps: the Jacobian is singular there (det J = 0). Start somewhere else.');

  // Mistakes keep the last answer.
  await page.getByTestId('ns-f').fill('x^2 + z');
  await expect(page.getByTestId('ns-error')).toContainText('In f(x, y): "z" is not known.');
  await expect(page.getByTestId('ns-answer')).toContainText('stops at (1, 1)');
  await page.getByTestId('ns-f').fill('2x + y - 5');
  await page.getByTestId('ns-g').fill('x - 3y + 1');
  await expect(page.getByTestId('ns-error')).toHaveCount(0);
  await expect(page.getByTestId('ns-answer')).toContainText('reaches the solution x = 2, y = 1 in');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=newtsys&seed=7');
  const set = practiceSet(7, 5, ['newtsys']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Newton for two equations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
