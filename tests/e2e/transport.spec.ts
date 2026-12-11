import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The transportation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('transportation lab: three starting methods, dummy rows and columns, degeneracy, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('vogel');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 150');
  await page.getByTestId('lab-transportation').click();
  await expect(page).toHaveURL(/\/lab\/transport$/);

  await expect(page.getByTestId('tr-answer')).toHaveText('Vogel (VAM): total cost 779');
  await expect(page.getByTestId('tr-balance')).toHaveText('Balanced: total supply = total demand = 34.');
  await expect(page.getByTestId('tr-cost-line')).toHaveText('Total cost = 8 × 8 + 19 × 5 + 20 × 10 + 10 × 2 + 60 × 2 + 40 × 7 = 779');
  await expect(page.getByTestId('tr-degenerate')).toHaveText('6 cells are used, which equals m + n − 1 = 3 + 4 − 1 = 6: the solution is not degenerate.');
  await expect(page.getByTestId('tr-optimum')).toHaveText('The least possible cost is 743, so this starting solution is 36 above the optimum (4.8% more).');
  await expect(page.getByTestId('tr-step-0')).toHaveText('1. Penalties: S1 9, S2 10, S3 12; D1 21, D2 22, D3 10, D4 10. The largest is 22 (D2), whose cheapest cell costs 8. Send 8 from S3 to D2 at cost 8: D2 is satisfied.');
  await expect(page.getByTestId('tr-step-5')).toContainText('S2 is used up and D3 is satisfied.');
  await expect(page.getByTestId('tr-table')).toContainText('10 (20)');
  await both(page, '/lab/transport vam', findings);

  await page.getByTestId('tr-method-nwcr').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('North-west corner: total cost 1015');
  await expect(page.getByTestId('tr-cost-line')).toHaveText('Total cost = 19 × 5 + 30 × 2 + 30 × 6 + 40 × 3 + 70 × 4 + 20 × 14 = 1015');
  await expect(page.getByTestId('tr-optimum')).toHaveText('The least possible cost is 743, so this starting solution is 272 above the optimum (36.6% more).');
  await page.getByTestId('tr-method-leastcost').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('Least cost: total cost 814');
  await expect(page.getByTestId('tr-step-0')).toHaveText('1. The cheapest open cell is S3–D2 (cost 8). Send 8 from S3 to D2 at cost 8: D2 is satisfied.');

  await page.getByTestId('tr-example-1').click();
  await expect(page.getByTestId('tr-balance')).toHaveText('Unbalanced: supply 70 is more than demand 45, so a dummy destination takes the extra 25 at zero cost.');
  await expect(page.getByTestId('tr-answer')).toHaveText('Least cost: total cost 170');
  await expect(page.getByTestId('tr-table')).toContainText('Dummy');
  await page.getByTestId('tr-example-2').click();
  await expect(page.getByTestId('tr-balance')).toHaveText('Unbalanced: demand 195 is more than supply 150, so a dummy source supplies the missing 45 at zero cost.');
  await expect(page.getByTestId('tr-optimum')).toHaveText('The least possible cost is 450, so this starting solution is already optimal.');
  await page.getByTestId('tr-method-nwcr').click();
  await expect(page.getByTestId('tr-answer')).toHaveText('North-west corner: total cost 730');
  await both(page, '/lab/transport dummy source', findings);

  await page.getByTestId('tr-example-3').click();
  await expect(page.getByTestId('tr-degenerate')).toHaveText('2 cells are used, fewer than m + n − 1 = 2 + 2 − 1 = 3: the solution is degenerate, so a zero (ε) allocation must be added before testing it for optimality.');
  await expect(page.getByTestId('tr-step-0')).toHaveText('1. The north-west (top-left) open cell is S1–D1. Send 10 from S1 to D1 at cost 2: S1 is used up and D1 is satisfied.');

  // Mistakes keep the last answer.
  await page.getByTestId('tr-supply').fill('10');
  await expect(page.getByTestId('tr-error')).toContainText('The cost table has 2 rows, so give 2 supply values (you gave 1).');
  await expect(page.getByTestId('tr-answer')).toHaveText('North-west corner: total cost 40');
  await page.getByTestId('tr-supply').fill('10 20');
  await page.getByTestId('tr-costs').fill('2 3\n4');
  await expect(page.getByTestId('tr-error')).toContainText('Every row of the cost table must have the same number of costs.');
  await page.getByTestId('tr-costs').fill('2 x\n4 1');
  await expect(page.getByTestId('tr-error')).toContainText('"x" in the cost table is not a whole number.');
  await page.getByTestId('tr-costs').fill('2 3\n4 1');
  await page.getByTestId('tr-demand').fill('10 0');
  await expect(page.getByTestId('tr-error')).toContainText('Every value in the demand must be more than zero.');
  await page.getByTestId('tr-demand').fill('15 15');
  await expect(page.getByTestId('tr-error')).toHaveCount(0);
  await expect(page.getByTestId('tr-answer')).toHaveText('North-west corner: total cost 55');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=transport&seed=7');
  const set = practiceSet(7, 5, ['transport']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Transportation: starting cost');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
