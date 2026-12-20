import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The bitmap index lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Bitmap index lab: value bitmaps, AND/OR/NOT steps, size, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bitmap');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 430');
  await page.getByTestId('lab-bitmap').click();
  await expect(page).toHaveURL(/\/lab\/bitmapidx$/);

  await expect(page.getByTestId('bmi-answer')).toHaveText('The query branch = CSE AND year = 2 matches 2 of 8 rows (rows 3 and 6). Its result bitmap is 00100100.');
  await expect(page.getByTestId('bmi-index-0-0')).toHaveText('CSE: 10100101');
  await expect(page.getByTestId('bmi-index-1-2')).toHaveText('3: 00010001');
  await expect(page.getByTestId('bmi-step-2')).toHaveText('branch = CSE AND year = 2: 10100101 AND 01100100 = 00100100, bit by bit: 2 rows.');
  await expect(page.getByTestId('bmi-size')).toHaveText('Both indexes take 8 × (3 + 3) = 48 bits; lists of 32-bit row ids would take 2 × 8 × 32 = 512 bits.');
  await both(page, '/lab/bitmapidx AND', findings);

  await page.getByTestId('bmi-example-3').click();
  await expect(page.getByTestId('bmi-answer')).toHaveText('The query status = paid AND (mode = UPI OR mode = card) matches 6 of 12 rows (rows 1, 3, 6, 8, 11 and 12). Its result bitmap is 101001010011.');
  await expect(page.getByTestId('bmi-step-3')).toHaveText('mode = UPI OR mode = card: 101010010101 OR 010001100010 = 111011110111, bit by bit: 10 rows.');
  await both(page, '/lab/bitmapidx orders', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('bmi-q').fill('status = paid AND (mode = UPI');
  await expect(page.getByTestId('bmi-error')).toHaveText('A bracket is not closed. Write terms like status = paid joined by AND, OR, NOT and brackets. Showing the last answer that worked.');
  await expect(page.getByTestId('bmi-answer')).toContainText('101001010011');
  await page.getByTestId('bmi-q').fill('NOT status = paid');
  await expect(page.getByTestId('bmi-error')).toHaveCount(0);
  await expect(page.getByTestId('bmi-answer')).toHaveText('The query NOT status = paid matches 4 of 12 rows (rows 2, 5, 7 and 10). Its result bitmap is 010010100100.');
  await page.getByTestId('bmi-b').fill('mode: UPI card');
  await expect(page.getByTestId('bmi-error')).toHaveText('The two columns need the same number of rows (12 and 2). Showing the last answer that worked.');
  await expect(page.getByTestId('bmi-answer')).toContainText('010010100100');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bitmapidx&seed=7');
  const set = practiceSet(7, 5, ['bitmapidx']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bitmap index');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
