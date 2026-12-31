import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The result-size lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Result sizes lab: set operations, joins with a key and a foreign key, division, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('knowing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 755');
  await page.getByTestId('lab-result').click();
  await expect(page).toHaveURL(/\/lab\/rowbounds$/);

  await expect(page.getByTestId('rb-answer')).toHaveText('R has 12 rows and S has 5. With no constraint on the join column B, the natural join R ⋈ S has between 0 and 60 rows, the left outer join between 12 and 60 and the full outer join between 12 and 60. The union has between 12 and 17 rows, the intersection between 0 and 5 and R − S between 7 and 12.');
  await expect(page.getByTestId('rb-row-union')).toHaveText('R ∪ S, union: between 12 and 17');
  await expect(page.getByTestId('rb-row-product')).toHaveText('R × S, Cartesian product: exactly 60');
  await expect(page.getByTestId('rb-row-right')).toHaveText('R ⟖ S, right outer join: between 5 and 60');
  await expect(page.getByTestId('rb-row-select')).toHaveText('σ(R), selection: between 0 and 12');
  await expect(page.getByTestId('rb-row-project')).toHaveText('π(R), projection: between 1 and 12');
  await expect(page.getByTestId('rb-row-divide')).toHaveText('R ÷ S, division R(A, B) ÷ S(B): between 0 and 2');
  await both(page, '/lab/rowbounds no constraint', findings);

  await page.getByTestId('rb-example-1').click();
  await expect(page.getByTestId('rb-answer')).toHaveText('R has 12 rows and S has 5. With B the key of S, the natural join R ⋈ S has between 0 and 12 rows, the left outer join exactly 12 and the full outer join between 12 and 17. The union has between 12 and 17 rows, the intersection between 0 and 5 and R − S between 7 and 12.');
  await expect(page.getByTestId('rb-row-right')).toHaveText('R ⟖ S, right outer join: between 5 and 16');
  await both(page, '/lab/rowbounds key', findings);

  await page.getByTestId('rb-example-2').click();
  await expect(page.getByTestId('rb-answer')).toHaveText('R has 40 rows and S has 6. With B the key of S and a NOT NULL foreign key in R, the natural join R ⋈ S has exactly 40 rows, the left outer join exactly 40 and the full outer join between 40 and 45. The union has between 40 and 46 rows, the intersection between 0 and 6 and R − S between 34 and 40.');
  await expect(page.getByTestId('rb-row-join')).toHaveText('R ⋈ S, natural join: exactly 40');
  await both(page, '/lab/rowbounds foreign key', findings);

  await page.getByTestId('rb-example-3').click();
  await expect(page.getByTestId('rb-answer')).toHaveText('R has 3 rows and S has 8. With no constraint on the join column B, the natural join R ⋈ S has between 0 and 24 rows, the left outer join between 3 and 24 and the full outer join between 8 and 24. The union has between 8 and 11 rows, the intersection between 0 and 3 and R − S between 0 and 3.');
  await expect(page.getByTestId('rb-row-divide')).toHaveText('R ÷ S, division R(A, B) ÷ S(B): exactly 0');

  // Changing the constraint by hand.
  await page.getByTestId('rb-mode-fk').click();
  await expect(page.getByTestId('rb-row-full')).toHaveText('R ⟗ S, full outer join: between 8 and 10');

  // Mistakes keep the last answer.
  await page.getByTestId('rb-example-0').click();
  await page.getByTestId('rb-m').fill('0');
  await expect(page.getByTestId('rb-error')).toHaveText('Type the number of rows in R as a whole number from 1 to 1000. Showing the last answer that worked.');
  await expect(page.getByTestId('rb-answer')).toContainText('R has 12 rows and S has 5.');
  await page.getByTestId('rb-m').fill('12');
  await expect(page.getByTestId('rb-error')).toHaveCount(0);
  await page.getByTestId('rb-n').fill('five');
  await expect(page.getByTestId('rb-error')).toHaveText('Type the number of rows in S as a whole number from 1 to 1000. Showing the last answer that worked.');
  await expect(page.getByTestId('rb-answer')).toContainText('the natural join R ⋈ S has between 0 and 60 rows');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rowbounds&seed=7');
  const set = practiceSet(7, 5, ['rowbounds']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Result sizes: fewest and most rows');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
