import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The propositional logic lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('logic lab: tautology, equivalence, a counterexample, contradiction, three letters, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await expect(page.getByTestId('labs-count')).toHaveText('128 simulations in 16 subjects');
  await page.getByTestId('labs-search').fill('propositional');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 128');
  await page.getByTestId('lab-propositional').click();
  await expect(page).toHaveURL(/\/lab\/proplogic$/);

  await expect(page.getByTestId('logic-answer')).toHaveText('Tautology: true in all 4 rows.');
  await expect(page.getByTestId('logic-shown')).toHaveText('(p → q) ∧ p → q');
  await expect(page.getByTestId('logic-contrapositive')).toHaveText('Contrapositive: ¬q → ¬((p → q) ∧ p) (always equivalent to the original)');
  await expect(page.getByTestId('logic-equivalent')).toHaveCount(0);
  await both(page, '/lab/proplogic tautology', findings);

  await page.getByTestId('logic-example-1').click();
  await expect(page.getByTestId('logic-answer')).toHaveText('Contingency: true in 3 of 4 rows and false in 1.');
  await expect(page.getByTestId('logic-true-rows')).toHaveText('True when: p = T, q = F; p = F, q = T; p = F, q = F.');
  await expect(page.getByTestId('logic-equivalent')).toHaveText('Logically equivalent: the same value in all 4 rows.');
  await both(page, '/lab/proplogic equivalent', findings);

  await page.getByTestId('logic-example-3').click();
  await expect(page.getByTestId('logic-equivalent')).toHaveText('Not equivalent: they differ when p = T, q = F (the first is F, the second is T).');
  await expect(page.getByTestId('logic-converse')).toHaveText('Converse: q → p');
  await expect(page.getByTestId('logic-inverse')).toHaveText('Inverse: ¬p → ¬q');
  await page.getByTestId('logic-example-4').click();
  await expect(page.getByTestId('logic-answer')).toHaveText('Contradiction: false in all 2 rows.');
  await page.getByTestId('logic-example-5').click();
  await expect(page.getByTestId('logic-answer')).toHaveText('Contingency: true in 5 of 8 rows and false in 3.');
  await expect(page.getByTestId('logic-equivalent')).toHaveText('Logically equivalent: the same value in all 8 rows.');

  // Mistakes keep the last result.
  await page.getByTestId('logic-formula').fill('p &');
  await expect(page.getByTestId('logic-error')).toContainText('The formula ends too early: something is missing after the last symbol.');
  await expect(page.getByTestId('logic-answer')).toHaveText('Contingency: true in 5 of 8 rows and false in 3.');
  await page.getByTestId('logic-formula').fill('p xor q');
  await page.getByTestId('logic-second').fill('p q');
  await expect(page.getByTestId('logic-error')).toContainText('Second formula: Two statements are next to each other with no connective between them.');
  await page.getByTestId('logic-second').fill('');
  await expect(page.getByTestId('logic-answer')).toHaveText('Contingency: true in 2 of 4 rows and false in 2.');
  await expect(page.getByTestId('logic-shown')).toHaveText('p ⊕ q');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=logic&seed=7');
  const set = practiceSet(7, 5, ['logic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Truth table of a formula');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
