import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pairwise testing lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Pairwise testing lab: test set, coverage grid, IPOG steps, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('combinatorial');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 558');
  await page.getByTestId('lab-pairwise').click();
  await expect(page).toHaveURL(/\/lab\/pairwise$/);

  await expect(page.getByTestId('pw-answer')).toHaveText('4 tests cover all 12 value pairs, against 8 for every combination (the fewest possible: 2 × 2).');
  await expect(page.getByTestId('pw-tests')).toContainText('T4');
  await expect(page.getByTestId('pw-step-1')).toHaveText('Add Underline: choose its value for the 4 existing tests to cover as many new pairs as possible, then every pair is already covered.');
  await page.getByTestId('pw-pair-0-2').click();
  await both(page, '/lab/pairwise three options', findings);

  await page.getByTestId('pw-example-1').click();
  await expect(page.getByTestId('pw-answer')).toHaveText('10 tests cover all 37 value pairs, against 36 for every combination (no set can have fewer than 9).');
  await expect(page.getByTestId('pw-step-2')).toHaveText('Add Language: choose its value for the 9 existing tests to cover as many new pairs as possible, then add 1 test for the pairs still missing.');
  await page.getByTestId('pw-pair-2-3').click();
  await both(page, '/lab/pairwise web app', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pw-text').fill('A: 1\nB: x, y');
  await expect(page.getByTestId('pw-error')).toHaveText('A needs at least 2 values, separated by commas. Showing the last answer that worked.');
  await expect(page.getByTestId('pw-answer')).toContainText('10 tests cover all 37 value pairs');
  await page.getByTestId('pw-text').fill('A: 1, 2, 3\nB: x, y');
  await expect(page.getByTestId('pw-error')).toHaveCount(0);
  await expect(page.getByTestId('pw-answer')).toHaveText('6 tests cover all 6 value pairs, against 6 for every combination (the fewest possible: 3 × 2).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pairwise&seed=7');
  const set = practiceSet(7, 5, ['pairwise']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pairwise testing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
