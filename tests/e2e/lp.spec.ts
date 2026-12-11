import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The linear programming lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('linear programming lab: maximum, minimum, many optima, unbounded, infeasible, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('feasible');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 123');
  await page.getByTestId('lab-optimisation').click();
  await expect(page).toHaveURL(/\/lab\/lp$/);

  await expect(page.getByTestId('lp-answer')).toHaveText('Maximum z = 36 at (2, 6)');
  await expect(page.getByTestId('lp-problem')).toHaveText('Maximise z = 3x + 5y, subject to (1) x ≤ 4, (2) 2y ≤ 12, (3) 3x + 2y ≤ 18, x ≥ 0, y ≥ 0.');
  await expect(page.getByTestId('lp-corners')).toContainText('36 ←');
  await expect(page.getByTestId('lp-rejected')).toHaveCount(3);
  await expect(page.getByTestId('lp-rejected').first()).toHaveText('(4, 6), where (1) and (2) meet, breaks (3).');
  await both(page, '/lab/lp maximum', findings);

  await page.getByTestId('lp-example-1').click();
  await expect(page.getByTestId('lp-answer')).toHaveText('Minimum z = 9 at (3, 1)');
  await expect(page.getByTestId('lp-note')).toHaveText(['The feasible region is open (it has no boundary on one side), but z gets worse in that direction, so the minimum is still at a corner.']);
  await page.getByTestId('lp-example-2').click();
  await expect(page.getByTestId('lp-answer')).toHaveText('Maximum z = 8 at (0, 4) and (3, 1)');
  await expect(page.getByTestId('lp-note')).toContainText(['every point on the edge between them is also optimal']);
  await page.getByTestId('lp-example-3').click();
  await expect(page.getByTestId('lp-answer')).toHaveText('Unbounded: z can be made as large as you like, so there is no maximum.');
  await expect(page.getByTestId('lp-corners')).toBeVisible();
  await both(page, '/lab/lp unbounded', findings);
  await page.getByTestId('lp-example-4').click();
  await expect(page.getByTestId('lp-answer')).toHaveText('No feasible solution: no point satisfies every constraint at once.');
  await expect(page.getByTestId('lp-corners')).toHaveCount(0);

  // Mistakes keep the last problem.
  await page.getByTestId('lp-objective').fill('3x + 5y');
  await expect(page.getByTestId('lp-error')).toContainText('Start the objective with max or min, like max 3x + 5y.');
  await expect(page.getByTestId('lp-answer')).toHaveText('No feasible solution: no point satisfies every constraint at once.');
  await page.getByTestId('lp-objective').fill('max 5x + 4y');
  await page.getByTestId('lp-constraints').fill('x + y < 4');
  await expect(page.getByTestId('lp-error')).toContainText('Use <= or >=');
  await page.getByTestId('lp-constraints').fill('6x + 4y <= 24\nx + 2y <= 6');
  await expect(page.getByTestId('lp-error')).toHaveCount(0);
  await expect(page.getByTestId('lp-answer')).toHaveText('Maximum z = 21 at (3, 1.5)');
  await page.getByTestId('lp-objective').fill('minimise z = -x - y');
  await expect(page.getByTestId('lp-answer')).toHaveText('Minimum z = −4.5 at (3, 1.5)');
  await expect(page.getByTestId('lp-problem')).toContainText('Minimise z = −x − y, subject to');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lp&seed=7');
  const set = practiceSet(7, 5, ['lp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Linear programming optimum');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
