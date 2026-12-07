import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// These labs are fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('expression lab: infix to postfix and prefix with the stack, then evaluation', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-expressions').click();
  await expect(page).toHaveURL(/\/lab\/expression$/);

  await expect(page.getByTestId('ex-postfix')).toHaveText('A B C D - * E / +');
  await expect(page.getByTestId('ex-prefix')).toHaveText('+ A / * B - C D E');
  await expect(page.getByTestId('ex-bracketed')).toHaveText('A + ((B * (C - D)) / E)');
  await expect(page.getByTestId('ex-step').nth(1)).toHaveText('2. Read +: Push +');
  await expect(page.getByTestId('ex-stack').nth(6)).toHaveText('Stack: + * ( -');
  await expect(page.getByTestId('ex-step').nth(8)).toHaveText('9. Read ): Pop - to the output until (, then discard (');
  await expect(page.getByTestId('ex-step').last()).toContainText('End of the expression: Pop what is left: / +');
  await expect(page.getByTestId('ex-value')).toHaveCount(0);
  await both(page, '/lab/expression convert', findings);

  // Numbers are also evaluated; ^ groups from the right.
  await page.getByTestId('ex-example-3').click();
  await expect(page.getByTestId('ex-postfix')).toHaveText('5 6 2 + * 12 4 / -');
  await expect(page.getByTestId('ex-value')).toHaveText('37');
  await page.getByTestId('ex-input').fill('2 ^ 3 ^ 2');
  await expect(page.getByTestId('ex-postfix')).toHaveText('2 3 2 ^ ^');
  await expect(page.getByTestId('ex-value')).toHaveText('512');

  // A mistake is explained and the last valid answer stays.
  await page.getByTestId('ex-input').fill('(A + B * C');
  await expect(page.getByText('1 opening bracket is never closed.')).toBeVisible();
  await expect(page.getByTestId('ex-postfix')).toHaveText('2 3 2 ^ ^');
  await page.getByTestId('ex-input').fill('-A + B');
  await expect(page.getByText(/unary -.*Write \(0 - A\) instead/)).toBeVisible();

  await page.getByTestId('ex-mode-postfix').click();
  await expect(page.getByTestId('ev-value')).toHaveText('-4');
  await expect(page.getByTestId('ev-infix')).toHaveText('(2 + (3 * 1)) - 9');
  await expect(page.getByTestId('ev-other')).toHaveText('- + 2 * 3 1 9');
  await expect(page.getByTestId('ex-step').nth(3)).toHaveText('4. Read *: Pop 1 and 3; push 3 * 1 = 3');
  await page.getByTestId('ev-input').fill('231*+9-');
  await expect(page.getByTestId('ev-value')).toHaveText('-4');
  await page.getByTestId('ev-input').fill('4 0 /');
  await expect(page.getByTestId('ev-error')).toHaveText('Division by zero: 4 / 0.');
  await page.getByTestId('ev-input').fill('2 3 4 +');
  await expect(page.getByTestId('ev-error')).toContainText('2 values are left on the stack');
  await page.getByTestId('ev-example-2').click();
  await expect(page.getByTestId('ev-error')).toContainText('Evaluation needs numbers');
  await expect(page.getByTestId('ev-infix')).toHaveText('A + (B * C)');
  await both(page, '/lab/expression postfix', findings);

  await page.getByTestId('ex-mode-prefix').click();
  await expect(page.getByTestId('ev-value')).toHaveText('25');
  await expect(page.getByTestId('ev-infix')).toHaveText('(7 + (4 * 5)) - (2 + 0)');
  await expect(page.getByTestId('ev-other')).toHaveText('7 4 5 * + 2 0 + -');
  expect(findings).toEqual([]);
});

test('recurrence lab: master theorem cases and subtract-and-conquer', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-recurrence').click();
  await expect(page).toHaveURL(/\/lab\/recurrence$/);

  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(n log n)');
  await expect(page.getByText('Case 2: a = b^k', { exact: true })).toBeVisible();
  await expect(page.getByTestId('rec-step').first()).toHaveText('1. T(n) = 2T(n/2) + Θ(n), so a = 2, b = 2, k = 1, p = 0.');
  await both(page, '/lab/recurrence', findings);

  await page.getByTestId('rec-example-1').click();
  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(log n)');
  await page.getByTestId('rec-example-2').click();
  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(n^2.807)');
  await expect(page.getByText('Case 1: a > b^k', { exact: true })).toBeVisible();

  // Typed values, a log factor, and a mistake that keeps the last answer.
  await page.getByTestId('rec-a').fill('2');
  await page.getByTestId('rec-k').fill('1');
  await page.getByTestId('rec-p').fill('1');
  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(n log^2 n)');
  await page.getByTestId('rec-k').fill('2');
  await page.getByTestId('rec-p').fill('0');
  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(n^2)');
  await expect(page.getByText('Case 3: a < b^k', { exact: true })).toBeVisible();
  await page.getByTestId('rec-b').fill('1');
  await expect(page.getByTestId('rec-error')).toHaveText('b (how much the input shrinks) must be greater than 1.');
  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(n^2)');

  await page.getByTestId('rec-example-5').click();
  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(2^n)');
  await expect(page.getByTestId('rec-p')).toHaveCount(0);
  await page.getByTestId('rec-example-4').click();
  await expect(page.getByTestId('rec-answer')).toHaveText('T(n) = Θ(n)');
  await both(page, '/lab/recurrence subtract', findings);
  expect(findings).toEqual([]);
});
