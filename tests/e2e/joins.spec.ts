import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The joins lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('joins lab: inner, outer, natural and cross joins, repeated values, two shared columns, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('outer joins');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 101');
  await page.getByTestId('lab-sql').click();
  await expect(page).toHaveURL(/\/lab\/joins$/);

  await expect(page.getByTestId('joins-answer')).toHaveText('Inner join: 2 matching pairs = 2 rows');
  await expect(page.getByTestId('joins-sql')).toHaveText('SELECT * FROM R INNER JOIN S ON R.dept = S.dept;');
  await expect(page.getByTestId('joins-algebra')).toHaveText('Relational algebra: R ⋈ (R.dept = S.dept) S');
  await expect(page.getByTestId('joins-note')).toHaveText(['A NULL in a join column never matches anything, not even another NULL.']);
  await expect(page.getByTestId('joins-alone')).toHaveText('Rows of R with no partner: 3, 4. Rows of S with no partner: 3.');
  await expect(page.getByTestId('joins-table')).toContainText('Asha');
  await expect(page.getByTestId('joins-table')).not.toContainText('Meena');
  await both(page, '/lab/joins inner', findings);

  await page.getByTestId('joins-kind-left').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Left outer join: 2 matching pairs + 2 unmatched left rows = 4 rows');
  await expect(page.getByTestId('joins-table')).toContainText('Meena');
  await expect(page.getByTestId('joins-table')).not.toContainText('Civil');
  await page.getByTestId('joins-kind-right').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Right outer join: 2 matching pairs + 1 unmatched right row = 3 rows');
  await expect(page.getByTestId('joins-table')).toContainText('Civil');
  await page.getByTestId('joins-kind-full').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Full outer join: 2 matching pairs + 2 unmatched left rows + 1 unmatched right row = 5 rows');
  await expect(page.getByTestId('joins-sql')).toHaveText('SELECT * FROM R FULL OUTER JOIN S ON R.dept = S.dept;');
  await both(page, '/lab/joins full outer', findings);
  await page.getByTestId('joins-kind-natural').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Natural join: 2 matching pairs = 2 rows');
  await expect(page.getByTestId('joins-table')).not.toContainText('R.dept');
  await page.getByTestId('joins-kind-cross').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Cross product: 4 × 3 = 12 rows');
  await expect(page.getByTestId('joins-algebra')).toHaveText('Relational algebra: R × S');

  await page.getByTestId('joins-example-1').click();
  await page.getByTestId('joins-kind-inner').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Inner join: 5 matching pairs = 5 rows');
  await expect(page.getByTestId('joins-note')).toHaveText(['A value is repeated in a join column, so some rows have more than one partner.']);
  await page.getByTestId('joins-example-2').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Inner join: 2 matching pairs = 2 rows');
  await expect(page.getByTestId('joins-sql')).toHaveText('SELECT * FROM R INNER JOIN S ON R.roll = S.roll AND R.sem = S.sem;');
  await expect(page.getByTestId('joins-note')).toHaveText(['The tables share 2 columns (roll, sem), so a pair of rows must agree on all of them.']);

  // No shared column: only the cross product works; other kinds keep the last join and explain.
  await page.getByTestId('joins-example-3').click();
  await expect(page.getByTestId('joins-answer')).toHaveText('Cross product: 2 × 3 = 6 rows');
  await expect(page.getByTestId('joins-sizes')).toHaveCount(0);
  await page.getByTestId('joins-kind-inner').click();
  await expect(page.getByTestId('joins-error')).toContainText('share no column name');
  await expect(page.getByTestId('joins-answer')).toHaveText('Cross product: 2 × 3 = 6 rows');
  await page.getByTestId('joins-right').fill('colour, size\nred, S\ngreen, M');
  await expect(page.getByTestId('joins-error')).toHaveCount(0);
  await expect(page.getByTestId('joins-answer')).toHaveText('Inner join: 1 matching pair = 1 row');
  await page.getByTestId('joins-right').fill('colour, size\nred');
  await expect(page.getByTestId('joins-error')).toContainText('Row 1 of table S has 1 value, but there are 2 columns.');
  await page.getByTestId('joins-right').fill('colour, size\npink, S');
  await expect(page.getByTestId('joins-empty')).toHaveText('The result has no rows.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=joins&seed=7');
  const set = practiceSet(7, 5, ['joins']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Size of a join');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
