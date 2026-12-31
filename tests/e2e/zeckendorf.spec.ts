import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Fibonacci coding lab: greedy sum, code words, decoding, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('zeckendorf');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 821');
  await page.getByTestId('lab-fibonacci').click();
  await expect(page).toHaveURL(/\/lab\/zeckendorf$/);

  await expect(page.getByTestId('zek-answer')).toHaveText('100 = 89 + 8 + 3, with code word 00101000011.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The largest Fibonacci number in 3 is 3. 3 − 3 = 0, so 100 = 89 + 8 + 3. Code word: 00101000011.');
  await auditBoth(page, '/lab/zeckendorf one number', findings);

  await page.getByTestId('zek-example-1').click();
  await expect(page.getByTestId('zek-answer')).toHaveText('5 numbers become 24 bits: 1011 001011 11 0101011 01011.');
  await expect(page.getByTestId('zek-decoded')).toHaveText('Cut after every 11: 4, 11, 1, 20, 7.');
  await page.getByTestId('zek-example-2').click();
  await expect(page.getByTestId('zek-answer')).toHaveText('With bit 6 wrong, 4, 11, 1, 20, 7 is read as 4, 2, 2, 1, 20, 7.');
  await expect(page.getByTestId('zek-received')).toHaveText('received: 101101101111010101101011');
  await auditBoth(page, '/lab/zeckendorf wrong bit', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('zek-numbers').fill('0');
  await expect(page.getByTestId('zek-error')).toHaveText('"0" is not a whole number from 1 to 99999. This code has no word for 0. Showing the last answer that worked.');
  await expect(page.getByTestId('zek-answer')).toContainText('is read as 4, 2, 2, 1, 20, 7.');
  await page.getByTestId('zek-flip').fill('0');
  await page.getByTestId('zek-numbers').fill('8');
  await expect(page.getByTestId('zek-error')).toHaveCount(0);
  await expect(page.getByTestId('zek-answer')).toHaveText('8 is itself a Fibonacci number, with code word 000011.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=zeckendorf&seed=7');
  const set = practiceSet(7, 5, ['zeckendorf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Fibonacci coding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
