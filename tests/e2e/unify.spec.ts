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

test('Unification lab: terms, types, clash, occurs check, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('occurs check');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 711');
  await page.getByTestId('lab-unification').click();
  await expect(page).toHaveURL(/\/lab\/unify$/);

  await expect(page.getByTestId('un-answer')).toHaveText('They unify with X = h(a), Y = a.');
  await expect(page.getByTestId('lab-note')).toHaveText('f(X, g(Y)) = f(h(Y), g(a)): the same name f on both sides. Compare the 2 arguments in pairs.');
  await expect(page.getByTestId('un-found')).toHaveText('nothing yet');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('un-found')).toHaveText('X = h(Y)');
  await expect(page.getByTestId('un-rest')).toHaveText('g(Y) = g(a)');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('No equation is left. Both terms become f(h(a), g(a)).');
  await both(page, '/lab/unify terms', findings);

  await page.getByTestId('un-example-1').click();
  await expect(page.getByTestId('un-answer')).toHaveText('They unify with A = int, B = bool, C = list(int) → list(bool).');
  await page.getByTestId('un-example-2').click();
  await expect(page.getByTestId('un-answer')).toHaveText('They do not unify: a and b are different.');
  await page.getByTestId('un-example-3').click();
  await expect(page.getByTestId('un-answer')).toHaveText('They do not unify: Y would have to be g(g(Y)), which contains Y itself.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('(occurs check)');
  await both(page, '/lab/unify occurs check', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('un-a').fill('f(X');
  await expect(page.getByTestId('un-error')).toHaveText('First term: A “)” is missing at the end. Showing the last answer that worked.');
  await expect(page.getByTestId('un-answer')).toContainText('which contains Y itself');
  await page.getByTestId('un-a').fill('f(X, X)');
  await expect(page.getByTestId('un-error')).toHaveCount(0);
  await expect(page.getByTestId('un-answer')).toContainText('They do not unify');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=unify&seed=7');
  const set = practiceSet(7, 5, ['unify']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Unification');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
