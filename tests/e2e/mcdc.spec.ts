import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The MC/DC lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('MC/DC lab: independence pairs, smallest set, your tests, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('mc/dc');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 413');
  await page.getByTestId('lab-mc/dc').click();
  await expect(page).toHaveURL(/\/lab\/mcdc$/);

  await expect(page.getByTestId('mcd-answer')).toHaveText('a ∧ (b ∨ c) needs at least 4 tests for MC/DC, for example 001, 100, 101, 110 (order a, b, c).');
  await expect(page.getByTestId('mcd-yours')).toHaveText('Your 4 tests: decision coverage yes, condition coverage yes, MC/DC yes (independence shown for a, b, c).');
  await expect(page.getByTestId('mcd-table')).toContainText('001–101 010–110 011–111');
  await expect(page.getByTestId('mcd-missing')).toHaveCount(0);
  await both(page, '/lab/mcdc a and (b or c)', findings);

  await page.getByTestId('mcd-example-2').click();
  await expect(page.getByTestId('mcd-yours')).toHaveText('Your 2 tests: decision coverage no, condition coverage yes, MC/DC no (no condition shown to matter on its own).');
  await expect(page.getByTestId('mcd-missing')).toHaveText('Still to show: a (for example add 001 and 101); b (for example add 100 and 110); c (for example add 100 and 101).');

  await page.getByTestId('mcd-example-3').click();
  await expect(page.getByTestId('mcd-answer')).toHaveText('a ∨ a ∧ b needs at least 2 tests for MC/DC, for example 00, 10 (order a, b). b never decides the outcome alone, so the decision can be simplified.');
  await expect(page.getByTestId('mcd-table')).toContainText('none');

  await page.getByTestId('mcd-example-4').click();
  await expect(page.getByTestId('mcd-answer')).toHaveText('(a ∨ b) ∧ (c ∨ d) needs at least 5 tests for MC/DC, for example 0001, 0100, 0101, 0110, 1001 (order a, b, c, d).');
  await expect(page.getByTestId('mcd-yours')).toHaveText('Type some tests to measure their coverage.');
  await both(page, '/lab/mcdc four conditions', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('mcd-tests').fill('101');
  await expect(page.getByTestId('mcd-error')).toContainText('"101" has 3 digits, but there are 4 conditions (a, b, c, d).');
  await expect(page.getByTestId('mcd-answer')).toContainText('(a ∨ b) ∧ (c ∨ d) needs at least 5 tests');
  await page.getByTestId('mcd-expr').fill('a & (b | c)');
  await expect(page.getByTestId('mcd-error')).toHaveCount(0);
  await page.getByTestId('mcd-tests').fill('110 010');
  await expect(page.getByTestId('mcd-yours')).toHaveText('Your 2 tests: decision coverage yes, condition coverage no, MC/DC no (independence shown for a).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=mcdc&seed=7');
  const set = practiceSet(7, 5, ['mcdc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('MCDC coverage');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
