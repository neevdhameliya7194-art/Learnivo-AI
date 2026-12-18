import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The DFA product lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('DFA product lab: intersection, equivalence, difference, missing moves, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cross-product');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 359');
  await page.getByTestId('lab-product').click();
  await expect(page).toHaveURL(/\/lab\/dfaproduct$/);

  await expect(page.getByTestId('dp-answer')).toHaveText('A ∩ B: 4 reachable pairs of 4, 1 accepting; shortest accepted string b.');
  await expect(page.getByTestId('dp-line').nth(4)).toHaveText('Test abab: (E, X) → (O, X) → (O, Y) → (E, X) → (E, Y); A accepts, B accepts, so A ∩ B accepts');
  await expect(page.getByTestId('dp-table')).toContainText('(O, Y)');
  await both(page, '/lab/dfaproduct intersection', findings);

  await page.getByTestId('dp-example-1').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('A ⊕ B accepts nothing, so A and B accept the same language (4 reachable pairs checked).');
  await page.getByTestId('dp-op-and').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('A ∩ B: 4 reachable pairs of 12, 2 accepting; shortest accepted string ab.');
  await page.getByTestId('dp-example-2').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('A − B: 4 reachable pairs of 4, 1 accepting; shortest accepted string ε.');
  await expect(page.getByTestId('dp-line').nth(4)).toHaveText('Test aab: (E, X) → (O, X) → (E, X) → (E, Y); A accepts, B accepts, so A − B rejects');
  await page.getByTestId('dp-example-3').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('A ∩ B accepts nothing: no reachable pair of the 4 is accepting.');
  await expect(page.getByTestId('dp-line').nth(0)).toHaveText('Alphabet {a, b}. A has 3 states and B has 2 (counting the dead state ∅ added for missing moves), so there are 3 × 2 = 6 possible pairs');
  await both(page, '/lab/dfaproduct missing moves', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('dp-test').fill('abc');
  await expect(page.getByTestId('dp-error')).toHaveText('The test string uses "c", which is not in the alphabet {a, b}. Showing the last answer that worked.');
  await expect(page.getByTestId('dp-answer')).toHaveText('A ∩ B accepts nothing: no reachable pair of the 4 is accepting.');
  await page.getByTestId('dp-test').fill('');
  await expect(page.getByTestId('dp-error')).toHaveCount(0);
  await page.getByTestId('dp-op-or').click();
  await expect(page.getByTestId('dp-answer')).toHaveText('A ∪ B: 4 reachable pairs of 6, 2 accepting; shortest accepted string a.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dfaprod&seed=7');
  const set = practiceSet(7, 5, ['dfaprod']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Product of two DFAs');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
