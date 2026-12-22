import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The relational division lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Relational division lab: tick grid, algebra, SQL, counting trap, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('not exists');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 556');
  await page.getByTestId('lab-relational').click();
  await expect(page).toHaveURL(/\/lab\/reldiv$/);

  await expect(page.getByTestId('rd-answer')).toHaveText('R ÷ S = {S1, S3}: 2 of 4 candidates appear with every row of S.');
  await expect(page.getByTestId('rd-step-2')).toHaveText('T3 = T2 − R: the needed pairs R does not have (3 rows): (S2, CN), (S4, DBMS), (S4, OS)');
  await expect(page.getByTestId('rd-step-4')).toHaveText('R ÷ S = T1 − T4: candidates missing nothing (2 rows): S1, S3');
  await expect(page.getByTestId('rd-table')).toContainText('DBMS OS');
  await expect(page.getByTestId('rd-sql')).toHaveText('SELECT DISTINCT r1.sid FROM R r1 WHERE NOT EXISTS (SELECT * FROM S WHERE NOT EXISTS (SELECT * FROM R r2 WHERE r2.sid = r1.sid AND r2.course = S.course));');
  await expect(page.getByTestId('rd-count')).toHaveText('Counting shortcut: GROUP BY sid HAVING COUNT(DISTINCT course) = 3 gives {S1, S3}, the same answer here.');
  await both(page, '/lab/reldiv every course', findings);

  await page.getByTestId('rd-example-1').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('R ÷ S = {S1, S3}: 2 of 3 candidates appear with every row of S.');
  await expect(page.getByTestId('rd-count')).toHaveText('Counting shortcut: GROUP BY sid HAVING COUNT(DISTINCT course) = 2 gives {S1, S2, S3}, which is wrong here.');
  await expect(page.getByTestId('rd-note')).toHaveCount(2);

  await page.getByTestId('rd-example-2').click();
  await expect(page.getByTestId('rd-sql')).toContainText('r2.course = S.course AND r2.grade = S.grade');
  await expect(page.getByTestId('rd-count')).toHaveText('Counting shortcut: GROUP BY sid HAVING COUNT(DISTINCT course, grade) = 2 gives {S1, S2}, which is wrong here.');
  await both(page, '/lab/reldiv two-column S', findings);

  await page.getByTestId('rd-example-3').click();
  await expect(page.getByTestId('rd-answer')).toHaveText('R ÷ S = {S1, S2}: S is empty, so all 2 candidates pass.');
  await expect(page.getByTestId('rd-empty')).toBeVisible();

  // Mistakes keep the last answer.
  await page.getByTestId('rd-s').fill('room\nA1');
  await expect(page.getByTestId('rd-error')).toHaveText('Column room of S is not a column of R. Every column of S must also be in R. Showing the last answer that worked.');
  await expect(page.getByTestId('rd-answer')).toHaveText('R ÷ S = {S1, S2}: S is empty, so all 2 candidates pass.');
  await page.getByTestId('rd-s').fill('course\nDBMS');
  await expect(page.getByTestId('rd-error')).toHaveCount(0);
  await expect(page.getByTestId('rd-answer')).toHaveText('R ÷ S = {S1}: 1 of 2 candidates appears with every row of S.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=reldiv&seed=7');
  const set = practiceSet(7, 5, ['reldiv']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Relational division');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
