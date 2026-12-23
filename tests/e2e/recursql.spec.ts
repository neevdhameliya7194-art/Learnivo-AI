import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Recursive SQL lab: UNION, UNION ALL, loops, depth limit, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('with recursive union');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 586');
  await page.getByTestId('lab-with').click();
  await expect(page).toHaveURL(/\/lab\/recursql$/);

  await expect(page.getByTestId('rq-answer')).toHaveText('The query stops after 4 rounds with 5 rows: A, B, C, D, E.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 2: join the newest 2 rows with the table. New: D. UNION drops D, because it is already there.');
  await expect(page.getByTestId('rq-sql')).not.toContainText('UNION ALL');
  await both(page, '/lab/recursql union', findings);

  await page.getByTestId('rq-example-1').click();
  await expect(page.getByTestId('rq-answer')).toHaveText('The query stops after 4 rounds with 7 rows: A, B, C, D, D, E, E.');
  await expect(page.getByTestId('rq-sql')).toContainText('UNION ALL');
  await page.getByTestId('rq-example-3').click();
  await expect(page.getByTestId('rq-answer')).toHaveText('This query never stops: A → B → C → A is a loop. The lab shows the first 8 rounds.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/recursql endless', findings);
  await page.getByTestId('rq-union').click();
  await expect(page.getByTestId('rq-answer')).toHaveText('The query stops after 4 rounds with 4 rows: A, B, C, D.');
  await page.getByTestId('rq-depth').click();
  await expect(page.getByTestId('rq-line').nth(1)).toHaveText('UNION compares whole rows. The same name with a larger depth is a new row, so nothing is dropped and the loop goes on.');
  await page.getByTestId('rq-limit').fill('4');
  await expect(page.getByTestId('rq-answer')).toHaveText('The query stops after 5 rounds with 6 rows: (A, 0), (B, 1), (C, 2), (A, 3), (D, 3), (B, 4).');
  await both(page, '/lab/recursql limit', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rq-start').fill('Z');
  await expect(page.getByTestId('rq-error')).toHaveText('"Z" is not in the table. Showing the last answer that worked.');
  await expect(page.getByTestId('rq-answer')).toContainText('The query stops after 5 rounds');
  await page.getByTestId('rq-start').fill('C');
  await expect(page.getByTestId('rq-error')).toHaveCount(0);
  await expect(page.getByTestId('rq-answer')).toHaveText('The query stops after 5 rounds with 7 rows: (C, 0), (A, 1), (D, 1), (B, 2), (C, 3), (A, 4), (D, 4).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=recursql&seed=7');
  const set = practiceSet(7, 5, ['recursql']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Recursive SQL queries');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
