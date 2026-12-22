import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The cyclic codes lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Cyclic codes lab: systematic encoding, syndrome decoding, two errors, d_min 2 and 4, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('syndrome cyclic');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 528');
  await page.getByTestId('lab-cyclic').click();
  await expect(page).toHaveURL(/\/lab\/cycliccode$/);

  await expect(page.getByTestId('cc-answer')).toHaveText('(7, 4) cyclic code with g(x) = x³ + x + 1. Systematic codeword: message 1001 followed by parity 110, the remainder of x³·m(x) ÷ g(x), giving 1001110. d_min = 3, so it detects 2 and corrects 1 bit error. Sent without errors, the syndrome is 000.');
  await expect(page.getByTestId('cc-division')).toContainText('1011000');
  await expect(page.getByTestId('cc-division')).toContainText('0000110');
  await expect(page.getByTestId('cc-rotate')).toHaveText('Rotating 1001110 left by one place gives 0011101, which g(x) also divides: every cyclic shift of a codeword is a codeword. Non-systematic encoding m(x)·g(x) gives 1010011, another word of the same code.');
  await both(page, '/lab/cycliccode textbook', findings);

  await page.getByTestId('cc-example-1').click();
  await expect(page.getByTestId('cc-answer')).toContainText('Received 1011110: syndrome 110 matches a single error in bit 3 (the x⁴ term), so the decoder flips it to 1001110, message 1001.');
  await expect(page.getByTestId('cc-table')).toContainText('← this one');
  await both(page, '/lab/cycliccode corrected', findings);
  await page.getByTestId('cc-example-2').click();
  await expect(page.getByTestId('cc-answer')).toContainText('That is wrong: 2 bits were flipped, more than the 1 this code can correct.');
  await page.getByTestId('cc-example-3').click();
  await expect(page.getByTestId('cc-answer')).toContainText('d_min = 4, so it detects 3 and corrects 1 bit error.');
  await expect(page.getByTestId('cc-answer')).toContainText('so an error is detected, but no single-bit error gives this syndrome, so more than one bit is wrong; ask for the word again.');
  await page.getByTestId('cc-example-4').click();
  await expect(page.getByTestId('cc-answer')).toContainText('giving 101100111011001.');

  // A d_min = 2 code only detects.
  await page.getByTestId('cc-n').fill('6');
  await page.getByTestId('cc-g').fill('111');
  await page.getByTestId('cc-msg').fill('1011');
  await page.getByTestId('cc-recv').fill('101100');
  await expect(page.getByTestId('cc-answer')).toContainText('with d_min = 2 the code cannot correct any error');
  await expect(page.getByTestId('cc-syndrome')).toContainText('Some single-bit errors share a syndrome');

  // Mistakes keep the last answer.
  await page.getByTestId('cc-n').fill('7');
  await expect(page.getByTestId('cc-error')).toHaveText('g(x) = x² + x + 1 does not divide x⁷ + 1, so it does not generate a cyclic code of length 7. For n = 7 try 1011 or 1101. Showing the last answer that worked.');
  await expect(page.getByTestId('cc-answer')).toContainText('(6, 4) cyclic code');
  await page.getByTestId('cc-example-0').click();
  await page.getByTestId('cc-msg').fill('1010');
  await expect(page.getByTestId('cc-error')).toHaveCount(0);
  await expect(page.getByTestId('cc-answer')).toContainText('message 1010 followed by parity 011');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cyclic&seed=7');
  const set = practiceSet(7, 5, ['cyclic']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Cyclic codes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
