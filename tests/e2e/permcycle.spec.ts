import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Permutation cycles lab: cycles, order, powers, products, identity, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('disjoint cycles');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 506');
  await page.getByTestId('lab-permutations').click();
  await expect(page).toHaveURL(/\/lab\/permcycle$/);

  await expect(page.getByTestId('permc-answer')).toHaveText('σ = (1 3 2)(4 5) has order 6 and is odd.');
  await expect(page.getByTestId('permc-line').nth(5)).toHaveText('Power: 100 leaves remainder 4 when divided by the order 6, so σ^100 = σ^4 = (1 3 2).');
  await expect(page.getByTestId('permc-line').nth(6)).toHaveText('Products (right factor first): στ = (2 3 4 5) and τσ = (1 5 4 3). They differ: σ and τ do not commute.');
  await page.getByTestId('permc-show-inverse').click();
  await expect(page.getByTestId('permc-shown')).toHaveText('σ⁻¹ = (1 2 3)(4 5)');
  await both(page, '/lab/permcycle one-line', findings);

  await page.getByTestId('permc-example-1').click();
  await expect(page.getByTestId('permc-answer')).toHaveText('σ = (1 4 6)(2 7)(3 8 9 5) has order 12 and is even.');
  await page.getByTestId('permc-show-power').click();
  await expect(page.getByTestId('permc-shown')).toHaveText('σ^6 = (3 9)(5 8)');
  await both(page, '/lab/permcycle three cycles', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('permc-sigma').fill('3 1 4');
  await expect(page.getByTestId('permc-error')).toHaveText('σ: a one-line permutation of 3 numbers uses each of 1 to 3 once, but 2 is missing. Showing the last answer that worked.');
  await expect(page.getByTestId('permc-answer')).toHaveText('σ = (1 4 6)(2 7)(3 8 9 5) has order 12 and is even.');
  await page.getByTestId('permc-sigma').fill('1 2 3');
  await expect(page.getByTestId('permc-error')).toHaveCount(0);
  await expect(page.getByTestId('permc-answer')).toHaveText('σ is the identity e: nothing moves.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=permcycle&seed=7');
  const set = practiceSet(7, 5, ['permcycle']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Permutation cycles');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
