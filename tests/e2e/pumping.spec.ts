import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The pumping lemma lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Pumping lemma lab: every split, the breaking i, regular languages, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pumping');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 298');
  await page.getByTestId('lab-pumping').click();
  await expect(page).toHaveURL(/\/lab\/pumping$/);

  await expect(page.getByTestId('pl-answer')).toHaveText('All 6 splits of w = aaabbb break, so p = 3 is not a pumping length for aⁿbⁿ.');
  await expect(page.getByTestId('pl-line').first()).toHaveText('The lemma lets the opponent choose any split with |xy| ≤ 3 and |y| ≥ 1: 6 splits for a string of 6 letters.');
  await expect(page.getByTestId('lab-note')).toHaveText('Split 1: x = ε, y = a, z = aabbb: i = 0 gives aabbb, not in the language because 2 a’s but 3 b’s.');
  await both(page, '/lab/pumping anbn', findings);

  // Primes need a bigger i for some splits.
  await page.getByTestId('pl-example-5').click();
  await expect(page.getByTestId('pl-desc')).toHaveText('L = a’s whose count is a prime number.');
  await expect(page.getByTestId('pl-answer')).toHaveText('All 6 splits of w = aaaaa break, so p = 3 is not a pumping length for a^prime.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Split 2: x = ε, y = aa, z = aaa: i = 3 gives aaaaaaaaa, not in the language because 9 is not prime.');
  await expect(page.getByTestId('pl-table')).toContainText('i = 3');

  // A regular language always has a split that survives.
  await page.getByTestId('pl-example-6').click();
  await expect(page.getByTestId('pl-answer')).toHaveText('2 of 6 splits break, but x = ε, y = a, z = abb pumps for i = 0 to 5, so this w does not refute p = 3.');
  await expect(page.getByTestId('pl-line').nth(1)).toHaveText('The language a*b* is regular, so for a large enough p some split always pumps. The lemma can never prove it non-regular.');
  await expect(page.getByTestId('lab-note')).toHaveText('Split 1: x = ε, y = a, z = abb: xyⁱz stays in the language for every i from 0 to 5. This split survives.');
  await expect(page.getByTestId('pl-table')).toContainText('never');
  await both(page, '/lab/pumping regular', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('pl-w').fill('aba');
  await expect(page.getByTestId('pl-error')).toHaveText('aba is not in the language: an a comes after a b. Showing the last answer that worked.');
  await expect(page.getByTestId('pl-answer')).toContainText('2 of 6 splits break');
  await page.getByTestId('pl-w').fill('ab');
  await expect(page.getByTestId('pl-error')).toContainText('w must be at least p = 3 letters long; it has 2.');
  await page.getByTestId('pl-p').fill('1');
  await expect(page.getByTestId('pl-error')).toHaveCount(0);
  await expect(page.getByTestId('pl-answer')).toHaveText('No split breaks: x = ε, y = a, z = b pumps for i = 0 to 3, so this w does not refute p = 1.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=pumping&seed=7');
  const set = practiceSet(7, 5, ['pumping']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Pumping lemma');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
