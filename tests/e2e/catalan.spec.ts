import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Catalan numbers lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Catalan numbers lab: three routes to Cₙ, mountain paths, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dyck');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 494');
  await page.getByTestId('lab-catalan').click();
  await expect(page).toHaveURL(/\/lab\/catalan$/);

  await expect(page.getByTestId('ct-answer')).toHaveText('C₄ = 14: there are 14 balanced strings of 4 bracket pairs.');
  await expect(page.getByTestId('ct-line').nth(0)).toHaveText('Closed form: Cₙ = C(2n, n) ÷ (n + 1) = C(8, 4) ÷ 5 = 70 ÷ 5 = 14.');
  await expect(page.getByTestId('ct-line').nth(1)).toContainText('so Cₙ = 70 − 56 = 14.');
  await expect(page.getByTestId('ct-line').nth(2)).toContainText('C₄ = C₀C₃ + C₁C₂ + C₂C₁ + C₃C₀ = 5 + 2 + 2 + 5 = 14');
  await expect(page.getByTestId('ct-words')).toContainText('All 14: (((())))  ((()()))');
  await both(page, '/lab/catalan count', findings);

  await page.getByTestId('ct-n').fill('12');
  await expect(page.getByTestId('ct-answer')).toHaveText('C₁₂ = 208,012: there are 208,012 balanced strings of 12 bracket pairs.');
  await expect(page.getByTestId('ct-too-big')).toBeVisible();

  await page.getByTestId('ct-example-2').click();
  await expect(page.getByTestId('ct-answer')).toHaveText('Balanced: 4 pairs, string 7 of 14, deepest nesting 2.');
  await expect(page.getByTestId('ct-line').nth(3)).toHaveText('Matching pairs (positions from 1): 1–6, 2–3, 4–5, 7–8.');
  await both(page, '/lab/catalan balanced path', findings);

  await page.getByTestId('ct-example-3').click();
  await expect(page.getByTestId('ct-answer')).toHaveText('Not balanced: the path first dips below the axis at step 3.');
  await expect(page.getByTestId('ct-line').nth(3)).toContainText('ends at −2 with 2 ( and 4 )');
  await both(page, '/lab/catalan reflected path', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ct-word').fill('(()]');
  await expect(page.getByTestId('ct-error')).toContainText('"]" is not a bracket. Use only ( and ).');
  await expect(page.getByTestId('ct-answer')).toHaveText('Not balanced: the path first dips below the axis at step 3.');
  await page.getByTestId('ct-word').fill('((()');
  await expect(page.getByTestId('ct-error')).toHaveCount(0);
  await expect(page.getByTestId('ct-answer')).toHaveText('Not balanced: 2 ( are never closed.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=catalan&seed=7');
  const set = practiceSet(7, 5, ['catalan']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Catalan numbers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
