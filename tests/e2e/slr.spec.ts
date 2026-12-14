import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The SLR(1) lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('SLR(1) lab: item sets, table, a parse, conflicts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lr(0)');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 264');
  await page.getByTestId('lab-slr(1)').click();
  await expect(page).toHaveURL(/\/lab\/slr$/);

  await expect(page.getByTestId('slr-answer')).toHaveText('12 LR(0) item sets; the grammar is SLR(1). Input accepted.');
  await expect(page.getByTestId('slr-production').first()).toHaveText("0. E' → E");
  await expect(page.getByTestId('slr-state-5')).toContainText('F → id •');
  await expect(page.getByTestId('slr-table-0')).toHaveText('I0:  ( s4, id s5  |  goto E 1, T 2, F 3');
  await expect(page.getByTestId('slr-table-2')).toHaveText('I2:  + r2, * s7, ) r2, $ r2');
  await expect(page.getByTestId('slr-parse-message')).toHaveText('Accepted in 13 moves.');
  await expect(page.getByTestId('slr-row')).toHaveCount(14);
  await expect(page.getByTestId('slr-row').nth(1)).toHaveText('0 id 5  |  + id * id $  |  Reduce by 6: F → id, goto(0, F) = 3');
  await page.getByTestId('lab-next').click();
  await expect(page.getByText('Step 2 of 14')).toBeVisible();
  await both(page, '/lab/slr expressions', findings);

  await page.getByTestId('slr-example-2').click();
  await expect(page.getByTestId('slr-answer')).toHaveText('10 LR(0) item sets; not SLR(1): 1 conflict. Input accepted.');
  await expect(page.getByTestId('slr-conflict')).toHaveText('Shift/reduce conflict. State 2 on =: shift, or reduce by R → L because = is in FOLLOW(R).');
  await expect(page.getByTestId('slr-row').nth(2)).toContainText('Shift =, go to 6 (conflict: shift chosen)');
  await both(page, '/lab/slr conflict', findings);
  await page.getByTestId('slr-example-4').click();
  await expect(page.getByTestId('slr-answer')).toHaveText('5 LR(0) item sets; the grammar is SLR(1). Input accepted.');
  await expect(page.getByTestId('slr-row').nth(2)).toContainText('Reduce by 2: S → ε');

  // A rejected input, and mistakes that keep the last answer.
  await page.getByTestId('slr-example-0').click();
  await page.getByTestId('slr-input').fill('id + * id');
  await expect(page.getByTestId('slr-parse-message')).toHaveText('Rejected: state 6 has no action on *. It expects ( or id.');
  await expect(page.getByTestId('slr-answer')).toHaveText('12 LR(0) item sets; the grammar is SLR(1). Input rejected.');
  await page.getByTestId('slr-input').fill('id - id');
  await expect(page.getByTestId('slr-error')).toHaveText('"-" is not a terminal of this grammar. Its terminals are: + * ( ) id. Showing the last answer that worked.');
  await expect(page.getByTestId('slr-answer')).toHaveText('12 LR(0) item sets; the grammar is SLR(1). Input rejected.');
  await page.getByTestId('slr-grammar').fill('E -> E + T');
  await expect(page.getByTestId('slr-error')).toContainText('T looks like a nonterminal but has no production.');
  await page.getByTestId('slr-grammar').fill('S -> CC\nC -> cC | d');
  await page.getByTestId('slr-input').fill('cdcd');
  await expect(page.getByTestId('slr-error')).toHaveCount(0);
  await expect(page.getByTestId('slr-answer')).toHaveText('7 LR(0) item sets; the grammar is SLR(1). Input accepted.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=slr&seed=7');
  const set = practiceSet(7, 5, ['slr']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('SLR(1) parsing');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
