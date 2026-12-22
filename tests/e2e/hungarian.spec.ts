import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Hungarian method lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Hungarian method lab: reductions, covering lines, adjusting, dummies, maximising, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hungarian');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 499');
  await page.getByTestId('lab-assignment').click();
  await expect(page).toHaveURL(/\/lab\/hungarian$/);

  await expect(page.getByTestId('hu-answer')).toHaveText('Minimum total 22: W1 → J3 (8), W2 → J1 (5), W3 → J4 (1), W4 → J2 (8). 2 different assignments reach this total.');
  await expect(page.getByTestId('hu-summary')).toHaveText('After the row and column reductions 2 lines cover every zero; 2 rounds of adjusting bring it to 4.');
  await expect(page.getByTestId('hu-step-title')).toHaveText('Starting table');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: the 4 × 4 cost table is already square.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("Row reduction: subtract each row's smallest entry (W1 3, W2 2, W3 1, W4 3).");
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("Column reduction: subtract each column's smallest entry (J1 3, J2 2, J3 0, J4 0).");
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('hu-step-title')).toHaveText('Zeros covered by lines');
  await expect(page.getByTestId('lab-note')).toHaveText('Cover the zeros: 2 lines (row W2 and column J4). 2 < 4, so the table must be changed.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 1: the smallest uncovered entry is 3. Subtract 3 from every uncovered entry and add 3 where two lines cross; covered entries stay.');
  await both(page, '/lab/hungarian two rounds', findings);

  await page.getByTestId('hu-example-1').click();
  await expect(page.getByTestId('hu-answer')).toHaveText('Minimum total 38: W1 → J2 (12), W2 → J3 (7), W3 → J4 (11), W4 → J1 (8). No other assignment reaches it.');
  await expect(page.getByTestId('hu-summary')).toHaveText('After the row and column reductions 4 lines cover every zero; that is already n, so no adjusting is needed.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: the 4 × 4 cost table is already square.');

  await page.getByTestId('hu-example-3').click();
  await expect(page.getByTestId('hu-answer')).toHaveText('Minimum total 28: W1 → J5 (7), W2 → J1 (6), W3 → J3 (6), W4 → J2 (9), J4 unfilled (dummy W5). No other assignment reaches it.');
  await expect(page.getByTestId('lab-note')).toHaveText('Start: 1 dummy row (W5) of zeros makes the table square.');
  await both(page, '/lab/hungarian unbalanced', findings);

  await page.getByTestId('hu-example-4').click();
  await expect(page.getByTestId('hu-answer')).toHaveText('Maximum total 61: W1 → J1 (16), W2 → J3 (15), W3 → J2 (15), W4 → J4 (15). No other assignment reaches it.');
  await page.getByTestId('hu-min').click();
  await expect(page.getByTestId('hu-answer')).toContainText('Minimum total');

  // Mistakes keep the last answer.
  await page.getByTestId('hu-costs').fill('1 2 3\n4 5');
  await expect(page.getByTestId('hu-error')).toHaveText('Row 2 has 2 numbers but row 1 has 3; every row needs the same number. Showing the last answer that worked.');
  await expect(page.getByTestId('hu-answer')).toContainText('Minimum total');
  await page.getByTestId('hu-costs').fill('4 x\n2 1');
  await expect(page.getByTestId('hu-error')).toHaveText('"x" is not a whole number from 0 to 999. Showing the last answer that worked.');
  await page.getByTestId('hu-costs').fill('4 9\n7 3\n5 5\n8 2');
  await expect(page.getByTestId('hu-error')).toHaveCount(0);
  await expect(page.getByTestId('lab-note')).toHaveText('Start: 2 dummy columns (J3 and J4) of zeros make the table square.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hungarian&seed=7');
  const set = practiceSet(7, 5, ['hungarian']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Assignment problem (Hungarian method)');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
