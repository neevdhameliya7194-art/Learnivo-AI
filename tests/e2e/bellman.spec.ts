import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Bellman–Ford lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('Bellman–Ford lab: negative edges, early stop, negative cycle, distance vector, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-tag-dsa').click();
  await page.getByTestId('lab-bellman–ford').click();
  await expect(page).toHaveURL(/\/lab\/bellman$/);

  await expect(page.getByTestId('bf-answer')).toHaveText('Shortest distances from S: S 0, T 2, X 4, Y 7, Z −2');
  await expect(page.getByTestId('bf-path')).toContainText(['T: S → Y → X → T', 'X: S → Y → X', 'Y: S → Y', 'Z: S → Y → X → T → Z']);
  await expect(page.getByTestId('bf-update').first()).toHaveText('S->T: 0 + 6 = 6, better than ∞, so d(T) = 6.');
  await both(page, '/lab/bellman bf', findings);

  // Another source.
  await page.getByTestId('bf-source-Z').click();
  await expect(page.getByTestId('bf-answer')).toContainText('Shortest distances from Z: S 2');

  await page.getByTestId('bf-example-2').click();
  await expect(page.getByTestId('bf-answer')).toHaveText('Negative cycle reachable from A: edge B->C can still be relaxed after 3 passes');
  await expect(page.getByTestId('bf-path')).toHaveCount(0);
  await page.getByTestId('bf-edges').fill('A->B 1, B->');
  await expect(page.getByTestId('bf-error')).toContainText('is not an edge');
  await expect(page.getByTestId('bf-answer')).toContainText('Negative cycle');
  await both(page, '/lab/bellman cycle', findings);

  await page.getByTestId('bf-tab-dv').click();
  await expect(page.getByTestId('dv-answer')).toHaveText('Stable after 2 rounds of exchange');
  await expect(page.getByTestId('dv-change')).toContainText(['A to D: 7 → 4 via B (1 + 3).']);
  await page.getByTestId('dv-router-C').click();
  await expect(page.getByTestId('dv-table')).toContainText('A');
  await page.getByTestId('dv-edges').fill('A-B 0');
  await expect(page.getByTestId('dv-error')).toContainText('must be positive');
  await expect(page.getByTestId('dv-answer')).toHaveText('Stable after 2 rounds of exchange');
  await page.getByTestId('dv-example-1').click();
  await expect(page.getByTestId('dv-error')).toHaveCount(0);
  await both(page, '/lab/bellman dv', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bellman&seed=2');
  const set = practiceSet(2, 5, ['bellman']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bellman–Ford distances');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
