import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Jury stability lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Jury stability lab: conditions, table, roots, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('jury');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 563');
  await page.getByTestId('lab-jury').click();
  await expect(page).toHaveURL(/\/lab\/jury$/);

  await expect(page.getByTestId('jy-poly')).toHaveText('P(z) = z⁴ − 1.2z³ + 0.07z² + 0.3z − 0.08');
  await expect(page.getByTestId('jy-answer')).toHaveText('Stable: all 5 Jury conditions hold, so every root of P(z) lies inside the unit circle.');
  await expect(page.getByTestId('jy-cond')).toHaveText(['✓ 1. P(1) > 0: P(1) = 0.09', '✓ 2. (−1)⁴·P(−1) > 0: (−1)⁴·P(−1) = 1.89', '✓ 3. |a₀| < a₄: |−0.08| = 0.08 against 1', '✓ 4. |b₀| > |b₃|: 0.9936 against 0.204', '✓ 5. |c₀| > |c₂|: 0.9456 against 0.315']);
  await expect(page.getByTestId('jy-table')).toContainText('−0.9936');
  await expect(page.getByTestId('jy-roots')).toHaveText('Roots: 0.8, 0.5, −0.5, 0.4. Largest |z| = 0.8.');
  await both(page, '/lab/jury stable', findings);

  await page.getByTestId('jy-example-1').click();
  await expect(page.getByTestId('jy-answer')).toHaveText('Not stable: condition 3, |a₀| < a₂, fails, so at least one root lies on or outside the unit circle.');
  await expect(page.getByTestId('jy-roots')).toHaveText('Roots: 0.132 + 1.069j, 0.132 − 1.069j. Largest |z| = 1.077.');

  await page.getByTestId('jy-example-3').click();
  await expect(page.getByTestId('jy-answer')).toHaveText('Not stable: condition 4, |b₀| > |b₂|, fails, so at least one root lies on or outside the unit circle.');
  await expect(page.getByTestId('jy-cond').nth(3)).toHaveText('✗ 4. |b₀| > |b₂|: 0.9414 against 1.17');
  await both(page, '/lab/jury table fails', findings);

  // A negative leading coefficient is flipped.
  await page.getByTestId('jy-coeffs').fill('-2 1');
  await expect(page.getByTestId('jy-poly')).toHaveText('P(z) = 2z − 1 (multiplied by −1 so the leading coefficient is positive)');
  await expect(page.getByTestId('jy-roots')).toHaveText('Roots: 0.5. Largest |z| = 0.5.');

  // Mistakes keep the last answer.
  await page.getByTestId('jy-coeffs').fill('0 1 0.5');
  await expect(page.getByTestId('jy-error')).toHaveText('The first coefficient (of the highest power of z) cannot be 0. Showing the last answer that worked.');
  await expect(page.getByTestId('jy-poly')).toContainText('P(z) = 2z − 1');
  await page.getByTestId('jy-coeffs').fill('1 −1.3 −0.08 0.24');
  await expect(page.getByTestId('jy-error')).toHaveCount(0);
  await expect(page.getByTestId('jy-answer')).toHaveText('Not stable: condition 1, P(1) > 0, fails, so at least one root lies on or outside the unit circle.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=jury&seed=7');
  const set = practiceSet(7, 5, ['jury']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Jury stability test');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
