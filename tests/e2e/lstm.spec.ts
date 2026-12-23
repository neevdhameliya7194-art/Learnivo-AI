import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('LSTM lab: gates, memory over time, reset, counting, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lstm');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 628');
  await page.getByTestId('lab-lstm').click();
  await expect(page).toHaveURL(/\/lab\/lstm$/);

  await expect(page.getByTestId('ls-answer')).toHaveText('After 6 inputs the cell holds c = 0.926 and gives out h = 0.6941. Of what step 1 stored, 96.7% is left in the cell.');
  await expect(page.getByTestId('lab-note')).toHaveText('x1 = 1. Forget gate 0.9933, input gate 0.9933, candidate 0.964: c = 0.9933 × 0 + 0.9933 × 0.964 = 0.9576. Output gate 0.9526: h = 0.9526 × tanh(0.9576) = 0.7079.');
  await expect(page.getByTestId('ls-table')).toContainText('96.7%');
  await both(page, '/lab/lstm remember', findings);

  await page.getByTestId('ls-example-1').click();
  await expect(page.getByTestId('ls-answer')).toContainText('9.344% is left in the cell.');
  await page.getByTestId('ls-example-2').click();
  for (let i = 0; i < 3; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('x4 = −1. Forget gate 0.01799, input gate 0, candidate −0.964');
  await both(page, '/lab/lstm reset', findings);
  await page.getByTestId('ls-example-3').click();
  await expect(page.getByTestId('ls-answer')).toHaveText('After 6 inputs the cell holds c = 3.984 and gives out h = 0.9968. Of what step 1 stored, 99.83% is left in the cell.');

  // Mistakes keep the last answer.
  await page.getByTestId('ls-w-i').fill('1 2');
  await expect(page.getByTestId('ls-error')).toHaveText('The input gate needs three numbers from −20 to 20: for x, for h and the bias. Showing the last answer that worked.');
  await expect(page.getByTestId('ls-answer')).toContainText('c = 3.984');
  await page.getByTestId('ls-w-i').fill('0 0 0');
  await expect(page.getByTestId('ls-error')).toHaveCount(0);
  await expect(page.getByTestId('ls-answer')).not.toContainText('c = 3.984');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lstm&seed=7');
  const set = practiceSet(7, 5, ['lstm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('LSTM cell');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
