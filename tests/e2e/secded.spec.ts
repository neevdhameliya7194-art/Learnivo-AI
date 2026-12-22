import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The SEC-DED lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('SEC-DED lab: check bits, syndrome, single correction, double detection, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sec-ded');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 545');
  await page.getByTestId('lab-sec-ded').click();
  await expect(page).toHaveURL(/\/lab\/secded$/);

  await expect(page.getByTestId('sd-answer')).toHaveText('8 data bits need 4 check bits and 1 overall parity bit: a 13-bit word. Syndrome 5 and overall parity fails: single error at bit 5, corrected.');
  await expect(page.getByTestId('sd-syndrome')).toHaveText('Syndrome C8 C4 C2 C1 = 0101 = 5; overall check P = 1.');
  await expect(page.getByTestId('sd-data-out')).toHaveText('Data read out: 11000100');
  await expect(page.getByTestId('sd-line-2')).toHaveText('C1 covers 1, 3, 5, 7, 9, 11: written 0, recomputed on reading 1.');
  await expect(page.getByTestId('sd-line-7')).toHaveText('Written  0011100101001');
  await expect(page.getByTestId('sd-line-8')).toHaveText('Received 0011000101001 (flipped 5)');
  await expect(page.getByTestId('sd-table')).toContainText('8 9 10 11 12');
  await both(page, '/lab/secded single error', findings);

  await page.getByTestId('sd-example-1').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('8 data bits need 4 check bits and 1 overall parity bit: a 13-bit word. Syndrome 10 but overall parity passes: a double error, detected but not correctable.');
  await expect(page.getByTestId('sd-data-out')).toHaveText('Data read out: none (uncorrectable error reported).');
  await both(page, '/lab/secded double error', findings);

  await page.getByTestId('sd-example-2').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('4 data bits need 3 check bits and 1 overall parity bit: an 8-bit word. Syndrome 0 but overall parity fails: the error is in P itself (bit 8), corrected.');
  await expect(page.getByTestId('sd-syndrome')).toHaveText('Syndrome C4 C2 C1 = 000 = 0; overall check P = 1.');

  await page.getByTestId('sd-example-3').click();
  await expect(page.getByTestId('sd-answer')).toHaveText('16 data bits need 5 check bits and 1 overall parity bit: a 22-bit word. Syndrome 0 and overall parity passes: no error.');
  await expect(page.getByTestId('sd-line-1')).toHaveText('Hamming word 21 bits, plus the overall parity bit P at position 22: 22 bits stored, 37.5% extra.');

  // Mistakes keep the last answer.
  await page.getByTestId('sd-flips').fill('30');
  await expect(page.getByTestId('sd-error')).toContainText('"30" is not a bit position. With 16 data bits the word has positions 1 to 22.');
  await expect(page.getByTestId('sd-answer')).toContainText('a 22-bit word. Syndrome 0 and overall parity passes');
  await page.getByTestId('sd-data').fill('10a1');
  await expect(page.getByTestId('sd-error')).toContainText('Data may only use the bits 0 and 1.');
  await page.getByTestId('sd-data').fill('1011');
  await page.getByTestId('sd-flips').fill('1 2 4');
  await expect(page.getByTestId('sd-error')).toHaveCount(0);
  await expect(page.getByTestId('sd-answer')).toHaveText('4 data bits need 3 check bits and 1 overall parity bit: an 8-bit word. Syndrome 7 and overall parity fails: single error at bit 7, corrected.');
  await expect(page.getByTestId('sd-data-out')).toHaveText('Data read out: 1010');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=secded&seed=7');
  const set = practiceSet(7, 5, ['secded']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('SEC-DED memory error correction');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
