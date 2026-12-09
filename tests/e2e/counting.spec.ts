import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The counting lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('counting lab: nPr, nCr, repetition, circular, derangements, words, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('derangements');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 107');
  await page.getByTestId('lab-counting').click();
  await expect(page).toHaveURL(/\/lab\/counting$/);

  await expect(page.getByTestId('counting-answer')).toHaveText('5P3 = 60, 5C3 = 10');
  await expect(page.getByTestId('counting-permutations')).toHaveText('5! / 2! = 120 / 2 = 60');
  await expect(page.getByTestId('counting-combinations')).toHaveText('5! / (3! × 2!) = 120 / (6 × 2) = 10');
  await expect(page.getByTestId('counting-permRepeat')).toHaveText('5^3 = 125');
  await expect(page.getByTestId('counting-combRepeat')).toHaveText('C(7, 3) = 5,040 / (6 × 24) = 35');
  await expect(page.getByTestId('counting-circular')).toHaveText('4! = 24');
  await expect(page.getByTestId('counting-derangements')).toHaveText('D(5) = 4 × (9 + 2) = 44');
  await expect(page.getByTestId('counting-word-repeats')).toHaveText('LETTER has 6 letters; repeated: E × 2, T × 2.');
  await expect(page.getByTestId('counting-word-answer')).toHaveText('6! / (2! × 2!) = 720 / (2 × 2) = 180');
  await both(page, '/lab/counting default', findings);

  await page.getByTestId('counting-example-1').click();
  await expect(page.getByTestId('counting-answer')).toHaveText('10P4 = 5,040, 10C4 = 210');
  await page.getByTestId('counting-example-3').click();
  await expect(page.getByTestId('counting-answer')).toHaveText('3P5 = 0, 3C5 = 0');
  await expect(page.getByTestId('counting-combinations')).toHaveText('r is bigger than n, so it cannot be done without repeating: 0 ways.');
  await expect(page.getByTestId('counting-permRepeat')).toHaveText('3^5 = 243');
  await both(page, '/lab/counting r bigger than n', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('counting-n').fill('0');
  await expect(page.getByTestId('counting-error')).toContainText('n must be between 1 and 30.');
  await expect(page.getByTestId('counting-answer')).toHaveText('3P5 = 0, 3C5 = 0');
  await page.getByTestId('counting-n').fill('abc');
  await expect(page.getByTestId('counting-error')).toContainText('n must be a whole number, like 5.');
  await page.getByTestId('counting-n').fill('30');
  await page.getByTestId('counting-r').fill('15');
  await expect(page.getByTestId('counting-error')).toHaveCount(0);
  await expect(page.getByTestId('counting-answer')).toContainText('30C15 = 155,117,520');

  await page.getByTestId('counting-word-1').click();
  await expect(page.getByTestId('counting-word-answer')).toHaveText('11! / (4! × 4! × 2!) = 39,916,800 / (24 × 24 × 2) = 34,650');
  await page.getByTestId('counting-word-3').click();
  await expect(page.getByTestId('counting-word-repeats')).toHaveText('MATHS has 5 letters, all different.');
  await expect(page.getByTestId('counting-word-answer')).toHaveText('All 5 letters are different: 5! = 120');
  await page.getByTestId('counting-word').fill('two words');
  await expect(page.getByTestId('counting-word-error')).toContainText('Use letters and digits only, with no spaces.');
  await expect(page.getByTestId('counting-word-answer')).toHaveText('All 5 letters are different: 5! = 120');
  await page.getByTestId('counting-word').fill('apple');
  await expect(page.getByTestId('counting-word-answer')).toHaveText('5! / (2!) = 120 / 2 = 60');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=arrange&seed=7');
  const set = practiceSet(7, 5, ['arrange']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Permutations and combinations');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
