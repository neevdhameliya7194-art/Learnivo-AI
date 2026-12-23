import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The syntax-directed translation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Syntax-directed translation lab: annotated parse tree, semantic rules step by step, postfix, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('syntax-directed');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 562');
  await page.getByTestId('lab-syntax-directed').click();
  await expect(page).toHaveURL(/\/lab\/sdt$/);

  await expect(page.getByTestId('sdt-answer')).toHaveText('3 * 5 + 4 has a parse tree of 13 nodes; evaluating val bottom-up gives E.val = 19 at the root, and the postfix translation prints 3 5 * 4 +.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. F → num: F.val = num.lexval = 3; { print(3) }.');
  await expect(page.getByTestId('sdt-printed')).toHaveText('Printed so far: 3');
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText("4. T → T * F: T.val = T₁.val × F.val = 3 × 5 = 15; { print('*') } after both operands.");
  await expect(page.getByTestId('sdt-printed')).toHaveText('Printed so far: 3 5 *');
  await both(page, '/lab/sdt 3 * 5 + 4', findings);

  await page.getByTestId('sdt-example-3').click();
  await expect(page.getByTestId('sdt-answer')).toHaveText('2 * (7 − 3) + 6 * 5 has a parse tree of 27 nodes; evaluating val bottom-up gives E.val = 38 at the root, and the postfix translation prints 2 7 3 − * 6 5 * +.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText("16. E → E + T: E.val = E₁.val + T.val = 8 + 30 = 38; { print('+') } after both operands.");
  await both(page, '/lab/sdt brackets', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sdt-text').fill('(2 + 3');
  await expect(page.getByTestId('sdt-error')).toHaveText('A bracket is not closed. Showing the last answer that worked.');
  await expect(page.getByTestId('sdt-answer')).toContainText('E.val = 38');
  await page.getByTestId('sdt-text').fill('9 - 4 - 3');
  await expect(page.getByTestId('sdt-error')).toHaveCount(0);
  await expect(page.getByTestId('sdt-answer')).toHaveText('9 − 4 − 3 has a parse tree of 14 nodes; evaluating val bottom-up gives E.val = 2 at the root, and the postfix translation prints 9 4 − 3 −.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. F → num: F.val = num.lexval = 9; { print(9) }.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sdt&seed=7');
  const set = practiceSet(7, 5, ['sdt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Syntax-directed translation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
