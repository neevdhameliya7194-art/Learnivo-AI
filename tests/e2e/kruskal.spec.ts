import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Kruskal–Wallis lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Kruskal–Wallis lab: ranks, ties, the decision, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kruskal–wallis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 551');
  await page.getByTestId('lab-kruskal–wallis').click();
  await expect(page).toHaveURL(/\/lab\/kruskal$/);

  await expect(page.getByTestId('kw-answer')).toHaveText('H = 2.854 with 2 degrees of freedom does not exceed the critical value 5.991 (p = 0.2401), so do not reject H₀ at the 5% level.');
  await expect(page.getByTestId('kw-line').nth(2)).toHaveText('Group A (n = 6): ranks 14, 1, 3, 9, 5, 7; R = 39, mean rank 6.5');
  await both(page, '/lab/kruskal three groups', findings);

  await page.getByTestId('kw-alpha-10').click();
  await expect(page.getByTestId('kw-answer')).toHaveText('H = 2.854 with 2 degrees of freedom does not exceed the critical value 4.605 (p = 0.2401), so do not reject H₀ at the 10% level.');

  await page.getByTestId('kw-example-1').click();
  await expect(page.getByTestId('kw-answer')).toHaveText('H = 5.196 with 3 degrees of freedom does not exceed the critical value 7.815 (p = 0.1580), so do not reject H₀ at the 5% level.');
  await expect(page.getByTestId('kw-line').nth(8)).toHaveText('Ties (2 values, 3 values, 2 values, 3 values): C = 1 − Σ(t³ − t)/(N³ − N) = 1 − 60/7980 = 0.9925, so H = 5.157/0.9925 = 5.196');

  await page.getByTestId('kw-example-2').click();
  await expect(page.getByTestId('kw-answer')).toHaveText('H = 13.93 with 2 degrees of freedom exceeds the critical value 9.21 (p = 0.0009), so reject H₀ at the 1% level.');
  await both(page, '/lab/kruskal reject', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('kw-group-1').fill('16.4 abc');
  await expect(page.getByTestId('kw-error')).toContainText('Group B: "abc" is not a number.');
  await expect(page.getByTestId('kw-answer')).toHaveText('H = 13.93 with 2 degrees of freedom exceeds the critical value 9.21 (p = 0.0009), so reject H₀ at the 1% level.');
  await page.getByTestId('kw-example-0').click();
  await page.getByTestId('kw-group-2').fill('');
  await expect(page.getByTestId('kw-error')).toHaveCount(0);
  await expect(page.getByTestId('kw-answer')).toHaveText('H = 2.564 with 1 degree of freedom does not exceed the critical value 3.841 (p = 0.1093), so do not reject H₀ at the 5% level.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kruskal&seed=7');
  const set = practiceSet(7, 5, ['kruskal']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Kruskal–Wallis H test');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
