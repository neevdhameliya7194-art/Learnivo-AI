import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The GROUP BY lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('GROUP BY lab: aggregates, HAVING, NULLs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('having');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 540');
  await page.getByTestId('lab-group').click();
  await expect(page).toHaveURL(/\/lab\/groupby$/);

  await expect(page.getByTestId('gb-answer')).toHaveText('SELECT dept, SUM(salary) FROM t GROUP BY dept HAVING SUM(salary) > 80 returns 2 of 3 groups: CSE 90 and IT 85; ECE 75 fails HAVING.');
  await expect(page.getByTestId('gb-groups')).toContainText('dropped');
  await expect(page.getByTestId('gb-rows')).toContainText('Kiran');
  await both(page, '/lab/groupby having', findings);

  await page.getByTestId('gb-example-1').click();
  await expect(page.getByTestId('gb-answer')).toHaveText('SELECT course, COUNT(marks) FROM t GROUP BY course returns 3 rows, one per group: CN 0, DBMS 1 and OS 2.');
  await page.getByTestId('gb-example-2').click();
  await expect(page.getByTestId('gb-answer')).toHaveText('SELECT course, AVG(marks) FROM t GROUP BY course HAVING AVG(marks) >= 75 returns 2 of 3 groups: DBMS 80 and OS 80; CN NULL fails HAVING (NULL is never true).');
  await both(page, '/lab/groupby null group', findings);
  await page.getByTestId('gb-example-3').click();
  await expect(page.getByTestId('gb-answer')).toHaveText('SELECT city, COUNT(*) FROM t GROUP BY city returns 3 rows, one per group: Delhi 1, Pune 2 and NULL 2.');

  // Mistakes keep the last answer.
  await page.getByTestId('gb-fn-sum').click();
  await expect(page.getByTestId('gb-error')).toContainText('Only COUNT takes *; SUM needs a column.');
  await expect(page.getByTestId('gb-answer')).toContainText('Delhi 1, Pune 2 and NULL 2');
  await page.getByTestId('gb-agg').fill('age');
  await page.getByTestId('gb-having').fill('> 40');
  await expect(page.getByTestId('gb-error')).toHaveCount(0);
  await expect(page.getByTestId('gb-answer')).toHaveText('SELECT city, SUM(age) FROM t GROUP BY city HAVING SUM(age) > 40 returns 1 of 3 groups: NULL 43; Delhi 22 and Pune 40 fail HAVING.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=groupby&seed=7');
  const set = practiceSet(7, 5, ['groupby']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('GROUP BY and HAVING');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
