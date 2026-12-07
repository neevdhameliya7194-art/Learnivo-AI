import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The dynamic programming lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('dynamic programming lab: LCS, knapsack, edit distance and matrix chain', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-dynamic').click();
  await expect(page).toHaveURL(/\/lab\/dp$/);

  // LCS: the CLRS pair.
  await expect(page.getByTestId('dp-answer')).toHaveText('LCS length = 4: BCBA');
  await expect(page.getByTestId('dp-table')).toContainText('4•');
  await expect(page.getByTestId('dp-step').first()).toHaveText('1. Row 7 (B), column 6 (A): no match; the cell above (4) is at least the cell to the left (4). Go up.');
  await both(page, '/lab/dp lcs', findings);
  await page.getByTestId('lcs-example-1').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('LCS length = 4: GTAB');
  await page.getByTestId('lcs-a').fill('ABC');
  await page.getByTestId('lcs-b').fill('XYZ');
  await expect(page.getByTestId('dp-answer')).toHaveText('LCS length = 0 (nothing in common)');
  // A mistake keeps the last table on screen.
  await page.getByTestId('lcs-a').fill('');
  await expect(page.getByText('Type the first string.')).toBeVisible();
  await expect(page.getByTestId('dp-answer')).toHaveText('LCS length = 0 (nothing in common)');

  // 0/1 knapsack.
  await page.getByTestId('dp-mode-knapsack').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Best value = 9');
  await expect(page.getByTestId('dp-taken')).toHaveText('Take items 2, 3: weight 7 of 7.');
  await expect(page.getByTestId('dp-step')).toHaveCount(4);
  await expect(page.getByTestId('dp-step').nth(1)).toHaveText('2. Item 3 (weight 4, value 5): 9 differs from the cell above (5), so item 3 is taken. Capacity left: 7 − 4 = 3.');
  await both(page, '/lab/dp knapsack', findings);
  await page.getByTestId('knap-example-1').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Best value = 220');
  await page.getByTestId('knap-values').fill('60, 100');
  await expect(page.getByTestId('dp-error')).toHaveText('There are 3 weights but 2 values. Each item needs both. Showing the last answer that worked.');
  await expect(page.getByTestId('dp-answer')).toHaveText('Best value = 220');

  // Edit distance.
  await page.getByTestId('dp-mode-edit').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Edit distance = 3');
  await expect(page.getByTestId('dp-step')).toHaveCount(7);
  await expect(page.getByTestId('dp-step').first()).toHaveText('1. Replace k with s.');
  await expect(page.getByTestId('dp-step').last()).toHaveText('7. Insert g.');
  await page.getByTestId('edit-example-2').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Edit distance = 5');
  await both(page, '/lab/dp edit', findings);

  // Matrix chain: the CLRS chain.
  await page.getByTestId('dp-mode-chain').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('Fewest multiplications = 15125');
  await expect(page.getByTestId('dp-order')).toHaveText('Order: ((A1 (A2 A3)) ((A4 A5) A6))');
  await expect(page.getByTestId('chain-sizes')).toContainText('A1: 30 × 35, A2: 35 × 15');
  await expect(page.getByTestId('dp-table')).toContainText('7125');
  await expect(page.getByTestId('dp-step')).toHaveCount(15);
  await expect(page.getByTestId('dp-step').first()).toHaveText('1. m[1, 2]: k = 1: 0 + 0 + 30×35×15 = 15750. Smallest is 15750.');
  await both(page, '/lab/dp chain', findings);
  await page.getByTestId('chain-dims').fill('10 x 20 x 30 x 40 x 30');
  await expect(page.getByTestId('dp-answer')).toHaveText('Fewest multiplications = 30000');
  await page.getByTestId('chain-dims').fill('10, 20');
  await expect(page.getByText(/Type at least three dimensions/)).toBeVisible();
  await expect(page.getByTestId('dp-answer')).toHaveText('Fewest multiplications = 30000');

  // Practise: the link opens a set on these four topics, and the engine's own answers are accepted.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('4 topics chosen.');
  await page.goto('/lab/practice?topic=lcs,knapsack,edit,mcm&seed=5');
  const set = practiceSet(5, 5, ['lcs', 'knapsack', 'edit', 'mcm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText(q.name);
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
