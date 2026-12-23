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

test('Suffix array lab: doubling rounds, LCP, pattern search, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('suffix array');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 578');
  await page.getByTestId('lab-suffix').click();
  await expect(page).toHaveURL(/\/lab\/suffixarr$/);

  await expect(page.getByTestId('sx-answer')).toHaveText('Suffix array of banana: 5 3 1 0 4 2');
  await expect(page.getByTestId('lab-note')).toHaveText('Sort by the first letter. 3 different ranks for 6 suffixes, so some are tied. Next, compare 2 letters.');
  await both(page, '/lab/suffixarr first round', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Sort by the first 4 letters, using the pair (rank at i, rank at i + 2) from the last round. All 6 ranks are different, so the suffix array is ready.');
  await expect(page.getByTestId('sx-found')).toHaveText('“ana” starts at positions 1, 3: rows 1 to 2, side by side.');
  await both(page, '/lab/suffixarr last round', findings);
  await page.getByTestId('sx-example-1').click();
  await expect(page.getByTestId('sx-answer')).toHaveText('Suffix array of mississippi: 10 7 4 1 0 9 8 6 3 5 2');
  await expect(page.getByTestId('sx-line').last()).toHaveText('Different substrings = n(n + 1)/2 − sum of LCP = 66 − 13 = 53.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/suffixarr mississippi', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sx-text').fill('two words');
  await expect(page.getByTestId('sx-error')).toHaveText('The text may have only letters and digits, without spaces. Showing the last answer that worked.');
  await expect(page.getByTestId('sx-answer')).toHaveText('Suffix array of mississippi: 10 7 4 1 0 9 8 6 3 5 2');
  await page.getByTestId('sx-text').fill('aaaa');
  await page.getByTestId('sx-pattern').fill('b');
  await expect(page.getByTestId('sx-error')).toHaveCount(0);
  await expect(page.getByTestId('sx-answer')).toHaveText('Suffix array of aaaa: 3 2 1 0');
  await expect(page.getByTestId('sx-found')).toHaveText('“b” is not in the text.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=suffixarr&seed=7');
  const set = practiceSet(7, 5, ['suffixarr']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Suffix array');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
