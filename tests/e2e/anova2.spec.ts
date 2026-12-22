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

test('Two-way ANOVA lab: both factors, levels, blocking, rows only, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('randomised block');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 557');
  await page.getByTestId('lab-two-way').click();
  await expect(page).toHaveURL(/\/lab\/anova2$/);

  await expect(page.getByTestId('an2-answer')).toHaveText('At the 5% level, both the row means and the column means differ.');
  await expect(page.getByTestId('an2-line').nth(4)).toHaveText('Rows: F(2, 6) = 21/0.3333 = 63, critical value 5.143, p below 0.0001: the means differ.');
  await expect(page.getByTestId('an2-line').nth(5)).toHaveText('Columns: F(3, 6) = 5/0.3333 = 15, critical value 4.757, p = 0.0034: the means differ.');
  await expect(page.getByTestId('an2-table')).toContainText('Error');
  await both(page, '/lab/anova2 both', findings);
  // At 1% both still differ: F(3, 6) = 9.78.
  await page.getByTestId('an2-alpha-1').click();
  await expect(page.getByTestId('an2-line').nth(5)).toContainText('critical value 9.78');

  await page.getByTestId('an2-alpha-5').click();
  await page.getByTestId('an2-example-1').click();
  await expect(page.getByTestId('an2-line').nth(6)).toHaveText(
    'If the rows were ignored (one-way ANOVA), F for the columns would be 0.2687 with p = 0.7703, because the row differences would count as error.',
  );
  await page.getByTestId('an2-example-2').click();
  await expect(page.getByTestId('an2-answer')).toHaveText('At the 5% level, the row means differ, but the column means do not differ significantly.');
  await both(page, '/lab/anova2 rows only', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('an2-data').fill('1 2 3\n4 5');
  await expect(page.getByTestId('an2-error')).toHaveText('Row 2 has 2 numbers but row 1 has 3. Every cell needs one value. Showing the last answer that worked.');
  await expect(page.getByTestId('an2-answer')).toHaveText('At the 5% level, the row means differ, but the column means do not differ significantly.');
  await page.getByTestId('an2-data').fill('12 15 11\n14 10 13\n11 14 15');
  await expect(page.getByTestId('an2-error')).toHaveCount(0);
  await expect(page.getByTestId('an2-answer')).toHaveText('At the 5% level, neither the rows nor the columns differ significantly.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=anova2&seed=7');
  const set = practiceSet(7, 5, ['anova2']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Two-way ANOVA');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
