import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The functions lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Functions lab: bijection and inverse, one-one, onto, not a function, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('injective');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 382');
  await page.getByTestId('lab-functions').click();
  await expect(page).toHaveURL(/\/lab\/funcmap$/);

  await expect(page.getByTestId('fn-answer')).toHaveText('f is a bijection (one-one and onto), so f⁻¹ exists: a→3, b→1, c→2.');
  await expect(page.getByTestId('fn-table')).toHaveText('Function: Yes. One-one: Yes. Onto: Yes. Bijective: Yes.');
  await expect(page.getByTestId('fn-steps')).toContainText('From |A| = 3 to |B| = 3: 27 functions (3^3), 6 one-one (3!/0!), 6 onto (inclusion–exclusion) and 6 bijections.');
  await both(page, '/lab/funcmap bijection', findings);

  await page.getByTestId('fn-example-2').click();
  await expect(page.getByTestId('fn-answer')).toHaveText('f is onto but not one-one: f(1) = f(4) = x.');
  await expect(page.getByTestId('fn-steps')).toContainText('81 functions (3^4), 0 one-one (|A| > |B|), 36 onto');

  await page.getByTestId('fn-example-3').click();
  await expect(page.getByTestId('fn-answer')).toHaveText('Not a function: 1 has two images (a and b); 3 has no image.');
  await expect(page.getByTestId('fn-table')).toHaveText('Function: No, so one-one and onto do not apply.');
  await both(page, '/lab/funcmap not a function', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fn-example-1').click();
  await expect(page.getByTestId('fn-answer')).toHaveText('f is one-one but not onto: b has no preimage.');
  await page.getByTestId('fn-f').fill('1→a, 2→c, 3→d, 4→b');
  await expect(page.getByTestId('fn-error')).toContainText('4 is not in A, so it cannot have an arrow.');
  await expect(page.getByTestId('fn-answer')).toHaveText('f is one-one but not onto: b has no preimage.');
  await page.getByTestId('fn-a').fill('1 2 3 4');
  await expect(page.getByTestId('fn-error')).toHaveCount(0);
  await expect(page.getByTestId('fn-answer')).toHaveText('f is a bijection (one-one and onto), so f⁻¹ exists: a→1, b→4, c→2, d→3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=funcmap&seed=7');
  const set = practiceSet(7, 5, ['funcmap']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('One-one and onto functions');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
