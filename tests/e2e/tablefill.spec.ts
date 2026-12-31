import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The table-filling lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Table-filling lab: rounds of marks, equivalent states, minimal DFA, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('table-filling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 787');
  await page.getByTestId('lab-dfa').click();
  await expect(page).toHaveURL(/\/lab\/tablefill$/);

  await expect(page.getByTestId('tf-answer')).toHaveText('8 states → 5 in the minimal DFA. Unreachable state D is dropped first. Equivalent: A = E; B = H. Marks came in rounds 0 to 2.');
  await expect(page.getByTestId('lab-note')).toHaveText('Round 0: mark each pair with one accepting and one non-accepting state (the empty string tells them apart): {A, C}, {B, C}, {C, E}, {C, F}, {C, G}, {C, H}.');
  for (let i = 0; i < 2; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 2: {A, G} on 0 goes to {B, G}, marked; {E, G} on 0 goes to {H, G}, marked.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Round 3: no unmarked pair leads to a marked pair on 0 or 1, so the table is finished. The pairs still blank are equivalent.');
  await expect(page.getByTestId('tf-minimal')).toContainText('AE');
  await expect(page.getByTestId('tf-witness')).toContainText('{A, C} by ε');
  await both(page, '/lab/tablefill eight states', findings);

  await page.getByTestId('tf-example-2').click();
  await expect(page.getByTestId('tf-answer')).toHaveText('6 states → 4 in the minimal DFA. Equivalent: Q1 = Q2; Q3 = Q4. Marks came in rounds 0 to 2.');
  await both(page, '/lab/tablefill six states', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('tf-accept').fill('Z');
  await expect(page.getByTestId('tf-error')).toContainText('Accepting state Z is not in the table.');
  await expect(page.getByTestId('tf-answer')).toContainText('Q1 = Q2; Q3 = Q4');
  await page.getByTestId('tf-table').fill('A: B C; B: B D; C: B C; D: B E; E: B C');
  await page.getByTestId('tf-accept').fill('E');
  await expect(page.getByTestId('tf-error')).toHaveCount(0);
  await expect(page.getByTestId('tf-answer')).toHaveText('5 states → 4 in the minimal DFA. Equivalent: A = C. Marks came in rounds 0 to 2.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tablefill&seed=7');
  const set = practiceSet(7, 5, ['tablefill']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('DFA minimisation: table filling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
