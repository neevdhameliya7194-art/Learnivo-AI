import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The state encoding lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('State encoding lab: binary, Gray and one-hot costs, equations, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('one-hot');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 668');
  await page.getByTestId('lab-state').click();
  await expect(page).toHaveURL(/\/lab\/stateenc$/);

  await expect(page.getByTestId('se-answer')).toHaveText('Binary: 2 flip-flops, 6 literals. Gray: 2 flip-flops, 15 literals. One-hot: 4 flip-flops, 16 literals. Fewest literals: Binary (6).');
  await expect(page.getByTestId('se-equations')).toContainText('D1 = Q1Q0′X + Q0X′');
  await expect(page.getByTestId('se-equations')).toContainText('D0 = X');
  await expect(page.getByTestId('lab-note')).toHaveText('Binary, D1 (next value of Q1) as a function of Q1, Q0, X: 1 in cells 2, 5, 6. Minimal: D1 = Q1Q0′X + Q0X′ (5 literals).');
  await page.getByTestId('se-enc-onehot').click();
  await expect(page.getByTestId('se-equations')).toContainText('D_B = A·X + B·X + D·X');
  await expect(page.getByTestId('lab-note')).toHaveText('One-hot, D_A (flip-flop of state A): it becomes 1 after A·X′, C·X′. D_A = A·X′ + C·X′ (4 literals).');
  await expect(page.getByTestId('se-table-codes')).toContainText('0001');
  await both(page, '/lab/stateenc 101 detector one-hot', findings);

  await page.getByTestId('se-example-1').click();
  await expect(page.getByTestId('se-answer')).toHaveText('Binary: 2 flip-flops, 13 literals. Gray: 2 flip-flops, 8 literals. One-hot: 4 flip-flops, 16 literals. Fewest literals: Gray (8).');
  await page.getByTestId('se-enc-gray').click();
  await expect(page.getByTestId('se-equations')).toContainText('D1 = Q0′X + Q0X′');
  await page.getByTestId('se-example-2').click();
  await expect(page.getByTestId('se-answer')).toHaveText('Binary: 3 flip-flops, 18 literals. Gray: 3 flip-flops, 15 literals. One-hot: 6 flip-flops, 12 literals. Fewest literals: One-hot (12).');
  await both(page, '/lab/stateenc six states gray', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('se-table').fill('A: A B; B: A Z');
  await expect(page.getByTestId('se-error')).toContainText('State B goes to Z, which is not in the list.');
  await expect(page.getByTestId('se-answer')).toContainText('Fewest literals: One-hot (12).');
  await page.getByTestId('se-table').fill('P: Q P; Q: P Q');
  await expect(page.getByTestId('se-error')).toHaveCount(0);
  await expect(page.getByTestId('se-answer')).toHaveText('Binary: 1 flip-flop, 4 literals. Gray: 1 flip-flop, 4 literals. One-hot: 2 flip-flops, 8 literals. Fewest literals: Binary and Gray (4).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stateenc&seed=7');
  const set = practiceSet(7, 5, ['stateenc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('State encoding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
