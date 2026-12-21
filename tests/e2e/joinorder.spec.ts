import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The join order lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('join order lab: the textbook table, bushy plans, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('join order bushy');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 473');
  await page.getByTestId('lab-choosing').click();
  await expect(page).toHaveURL(/\/lab\/joinorder$/);

  await expect(page.getByTestId('jo-answer')).toHaveText('Best left-deep plan: ((T ⋈ U) ⋈ S) ⋈ R, with intermediate results totalling 3,000 tuples.');
  await expect(page.getByTestId('jo-line').nth(3)).toHaveText('For comparison: the order typed (((R ⋈ S) ⋈ T) ⋈ U) costs 15,000, and the worst left-deep order (((S ⋈ U) ⋈ R) ⋈ T) costs 1,050,000.');
  await expect(page.getByTestId('jo-table')).toContainText('S T U');
  await expect(page.getByTestId('jo-table')).toContainText('(T ⋈ U) ⋈ S');
  await both(page, '/lab/joinorder ring', findings);

  await page.getByTestId('jo-example-1').click();
  await expect(page.getByTestId('jo-answer')).toHaveText('Best bushy plan: (R ⋈ S) ⋈ (T ⋈ U), with intermediate results totalling 2,000 tuples.');
  await page.getByTestId('jo-shape-left').click();
  await expect(page.getByTestId('jo-answer')).toHaveText('Best left-deep plan: ((R ⋈ S) ⋈ T) ⋈ U, with intermediate results totalling 11,000 tuples.');
  await page.getByTestId('jo-example-3').click();
  await expect(page.getByTestId('jo-line').nth(2)).toHaveText('Best plan: (((A ⋈ B) ⋈ C) ⋈ E) ⋈ D, cost 104,000 (it uses a cross product).');
  await both(page, '/lab/joinorder chain', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('jo-text').fill('R 10 a=50\nS 10 a=5');
  await expect(page.getByTestId('jo-error')).toContainText('R: V(a) = 50 must be between 1 and the number of tuples, 10.');
  await expect(page.getByTestId('jo-line').nth(2)).toHaveText('Best plan: (((A ⋈ B) ⋈ C) ⋈ E) ⋈ D, cost 104,000 (it uses a cross product).');
  await page.getByTestId('jo-text').fill('R 100 a=10\nS 1000 a=50 b=100\nT 200 b=20');
  await expect(page.getByTestId('jo-error')).toHaveCount(0);
  await expect(page.getByTestId('jo-answer')).toHaveText('Best left-deep plan: (R ⋈ S) ⋈ T, with intermediate results totalling 2,000 tuples.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=joinorder&seed=7');
  const set = practiceSet(7, 5, ['joinorder']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Choosing a join order');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
