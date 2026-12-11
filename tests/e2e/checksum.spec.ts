import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Internet checksum lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('Internet checksum lab: sender, receiver intact and damaged, 8-bit words, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('checksum');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 134');
  await page.getByTestId('lab-internet').click();
  await expect(page).toHaveURL(/\/lab\/checksum$/);

  await expect(page.getByTestId('sum-answer')).toHaveText("Checksum = B861");
  await expect(page.getByTestId('sum-line-total')).toHaveText("Add the 10 words as ordinary numbers: 4500 + 0073 + 0000 + 4000 + 4011 + 0000 + C0A8 + 0001 + C0A8 + 00C7 = 2479C");
  await expect(page.getByTestId('sum-line-fold')).toHaveText("Wrap the carry round (add what overflowed past 16 bits back in at the bottom): 479C + 2 = 479E. Sum = 479E");
  await expect(page.getByTestId('sum-line-not')).toHaveText("Checksum = complement of the sum (every bit flipped) = NOT 479E = B861");
  await expect(page.getByTestId('sum-table')).toContainText("carry wrapped");
  await expect(page.getByTestId('sum-table')).toContainText("479E");
  await both(page, '/lab/checksum sender', findings);

  await page.getByTestId('sum-example-1').click();
  await expect(page.getByTestId('sum-answer')).toHaveText("Result 0000: no error detected");
  await expect(page.getByTestId('sum-line-verdict')).toHaveText("The result is 0000, so no error is detected and the message is accepted.");
  await page.getByTestId('sum-example-2').click();
  await expect(page.getByTestId('sum-answer')).toHaveText("Result 0001: error detected");
  await expect(page.getByTestId('sum-line-verdict')).toHaveText("The result is not 0000, so the message was damaged on the way and is discarded.");
  await both(page, '/lab/checksum receiver', findings);

  await page.getByTestId('sum-example-3').click();
  await expect(page.getByTestId('sum-answer')).toHaveText("Checksum = 88");
  await expect(page.getByTestId('sum-line-fold')).toHaveText("Wrap the carry round (add what overflowed past 8 bits back in at the bottom): 76 + 1 = 77. Sum = 77");

  // Mistakes keep the last answer.
  await page.getByTestId('sum-words').fill("4A 6G");
  await expect(page.getByTestId('sum-error')).toContainText("\"6G\" is not a hexadecimal number.");
  await expect(page.getByTestId('sum-answer')).toHaveText("Checksum = 88");
  await page.getByTestId('sum-words').fill("4A6F 219C");
  await expect(page.getByTestId('sum-error')).toContainText("\"4A6F\" does not fit in 8 bits (2 hexadecimal digits).");
  await page.getByTestId('sum-bits-16').click();
  await expect(page.getByTestId('sum-error')).toHaveCount(0);
  await expect(page.getByTestId('sum-answer')).toHaveText("Checksum = 93F4");

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=checksum&seed=7');
  const set = practiceSet(7, 5, ['checksum']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Internet checksum');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
