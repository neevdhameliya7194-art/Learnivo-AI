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

test('composite index lab: leftmost prefix, gaps, ranges, sorting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('leftmost sort');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 807');
  await page.getByTestId('lab-composite').click();
  await expect(page).toHaveURL(/\/lab\/compindex$/);

  await expect(page.getByTestId('ci-answer')).toHaveText('The index finds its place by city and branch and reads 3 of 16 entries; 3 match. No sorting is needed.');
  await both(page, '/lab/compindex two columns', findings);
  await page.getByTestId('ci-example-1').click();
  await expect(page.getByTestId('ci-answer')).toHaveText('The index cannot find a starting place, so all 16 entries are read; 7 match.');
  await expect(page.getByTestId('ci-why-0')).toHaveText('1. city: no condition, so the search stops here. branch can only filter.');
  await both(page, '/lab/compindex missing first', findings);
  await page.getByTestId('ci-example-2').click();
  await expect(page.getByTestId('ci-use-1')).toHaveText('marks > 65 only filters entries already read.');
  await expect(page.getByTestId('ci-answer')).toContainText('The result must still be sorted.');
  await page.getByTestId('ci-example-3').click();
  await expect(page.getByTestId('ci-answer')).toContainText('reads 13 of 16 entries; 4 match.');
  await both(page, '/lab/compindex range first', findings);
  await page.getByTestId('ci-example-4').click();
  await expect(page.getByTestId('ci-answer')).toContainText('reads 4 of 16 entries; 4 match. No sorting is needed.');
  // Mistakes keep the last answer.
  await page.getByTestId('ci-where').fill('city > Pune');
  await expect(page.getByTestId('ci-error')).toHaveText('Use = with city. Showing the last answer that worked.');
  await expect(page.getByTestId('ci-answer')).toContainText('reads 4 of 16 entries');
  await page.getByTestId('ci-where').fill('year = 1, city = pune');
  await expect(page.getByTestId('ci-error')).toHaveCount(0);
  await expect(page.getByTestId('ci-use-0')).toHaveText('year = 1 is not in the index, so each row must be fetched to check it.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=compindex&seed=7');
  const set = practiceSet(7, 5, ['compindex']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Composite indexes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
