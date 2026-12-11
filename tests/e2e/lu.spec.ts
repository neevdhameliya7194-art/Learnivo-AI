import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The LU lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('LU lab: Doolittle and Crout, steps, singular and zero pivots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('doolittle');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 144');
  await page.getByTestId('lab-lu').click();
  await expect(page).toHaveURL(/\/lab\/lu$/);

  const lines = page.getByTestId('lu-line');
  await expect(page.getByTestId('lu-answer')).toHaveText('x = (1, 1, 2); det A = −16');
  await expect(lines.nth(2)).toHaveText("det A = det L × det U = product of U's diagonal = 2 × (−8) × 1 = −16.");
  await expect(lines.nth(3)).toHaveText('Forward substitution, Ly = b from the top: y = (5, −12, 2).');
  await expect(page.getByTestId('lab-note')).toHaveText('u₁₁ = a₁₁ = 2');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('u₃₃ = a₃₃ − l₃₁u₁₃ − l₃₂u₂₃ = 2 − (−1)·1 − (−1)·(−2) = 1');
  await expect(page.getByTestId('lu-u')).toContainText('−8');
  await both(page, '/lab/lu doolittle', findings);

  await page.getByTestId('lu-crout').click();
  await expect(page.getByTestId('lu-answer')).toHaveText('x = (1, 1, 2); det A = −16');
  await expect(lines.nth(0)).toHaveText('Crout: U has 1s on its diagonal. Work column by column: column k of L, then row k of U.');
  await expect(lines.nth(2)).toHaveText("det A = det L × det U = product of L's diagonal = 2 × (−8) × 1 = −16.");
  await page.getByTestId('lu-example-1').click();
  await expect(page.getByTestId('lu-answer')).toHaveText('x = (1, 0.5, −0.5); det A = 10');
  await page.getByTestId('lu-example-2').click();
  await expect(page.getByTestId('lu-answer')).toHaveText('A = LU (Doolittle), det A = −6');
  await page.getByTestId('lu-example-3').click();
  await expect(page.getByTestId('lu-answer')).toHaveText('x = (0.009174, 0.5711, 0.6124, 0.4977); det A = 2180');
  await both(page, '/lab/lu 4x4', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lu-b').fill('');
  await expect(page.getByTestId('lu-answer')).toHaveText('A = LU (Doolittle), det A = 2180');
  await page.getByTestId('lu-a').fill('0 1; 1 0');
  await expect(page.getByTestId('lu-error')).toContainText('The pivot u₁₁ is 0, so this A has no LU factorisation without row swaps. Swap two rows (PA = LU) and try again.');
  await expect(page.getByTestId('lu-answer')).toHaveText('A = LU (Doolittle), det A = 2180');
  await page.getByTestId('lu-a').fill('1 2; 2 4');
  await page.getByTestId('lu-b').fill('3 6');
  await expect(page.getByTestId('lu-error')).toHaveCount(0);
  await expect(page.getByTestId('lu-answer')).toHaveText('A = LU (Doolittle), det A = 0: no unique solution');
  await page.getByTestId('lu-b').fill('3 6 9');
  await expect(page.getByTestId('lu-error')).toContainText('b needs 2 numbers, one for each row of A (it has 3).');
  await expect(page.getByTestId('lu-answer')).toHaveText('A = LU (Doolittle), det A = 0: no unique solution');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lu&seed=7');
  const set = practiceSet(7, 5, ['lu']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('LU decomposition');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
