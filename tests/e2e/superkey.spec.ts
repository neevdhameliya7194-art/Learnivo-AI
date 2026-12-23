import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The superkey lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Superkey lab: inclusion–exclusion, every set, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('superkeys');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 575');
  await page.getByTestId('lab-superkeys').click();
  await expect(page).toHaveURL(/\/lab\/superkey$/);

  await expect(page.getByTestId('sk-answer')).toHaveText('R(A, B, C, D) has 7 superkeys out of 2⁴ = 16 attribute sets: every set that contains AB or CD.');
  await expect(page.getByTestId('sk-sum')).toHaveText('2² + 2² − 2⁰ = 4 + 4 − 1 = 7');
  await expect(page.getByTestId('sk-prime')).toHaveText('Prime attributes (in some candidate key): A, B, C, D. Non-prime: none.');
  await expect(page.getByTestId('sk-terms')).toContainText('AB & CD');
  await both(page, '/lab/superkey two keys', findings);

  await page.getByTestId('sk-example-3').click();
  await expect(page.getByTestId('sk-answer')).toHaveText('R(A, B, C, D, E, F) has 46 superkeys out of 2⁶ = 64 attribute sets: every set that contains A, BC or DE.');
  await expect(page.getByTestId('sk-sum')).toHaveText('2⁵ + 2⁴ + 2⁴ − 2³ − 2³ − 2² + 2¹ = 32 + 16 + 16 − 8 − 8 − 4 + 2 = 46');
  await expect(page.getByTestId('sk-prime')).toHaveText('Prime attributes (in some candidate key): A, B, C, D, E. Non-prime: F.');
  await both(page, '/lab/superkey three keys', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sk-keys').fill('A, AB');
  await expect(page.getByTestId('sk-error')).toContainText('AB contains the key A, so it is not a candidate key (not minimal).');
  await expect(page.getByTestId('sk-answer')).toContainText('has 46 superkeys');
  await page.getByTestId('sk-attrs').fill('ABCDEFGHIJ');
  await page.getByTestId('sk-keys').fill('AB, CD');
  await expect(page.getByTestId('sk-error')).toHaveCount(0);
  await expect(page.getByTestId('sk-answer')).toHaveText('R(A, B, C, D, E, F, G, H, I, J) has 448 superkeys out of 2¹⁰ = 1024 attribute sets: every set that contains AB or CD.');
  await expect(page.getByTestId('sk-nogrid')).toBeVisible();

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=superkey&seed=7');
  const set = practiceSet(7, 5, ['superkey']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Counting superkeys');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
