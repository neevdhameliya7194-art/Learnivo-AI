import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The poset lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('poset lab: Hasse diagram of D30, a poset that is not a lattice, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('hasse');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 149');
  await page.getByTestId('lab-posets').click();
  await expect(page).toHaveURL(/\/lab\/poset$/);

  const lines = page.getByTestId('ps-line');
  await expect(page.getByTestId('ps-answer')).toHaveText('6 ∨ 10 = 30, 6 ∧ 10 = 2; a lattice, 12 Hasse edges.');
  await expect(lines.nth(1)).toHaveText('Hasse diagram (y covers x: x divides y with nothing in between): 1–2, 1–3, 1–5, 2–6, 2–10, 3–6, 3–15, 5–10, 5–15, 6–30, 10–30, 15–30. 12 edges.');
  await expect(lines.nth(3)).toHaveText('A longest chain: 1 < 2 < 6 < 30 (4 elements).');
  await expect(lines.nth(6)).toHaveText('Every pair has a least upper bound and a greatest lower bound, so this poset is a lattice.');
  await expect(page.getByTestId('ps-table')).toContainText('covered by');
  await both(page, '/lab/poset D30', findings);

  await page.getByTestId('ps-example-1').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('4 ∨ 6 = 12, 4 ∧ 6 = 2; a lattice, 10 Hasse edges.');
  await page.getByTestId('ps-example-2').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('2 ∨ 3 = none, 2 ∧ 3 = 1; not a lattice, 6 Hasse edges.');
  await expect(lines.nth(6)).toHaveText('Not a lattice: {2, 3} has no least upper bound (upper bounds: 12, 18).');
  await both(page, '/lab/poset no join', findings);
  await page.getByTestId('ps-example-3').click();
  await expect(page.getByTestId('ps-answer')).toHaveText('4 ∨ 5 = 20, 4 ∧ 5 = none; not a lattice, 6 Hasse edges.');
  await expect(lines.nth(2)).toHaveText('Minimal: 2, 5; maximal: 20, 25. Least element: none; greatest element: none.');

  // Mistakes keep the last answer.
  await page.getByTestId('ps-set').fill('D720');
  await expect(page.getByTestId('ps-error')).toContainText('D720 has 30 divisors: pick a number with at most 16.');
  await expect(page.getByTestId('ps-answer')).toHaveText('4 ∨ 5 = 20, 4 ∧ 5 = none; not a lattice, 6 Hasse edges.');
  await page.getByTestId('ps-set').fill('D12');
  await expect(page.getByTestId('ps-error')).toContainText('Pick b from the set: 1, 2, 3, 4, 6, 12.');
  await page.getByTestId('ps-b').fill('6');
  await expect(page.getByTestId('ps-error')).toHaveCount(0);
  await expect(page.getByTestId('ps-answer')).toHaveText('4 ∨ 6 = 12, 4 ∧ 6 = 2; a lattice, 7 Hasse edges.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=poset&seed=7');
  const set = practiceSet(7, 5, ['poset']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Posets and Hasse diagrams');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
