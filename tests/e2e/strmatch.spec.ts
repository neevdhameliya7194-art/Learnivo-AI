import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The string matching lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('string matching lab: prefix table, search, comparisons, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-string').click();
  await expect(page).toHaveURL(/\/lab\/strmatch$/);

  await expect(page.getByTestId('kmp-answer')).toHaveText('Found at position 10');
  await expect(page.getByTestId('kmp-lps-step')).toHaveCount(9);
  await expect(page.getByTestId('kmp-lps-step').nth(2)).toHaveText('i = 2: A matches pattern[0], so lps[2] = 1 ("A").');
  await expect(page.getByTestId('kmp-lps')).toContainText('4');
  await both(page, '/lab/strmatch textbook', findings);

  await page.getByTestId('kmp-example-1').click();
  await expect(page.getByTestId('kmp-answer')).toHaveText('Found at positions 0, 1, 2, 3');
  await page.getByTestId('kmp-example-2').click();
  await expect(page.getByTestId('kmp-answer')).toHaveText('Found at position 12');
  await expect(page.getByTestId('kmp-comparisons')).toContainText('the naive method makes 52.');
  await page.getByTestId('kmp-example-3').click();
  await expect(page.getByTestId('kmp-answer')).toHaveText('The pattern does not occur in the text');
  await expect(page.getByTestId('kmp-lps-step').nth(5)).toContainText('so lps[5] = 0.');
  await both(page, '/lab/strmatch no match', findings);

  // A mistake keeps the last search on screen.
  await page.getByTestId('kmp-pattern').fill('');
  await expect(page.getByTestId('kmp-error')).toHaveText('Type a pattern to search for. Showing the last search that worked.');
  await expect(page.getByTestId('kmp-answer')).toHaveText('The pattern does not occur in the text');
  await page.getByTestId('kmp-text').fill('to be or not to be');
  await page.getByTestId('kmp-pattern').fill('to be');
  await expect(page.getByTestId('kmp-answer')).toHaveText('Found at positions 0, 13');

  // Practise: the table typed with commas is accepted too.
  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=kmp&seed=3');
  const set = practiceSet(3, 5, ['kmp']);
  await page.getByTestId('practice-start').click();
  for (const [i, q] of set.entries()) {
    await expect(page.getByTestId('practice-name')).toHaveText('KMP prefix table');
    await page.getByTestId('practice-answer').fill(i === 0 ? q.answer.split(' ').join(', ') : q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
