import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The counter lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('counter design lab: JK, T and D, unused states, lock-out, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('counter');
  await page.getByTestId('lab-counter').click();
  await expect(page).toHaveURL(/\/lab\/counter$/);

  // Mod-6 with JK flip-flops; 6 and 7 are don't-cares.
  await expect(page.getByTestId('counter-eq')).toHaveText(['J2 = Q1Q0', 'K2 = Q0', "J1 = Q2'Q0", 'K1 = Q0', 'J0 = 1', 'K0 = 1']);
  await expect(page.getByTestId('counter-start')).toContainText('Self-starting');
  await expect(page.getByTestId('counter-step').first()).toHaveText('1. The largest state is 5, so 3 flip-flops are needed (Q2, Q1, Q0; 8 possible states).');
  await both(page, '/lab/counter jk', findings);

  // A binary up counter with T flip-flops.
  await page.getByTestId('counter-ff-t').click();
  await page.getByTestId('counter-example-0').click();
  await expect(page.getByTestId('counter-eq')).toHaveText(['T2 = Q1Q0', 'T1 = Q0', 'T0 = 1']);
  await expect(page.getByTestId('counter-start')).toHaveText('Every state is used, so the counter cannot start in a wrong state.');

  // D flip-flops: where each unused state goes.
  await page.getByTestId('counter-ff-d').click();
  await page.getByTestId('counter-example-4').click();
  await expect(page.getByTestId('counter-eq')).toHaveCount(3);
  await expect(page.getByTestId('counter-start')).toHaveText('Self-starting: 1 → 2, 3 → 4, 5 → 6, 7 → 0, so from any unused state it reaches the sequence.');
  // The same sequence with T flip-flops locks out.
  await page.getByTestId('counter-ff-t').click();
  await expect(page.getByTestId('counter-start')).toHaveText('Not self-starting: 1 → 3, 3 → 5, 5 → 7, 7 → 1. 1, 3, 5, 7 never reach the sequence (lock-out). Choose some don’t-cares differently, or add a reset.');
  await both(page, '/lab/counter d', findings);

  // A mistake keeps the last design.
  const before = await page.getByTestId('counter-eq').allTextContents();
  await page.getByTestId('counter-seq').fill('0 1 1');
  await expect(page.getByTestId('counter-error')).toContainText('1 appears twice');
  await expect(page.getByTestId('counter-eq')).toHaveText(before);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=counter&seed=5');
  const set = practiceSet(5, 5, ['counter']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Counter flip-flop inputs');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
