import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The AC-3 lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('AC-3 lab: arc revisions, a wiped domain, an unsolvable consistent problem, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('arc consistency');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 508');
  await page.getByTestId('lab-ac-3').click();
  await expect(page).toHaveURL(/\/lab\/arcconsistency$/);

  await expect(page.getByTestId('ac-answer')).toHaveText('AC-3 makes every arc consistent in 18 revisions, removing 2 values. Backtracking then finds WA = r, NT = g, SA = b, Q = r, NSW = g, V = r, T = r after trying 9 values.');
  await expect(page.getByTestId('ac-domains-final')).toHaveText('After AC-3: WA = {r}; NT = {g, b}; SA = {g, b}; Q = {r, g, b}; NSW = {r, g, b}; V = {r, g, b}; T = {r, g, b}.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Revise WA → NT: every value of WA has support in NT. No change.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Revise NT → WA: r has no support in WA = {r}, so NT = {g, b}.');
  await both(page, '/lab/arcconsistency map', findings);

  await page.getByTestId('ac-example-1').click();
  await expect(page.getByTestId('ac-answer')).toHaveText('AC-3 empties the domain of SA after 20 arc revisions, so the problem has no solution.');
  await expect(page.getByTestId('ac-steps')).toContainText('NT→Q');

  await page.getByTestId('ac-example-2').click();
  await expect(page.getByTestId('ac-answer')).toHaveText('AC-3 makes every arc consistent in 5 revisions, removing 6 values. Backtracking then finds A = 1, B = 2, C = 3 after trying 3 values.');

  await page.getByTestId('ac-example-3').click();
  await expect(page.getByTestId('ac-answer')).toHaveText('AC-3 makes every arc consistent in 6 revisions, removing 0 values. Backtracking still finds no solution (10 values tried): arc consistency alone could not show it.');
  await both(page, '/lab/arcconsistency triangle', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ac-constraints').fill('X ≠ Y, Y ≠ W');
  await expect(page.getByTestId('ac-error')).toHaveText('The constraint "Y ≠ W" uses W, which has no domain. Showing the last answer that worked.');
  await expect(page.getByTestId('ac-answer')).toContainText('Backtracking still finds no solution');
  await page.getByTestId('ac-constraints').fill('X ≠ Y, Y ≠ Z');
  await expect(page.getByTestId('ac-error')).toHaveCount(0);
  await expect(page.getByTestId('ac-answer')).toHaveText('AC-3 makes every arc consistent in 4 revisions, removing 0 values. Backtracking then finds X = r, Y = g, Z = r after trying 4 values.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ac3&seed=7');
  const set = practiceSet(7, 5, ['ac3']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('AC-3 arc consistency');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
