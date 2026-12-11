import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The sets lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('sets lab: operations, complements, subset, disjoint, power set, product, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('power set');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 150');
  await page.getByTestId('lab-sets').click();
  await expect(page).toHaveURL(/\/lab\/sets$/);

  await expect(page.getByTestId('sets-answer')).toHaveText('|A ∪ B| = |A| + |B| − |A ∩ B| = 5 + 4 − 2 = 7');
  await expect(page.getByTestId('sets-given')).toHaveText('A = {1, 2, 3, 4, 5}, B = {4, 5, 6, 7}, U = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10}');
  await expect(page.getByTestId('sets-fact')).toHaveText(['Neither set is a subset of the other.', 'A and B are not disjoint: they share 2 elements.']);
  await expect(page.getByTestId('sets-symmetric')).toHaveText('A ⊕ B = {1, 2, 3, 6, 7}: in exactly one of A and B.');
  await expect(page.getByTestId('sets-notUnion')).toHaveText('(A ∪ B)′ = {8, 9, 10}: in neither A nor B.');
  await expect(page.getByTestId('sets-demorgan')).toHaveText(['(A ∪ B)′ = A′ ∩ B′ = {8, 9, 10}', '(A ∩ B)′ = A′ ∪ B′ = {1, 2, 3, 6, 7, 8, 9, 10}']);
  await expect(page.getByTestId('sets-power')).toHaveText('A has 5 elements, so its power set P(A) has 2^5 = 32 subsets.');
  await expect(page.getByTestId('sets-product')).toHaveText('A × B has 5 × 4 = 20 ordered pairs.');
  await both(page, '/lab/sets overlapping', findings);

  await page.getByTestId('sets-example-1').click();
  await expect(page.getByTestId('sets-answer')).toHaveText('|A ∪ B| = |A| + |B| − |A ∩ B| = 2 + 4 − 2 = 4');
  await expect(page.getByTestId('sets-fact').first()).toHaveText('A ⊂ B: every element of A is in B, and B has more.');
  await expect(page.getByTestId('sets-no-universe')).toBeVisible();
  await expect(page.getByTestId('sets-notA')).toHaveCount(0);
  await expect(page.getByTestId('sets-power')).toHaveText('A has 2 elements, so its power set P(A) has 2^2 = 4 subsets: ∅, {a}, {b}, {a, b}');
  await both(page, '/lab/sets subset', findings);

  await page.getByTestId('sets-example-2').click();
  await expect(page.getByTestId('sets-fact').nth(1)).toHaveText('A and B are disjoint: they share no element.');
  await expect(page.getByTestId('sets-intersection')).toHaveText('A ∩ B = ∅: in both A and B.');
  await expect(page.getByTestId('sets-notUnion')).toHaveText('(A ∪ B)′ = {6}: in neither A nor B.');

  await page.getByTestId('sets-example-3').click();
  await expect(page.getByTestId('sets-product')).toHaveText('A × B has 2 × 3 = 6 ordered pairs: (1, x), (1, y), (1, z), (2, x), (2, y), (2, z)');

  // Mistakes keep the last result.
  await page.getByTestId('sets-u').fill('1 2');
  await expect(page.getByTestId('sets-error')).toContainText('x is in B but not in the universal set U.');
  await expect(page.getByTestId('sets-answer')).toHaveText('|A ∪ B| = |A| + |B| − |A ∩ B| = 2 + 3 − 0 = 5');
  await page.getByTestId('sets-u').fill('');
  await expect(page.getByTestId('sets-error')).toHaveCount(0);
  await page.getByTestId('sets-a').fill('{}');
  await expect(page.getByTestId('sets-power')).toHaveText('A has 0 elements, so its power set P(A) has 2^0 = 1 subset: ∅');
  await expect(page.getByTestId('sets-product')).toHaveText('A × B has 0 × 3 = 0 ordered pairs.');
  await expect(page.getByTestId('sets-fact').first()).toHaveText('A ⊂ B: every element of A is in B, and B has more.');
  await page.getByTestId('sets-a').fill('1 2 3 4 5 6 7 8 9 10 11 12 13');
  await expect(page.getByTestId('sets-error')).toContainText('A has more than 12 elements.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=sets&seed=7');
  const set = practiceSet(7, 5, ['sets']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Inclusion-exclusion');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
