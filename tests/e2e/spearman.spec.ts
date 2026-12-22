import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The rank correlation lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Spearman rank correlation lab: judges, ties with the correction, opposite order, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('spearman');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 495');
  await page.getByTestId('lab-rank').click();
  await expect(page).toHaveURL(/\/lab\/spearman$/);

  await expect(page.getByTestId('sp-answer')).toHaveText('ρ = 1 − 6 × (200) / (10 × (10² − 1)) = −0.2121: a very weak negative rank correlation.');
  await expect(page.getByTestId('sp-sum')).toHaveText('Σd² = 200, n = 10, n(n² − 1) = 990.');
  await expect(page.getByTestId('sp-ties')).toHaveText('No ties, so no correction is needed and ρ equals Pearson’s r on the ranks.');
  await both(page, '/lab/spearman judges', findings);

  await page.getByTestId('sp-example-1').click();
  await expect(page.getByTestId('sp-answer')).toHaveText(
    'ρ = 1 − 6 × (72 + 3) / (10 × (10² − 1)) = 0.5455: a moderate positive rank correlation (with the tie correction; Pearson’s r on the ranks is 0.5556).',
  );
  await expect(page.getByTestId('sp-ties')).toHaveText(
    'Ties: 2 × 75 in the first list share rank 2.5, adding (2³ − 2)/12 = 0.5; 3 × 64 in the first list share rank 6, adding (3³ − 3)/12 = 2; 2 × 68 in the second list share rank 3.5, adding (2³ − 2)/12 = 0.5. Correction CF = 3.',
  );
  await both(page, '/lab/spearman ties', findings);
  await page.getByTestId('sp-example-2').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('ρ = 1 − 6 × (70) / (6 × (6² − 1)) = −1: a perfect negative rank correlation.');

  // Mistakes keep the last answer.
  await page.getByTestId('sp-y').fill('95, 90, 71');
  await expect(page.getByTestId('sp-error')).toHaveText('The lists must pair up: the first has 6 values and the second has 3. Showing the last answer that worked.');
  await expect(page.getByTestId('sp-answer')).toContainText('perfect negative');
  await page.getByTestId('sp-y').fill('7 7 7 7 7 7');
  await expect(page.getByTestId('sp-error')).toContainText('All the second values are equal');
  await page.getByTestId('sp-y').fill('1, 2, 3, 4, 5, 6');
  await expect(page.getByTestId('sp-error')).toHaveCount(0);
  await expect(page.getByTestId('sp-answer')).toHaveText('ρ = 1 − 6 × (0) / (6 × (6² − 1)) = 1: a perfect positive rank correlation.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=spearman&seed=7');
  const set = practiceSet(7, 5, ['spearman']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Spearman rank correlation');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
