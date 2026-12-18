import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The state reduction lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('State reduction lab: partitions, reduced table, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('state reduction');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 386');
  await page.getByTestId('lab-equivalent').click();
  await expect(page).toHaveURL(/\/lab\/statemin$/);

  await expect(page.getByTestId('sm-answer')).toHaveText('7 states reduce to 5: {a} {b} {c} {d, f} {e, g} (4 rounds).');
  await expect(page.getByTestId('sm-line').nth(0)).toHaveText('P1: states with the same outputs for every input: {a, b, c} {d, e, f, g}');
  await expect(page.getByTestId('sm-line').nth(2)).toHaveText('P3: {b, c} splits because their next states fall in different blocks of P2: {a} {b} {c} {d, f} {e, g}');
  await expect(page.getByTestId('sm-line').nth(4)).toHaveText('Keep the first state of each block: f → d; g → e');
  await expect(page.getByTestId('sm-reduced')).toContainText('e/0');
  await both(page, '/lab/statemin seven states', findings);

  await page.getByTestId('sm-example-1').click();
  await expect(page.getByTestId('sm-answer')).toHaveText('7 states reduce to 4: {S0} {S1, S2} {S3, S5} {S4, S6} (4 rounds).');
  await expect(page.getByTestId('sm-line').nth(1)).toHaveText('P2: {S0, S1, S2, S3, S5} splits because their next states fall in different blocks of P1: {S0, S3, S5} {S1, S2} {S4, S6}');
  await page.getByTestId('sm-example-2').click();
  await expect(page.getByTestId('sm-answer')).toHaveText('4 states reduce to 2: {A, B} {C, D} (2 rounds).');
  await page.getByTestId('sm-example-3').click();
  await expect(page.getByTestId('sm-answer')).toHaveText('No two states are equivalent: all 3 states are needed (3 rounds).');
  await both(page, '/lab/statemin minimal', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sm-table-input').fill('A x/0 y/0 z/0\nx A/0 y/1\ny A/0 y/1\nz A/1 A/0');
  await expect(page.getByTestId('sm-error')).toHaveText('State x has 2 entries, but the first state has 3. Give one next/output entry per input column. Showing the last answer that worked.');
  await expect(page.getByTestId('sm-answer')).toHaveText('No two states are equivalent: all 3 states are needed (3 rounds).');
  await page.getByTestId('sm-table-input').fill('A B/0 C/1\nB A/0 Q/1\nC C/1 A/0');
  await expect(page.getByTestId('sm-error')).toHaveText('State B goes to Q, which is not in the table. Showing the last answer that worked.');
  await page.getByTestId('sm-table-input').fill('A B/0 C/1\nB A/0 C/1\nC C/1 A/0');
  await expect(page.getByTestId('sm-error')).toHaveCount(0);
  await expect(page.getByTestId('sm-answer')).toHaveText('3 states reduce to 2: {A, B} {C} (2 rounds).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=statemin&seed=7');
  const set = practiceSet(7, 5, ['statemin']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('State reduction');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
