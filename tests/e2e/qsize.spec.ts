import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The query size estimation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Query size estimation lab: selections, join size, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('selectivity');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 532');
  await page.getByTestId('lab-query').click();
  await expect(page).toHaveURL(/\/lab\/qsize$/);

  await expect(page.getByTestId('qs-answer')).toHaveText('r ⋈ s on A ≈ 10000 tuples; σ A = 1000 ≈ 4 and σ A ≤ 1000 ≈ 2000 of the 10000 tuples of r.');
  await expect(page.getByTestId('qs-line').nth(3)).toHaveText('σ A = c ∨ B = b ≈ n_r · (1 − (1 − s1)(1 − s2)) = 10000 × (1 − 0.9996 × 0.75) = 2503');
  await expect(page.getByTestId('qs-line').nth(5)).toHaveText('r ⋈ s ≈ n_r · n_s ÷ max(V(A, r), V(A, s)) = 10000 × 5000 ÷ 5000 = 10000 (the other estimate, n_r · n_s ÷ 2500 = 20000, is not lower) (A is a key of s, so each r tuple joins at most one s tuple: at most n_r)');
  await expect(page.getByTestId('qs-table')).toContainText('50000000');
  await both(page, '/lab/qsize orders', findings);

  await page.getByTestId('qs-example-1').click();
  await expect(page.getByTestId('qs-line').nth(0)).toHaveText('σ A = 50: 50 is outside min to max (100 to 200), so no tuple can match: 0');
  await page.getByTestId('qs-example-2').click();
  await expect(page.getByTestId('qs-answer')).toHaveText('r ⋈ s on A ≈ 1000 tuples; σ A = −5 ≈ 50 and σ A ≤ −5 ≈ 100 of the 400 tuples of r.');
  await expect(page.getByTestId('qs-line').nth(1)).toHaveText('σ A ≤ −5 ≈ n_r · (c − min) ÷ (max − min) = 400 × (−5 − (−10)) ÷ (10 − (−10)) = 100');
  await page.getByTestId('qs-example-3').click();
  await expect(page.getByTestId('qs-answer')).toHaveText('r ⋈ s on A ≈ 600000 tuples; σ A = 250 ≈ 200 and σ A ≤ 250 ≈ 5000 of the 20000 tuples of r.');
  await both(page, '/lab/qsize many-to-many', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('qs-vas').fill('6000');
  await expect(page.getByTestId('qs-error')).toHaveText('V(A, s) = 6000 is more than the 3000 tuples of s. Showing the last answer that worked.');
  await expect(page.getByTestId('qs-answer')).toHaveText('r ⋈ s on A ≈ 600000 tuples; σ A = 250 ≈ 200 and σ A ≤ 250 ≈ 5000 of the 20000 tuples of r.');
  await page.getByTestId('qs-vas').fill('300');
  await expect(page.getByTestId('qs-error')).toHaveCount(0);
  await expect(page.getByTestId('qs-answer')).toHaveText('r ⋈ s on A ≈ 200000 tuples; σ A = 250 ≈ 200 and σ A ≤ 250 ≈ 5000 of the 20000 tuples of r.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=qsize&seed=7');
  const set = practiceSet(7, 5, ['qsize']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Query size estimation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
