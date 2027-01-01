import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Foreign key lab: cascade, NULL, refusal, NOT NULL and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cascade delete refuses');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 828');
  await page.getByTestId('lab-foreign').click();
  await expect(page).toHaveURL(/\/lab\/fkaction$/);

  await expect(page.getByTestId('fka-answer')).toHaveText('The delete is refused, and nothing changes: Asha and Ravi still refer to a deleted row, and student.dept says NO ACTION.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/fkaction refused', findings);
  await page.getByTestId('fka-example-1').click();
  await expect(page.getByTestId('fka-answer')).toHaveText('7 rows are deleted, and no value becomes NULL.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('No row that stays refers to a deleted one. The delete is finished.');
  await page.getByTestId('fka-mentor-set').click();
  await expect(page.getByTestId('fka-answer')).toHaveText('5 rows are deleted, and 1 value becomes NULL.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('SET NULL: student.mentor of Meera becomes NULL.');
  await expect(page.getByTestId('fka-after')).toHaveText('Left afterwards: ECE, CIVIL, Meera, Kabir, loan 103.');
  await both(page, '/lab/fkaction cascade and null', findings);
  await page.getByTestId('fka-example-2').click();
  await expect(page.getByTestId('fka-answer')).toHaveText('The delete is refused, and nothing changes: loan.student should become NULL in loan 103, but the column is NOT NULL.');
  await page.getByTestId('fka-notnull').click();
  await expect(page.getByTestId('fka-answer')).toHaveText('1 row is deleted, and 1 value becomes NULL.');
  await page.getByTestId('fka-delete-dcivil').click();
  await expect(page.getByTestId('fka-answer')).toHaveText('1 row is deleted, and no value becomes NULL.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fkaction&seed=7');
  const set = practiceSet(7, 5, ['fkaction']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Foreign keys and ON DELETE');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
