import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The NULLs lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}


test('NULLs lab: three-valued WHERE, the NOT IN trap, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('three-valued');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 512');
  await page.getByTestId('lab-nulls').click();
  await expect(page).toHaveURL(/\/lab\/nulls$/);

  await expect(page.getByTestId('nl-answer')).toHaveText('WHERE keeps 4 of 6 rows: 2 rows are FALSE and 0 rows UNKNOWN. WHERE NOT (…) keeps only the 2 FALSE, so every row is in one result or the other.');
  await expect(page.getByTestId('nl-kept')).toHaveText('Kept: Asha, Meera, Kiran, Dev.');
  await expect(page.getByTestId('nl-atom-1')).toHaveText("c2: dept = 'CS'");
  await expect(page.getByRole('img', { name: 'Truth values per row: Asha TRUE, Ravi FALSE, Meera TRUE, Kiran TRUE, Sara FALSE, Dev TRUE.' })).toBeVisible();
  await both(page, '/lab/nulls or', findings);

  await page.getByTestId('nl-example-2').click();
  await expect(page.getByTestId('nl-answer')).toHaveText('WHERE keeps 0 of 6 rows: 2 rows are FALSE and 4 rows UNKNOWN. WHERE NOT (…) keeps only the 2 FALSE, so 4 rows are in neither.');
  await expect(page.getByTestId('nl-kept')).toHaveText('Kept: none.');
  await expect(page.getByTestId('nl-table-out')).toContainText('UNKNOWN');
  await both(page, '/lab/nulls not in', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('nl-where').fill('age > 3');
  await expect(page.getByTestId('nl-error')).toHaveText('Unknown column "age". The columns are name, dept, salary, bonus. Showing the last answer that worked.');
  await expect(page.getByTestId('nl-kept')).toHaveText('Kept: none.');
  await page.getByTestId('nl-where').fill('bonus IS NULL');
  await expect(page.getByTestId('nl-error')).toHaveCount(0);
  await expect(page.getByTestId('nl-kept')).toHaveText('Kept: Ravi, Kiran.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=nulls&seed=7');
  const set = practiceSet(7, 5, ['nulls']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('NULLs in a WHERE clause');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
