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

test('palindrome lab: radii, mirror, comparisons, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('palindromic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 780');
  await page.getByTestId('lab-palindromic').click();
  await expect(page).toHaveURL(/\/lab\/manacher$/);

  await expect(page.getByTestId('pm-answer')).toHaveText('The longest palindrome in “banana” is “anana” (5 letters). There are 10 palindromic substrings in all.');
  await expect(page.getByTestId('lab-note')).toHaveText('Place 0, the mark: it is not inside a known palindrome; the end of the text is reached, so the radius is 0.');
  for (let i = 0; i < 7; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Place 7, “a”: its mirror, place 3, has radius 1, which reaches the edge. At least 1 is sure; 4 comparisons give radius 5. The right edge moves to 12.');
  await expect(page.getByTestId('pm-graph')).toHaveAttribute('aria-label', 'Marked text |b|a|n|a|n|a|. Place 7 has radius 5. Radii so far: 0 1 0 1 0 3 0 5.');
  await expect(page.getByTestId('pm-line').nth(3)).toHaveText('Comparisons: 13. Widening every place from nothing takes 21.');
  await both(page, '/lab/manacher banana', findings);

  await page.getByTestId('pm-example-4').click();
  await expect(page.getByTestId('pm-answer')).toHaveText('The longest palindrome in “abacabadabacaba” is “abacabadabacaba” (15 letters). There are 32 palindromic substrings in all.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/manacher long', findings);
  await page.getByTestId('pm-example-1').click();
  await expect(page.getByTestId('pm-answer')).toContainText('is “abba” (4 letters)');

  // Mistakes keep the last answer.
  await page.getByTestId('pm-text').fill('a b');
  await expect(page.getByTestId('pm-error')).toHaveText('Use only letters and digits, without spaces. Showing the last answer that worked.');
  await expect(page.getByTestId('pm-answer')).toContainText('“abba”');
  await page.getByTestId('pm-text').fill('Level');
  await expect(page.getByTestId('pm-error')).toHaveCount(0);
  await expect(page.getByTestId('pm-answer')).toHaveText('The longest palindrome in “level” is “level” (5 letters). There are 7 palindromic substrings in all.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=manacher&seed=7');
  const set = practiceSet(7, 5, ['manacher']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Manacher’s algorithm');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
