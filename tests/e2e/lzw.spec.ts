import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The LZW lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('LZW lab: phrases, codes, the decoder special case, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('lzw');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 512');
  await page.getByTestId('lab-lzw').click();
  await expect(page).toHaveURL(/\/lab\/lzw$/);

  await expect(page.getByTestId('lz-answer')).toHaveText('Codes 1 2 3 5: 4 codes for 7 symbols, dictionary of 5. At 3 bits a code that is 12 bits against 7 for the plain symbols.');
  await expect(page.getByTestId('lz-start')).toHaveText('Starting dictionary: A = 1, B = 2.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Longest known phrase at position 1 is "A": output 1, then add "AB" as code 3.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('4. Longest known phrase at position 5 is "ABA" and the text ends: output 5.');
  await expect(page.getByTestId('lz-decode')).toContainText('not known yet: previous + its first symbol');
  await both(page, '/lab/lzw special case', findings);

  await page.getByTestId('lz-example-1').click();
  await expect(page.getByTestId('lz-answer')).toHaveText('Codes 6 4 1 2 4 5 3 4 6 7 9 11 16 10 12 14: 16 codes for 24 symbols, dictionary of 21. At 5 bits a code that is 80 bits against 72 for the plain symbols.');
  await expect(page.getByTestId('lz-start')).toHaveText('Starting dictionary: B = 1, E = 2, N = 3, O = 4, R = 5, T = 6.');
  await expect(page.getByTestId('lz-encode')).toContainText('TOBE = 19');
  await both(page, '/lab/lzw tobeornot', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('lz-alphabet').fill('BENORX');
  await expect(page.getByTestId('lz-error')).toContainText('"T" is in the text but not in the starting dictionary.');
  await expect(page.getByTestId('lz-answer')).toContainText('16 codes for 24 symbols');
  await page.getByTestId('lz-alphabet').fill('');
  await page.getByTestId('lz-text').fill('ABRACADABRA');
  await expect(page.getByTestId('lz-error')).toHaveCount(0);
  await expect(page.getByTestId('lz-answer')).toHaveText('Codes 1 2 5 1 3 1 4 6 8: 9 codes for 11 symbols, dictionary of 13. At 4 bits a code that is 36 bits against 33 for the plain symbols.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=lzw&seed=7');
  const set = practiceSet(7, 5, ['lzw']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('LZW compression');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
