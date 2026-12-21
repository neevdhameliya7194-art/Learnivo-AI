import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Boyer–Moore lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Boyer–Moore lab: bad-character and good-suffix shifts, Horspool, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('boyer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 481');
  await page.getByTestId('lab-boyer–moore').click();
  await expect(page).toHaveURL(/\/lab\/boyermoore$/);

  await expect(page.getByTestId('bm-answer')).toHaveText('EXAMPLE occurs at shift 17. Boyer–Moore tried 5 alignments of the 18 possible and made 15 character comparisons; the naive method makes 27.');
  await expect(page.getByTestId('bm-table-bc')).toHaveText('Last occurrence in the pattern: E → 6, X → 1, A → 2, M → 3, P → 4, L → 5; every other character → −1.');
  await expect(page.getByTestId('bm-period')).toHaveText('After a full match the pattern moves by its smallest period, 6.');
  await expect(page.getByTestId('bm-shift')).toHaveText('Shift 0: mismatch at pattern index 6. Bad-character shift 7. Good-suffix shift 1. Move 7.');
  await expect(page.getByTestId('lab-note')).toHaveText('Shift 0: 1 comparison from the right, mismatch at pattern index 6 (text S, pattern E). Bad character: S is not in the pattern, so jump past it: 6 − (−1) = 7. Good suffix: no suffix has matched yet, so the good-suffix shift is 1. Shift by the larger, 7.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('bm-shift')).toHaveText('Shift 9: mismatch at pattern index 2. Bad-character shift 3. Good-suffix shift 6. Move 6.');
  await expect(page.getByTestId('bm-table')).toContainText('match');
  await both(page, '/lab/boyermoore EXAMPLE', findings);

  await page.getByTestId('bm-example-1').click();
  await expect(page.getByTestId('bm-answer')).toHaveText('GCAGAGAG occurs at shift 5. Boyer–Moore tried 5 alignments of the 17 possible and made 17 character comparisons; the naive method makes 30.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Shift 1: 3 comparisons from the right, mismatch at pattern index 5 (text C, pattern G). Bad character: the last C in the pattern is at index 1: 5 − 1 = 4. Good suffix: the matched suffix AG gives a good-suffix shift of 4. Shift by the larger, 4.');
  await expect(page.getByTestId('bm-table-gs')).toContainText('GAGAG');

  await page.getByTestId('bm-example-3').click();
  await expect(page.getByTestId('bm-answer')).toHaveText('abra occurs at shifts 0 and 7. Horspool tried 3 alignments of the 8 possible and made 9 character comparisons; the naive method makes 16.');
  await expect(page.getByTestId('bm-table-bc')).toHaveText('Horspool shift (m − 1 − last place before the end): a → 3, b → 2, r → 1; every other character → 4.');
  await expect(page.getByTestId('bm-shift')).toHaveText('Shift 0: full match. Bad-character shift 3. Move 3.');
  await expect(page.getByTestId('bm-table-gs')).toHaveCount(0);
  await both(page, '/lab/boyermoore Horspool', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bm-pattern').fill('abracadabra');
  await expect(page.getByTestId('bm-error')).toHaveText('Keep the pattern to 10 characters or fewer. Showing the last answer that worked.');
  await expect(page.getByTestId('bm-answer')).toContainText('Horspool tried 3 alignments');
  await page.getByTestId('bm-pattern').fill('cad');
  await expect(page.getByTestId('bm-error')).toHaveCount(0);
  await expect(page.getByTestId('bm-answer')).toContainText('cad occurs at shift 4.');
  await page.getByTestId('bm-text').fill('');
  await expect(page.getByTestId('bm-error')).toHaveText('Type the text to search. Showing the last answer that worked.');
  await expect(page.getByTestId('bm-answer')).toContainText('cad occurs at shift 4.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=boyermoore&seed=7');
  const set = practiceSet(7, 5, ['boyermoore']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Boyer–Moore shifts');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
