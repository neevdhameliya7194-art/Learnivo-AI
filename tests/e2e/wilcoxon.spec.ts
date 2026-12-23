import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Wilcoxon lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Wilcoxon lab: zeros dropped, tied ranks, exact and normal p, one sample, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('wilcoxon');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 583');
  await page.getByTestId('lab-wilcoxon').click();
  await expect(page).toHaveURL(/\/lab\/wilcoxon$/);

  await expect(page.getByTestId('wsr-answer')).toHaveText('T = 18 (W+ = 27, W− = 18, n = 9), z = 0.4743, p ≈ 0.6353 (normal approximation with tie correction) ≥ α = 0.05: no significant difference between the pairs.');
  await expect(page.getByTestId('wsr-zeros')).toHaveText('1 pair has d = 0 and is dropped, leaving n = 9.');
  await expect(page.getByTestId('wsr-working')).toHaveText('W+ + W− = n(n + 1)/2 = 45, T = min = 18. Mean n(n + 1)/4 = 22.5, σ = 8.434 (tie groups of 2).');
  await both(page, '/lab/wilcoxon normal', findings);

  await page.getByTestId('wsr-example-1').click();
  await expect(page.getByTestId('wsr-answer')).toHaveText('T = 1 (W+ = 35, W− = 1, n = 8), z = 2.31, exact p = 0.01563 < α = 0.05: reject H0; A tends to be larger than B.');
  await expect(page.getByTestId('wsr-zeros')).toHaveText('No zero differences, so n = 8.');
  await both(page, '/lab/wilcoxon exact', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('wsr-b').fill('66 65 72');
  await expect(page.getByTestId('wsr-error')).toContainText('Sample B has 3 values but sample A has 8: pairs need one B value each, or give a single claimed median.');
  await expect(page.getByTestId('wsr-error')).toContainText('Showing the last answer that worked.');
  await expect(page.getByTestId('wsr-answer')).toContainText('T = 1 (W+ = 35');
  await page.getByTestId('wsr-example-2').click();
  await expect(page.getByTestId('wsr-error')).toHaveCount(0);
  await expect(page.getByTestId('wsr-answer')).toHaveText('T = 16 (W+ = 62, W− = 16, n = 12), z = 1.765, exact p = 0.07715 ≥ α = 0.05: no significant shift from the claimed median.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=wilcoxon&seed=7');
  const set = practiceSet(7, 5, ['wilcoxon']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Wilcoxon signed-rank test');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
