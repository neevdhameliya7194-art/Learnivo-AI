import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The chains and antichains lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Dilworth lab: chains, antichains, levels, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dilworth');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 761');
  await page.getByTestId('lab-chains').click();
  await expect(page).toHaveURL(/\/lab\/dilworth$/);

  await expect(page.getByTestId('dw-answer')).toHaveText('Width 6: the largest antichain is {7, 8, 9, 10, 11, 12}, and 6 chains cover everything. Height 4: the longest chain is 1 < 2 < 4 < 8.');
  await expect(page.getByTestId('dw-pairs')).toHaveText('43 pairs of items are incomparable.');
  await both(page, '/lab/dilworth chains', findings);
  await page.getByTestId('dw-levels').click();
  await expect(page.getByTestId('dw-why')).toContainText('a chain of 4 needs at least 4 antichains.');
  await both(page, '/lab/dilworth levels', findings);
  await page.getByTestId('dw-example-2').click();
  await expect(page.getByTestId('dw-answer')).toContainText('Width 3:');
  await expect(page.getByTestId('dw-answer')).toContainText('Height 5:');
  await both(page, '/lab/dilworth tasks', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dw-items').fill('a<b b<a');
  await expect(page.getByTestId('dw-error')).toContainText('Not a partial order: a ends up below itself. Showing the last answer that worked.');
  await expect(page.getByTestId('dw-answer')).toContainText('Height 5:');
  await page.getByTestId('dw-example-1').click();
  await expect(page.getByTestId('dw-error')).toHaveCount(0);
  await expect(page.getByTestId('dw-answer')).toContainText('Width 3: the largest antichain is {6, 10, 15}, and 3 chains cover everything.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dilworth&seed=7');
  const set = practiceSet(7, 5, ['dilworth']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chains and antichains');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
