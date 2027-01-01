import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The parity lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Parity lab: parity bit, XOR tree, checker, detected and missed errors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('parity checker');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 824');
  await page.getByTestId('lab-parity').click();
  await expect(page).toHaveURL(/\/lab\/parity$/);

  await expect(page.getByTestId('par-answer')).toHaveText('The data 1011001 has 4 ones, so the even parity bit is 0 and the word sent is 10110010. The word received, 10110010, is the same and the checker gives E = 0: no error is flagged.');
  await expect(page.getByTestId('par-step-0')).toHaveText('Data 1011001 has 4 ones, so 1 ⊕ 0 ⊕ 1 ⊕ 1 ⊕ 0 ⊕ 0 ⊕ 1 = 0');
  await expect(page.getByTestId('par-step-1')).toHaveText('Even parity: P = the XOR of the data = 0');
  await expect(page.getByTestId('par-step-2')).toHaveText('Word sent = data then P = 10110010, with 4 ones (an even number)');
  await expect(page.getByTestId('par-step-3')).toHaveText('Generator: 6 two-input XOR gates; checker: 7 XOR gates');
  await expect(page.getByTestId('par-step-4')).toHaveText('Word received = 10110010, the same as the word sent');
  await expect(page.getByTestId('par-step-5')).toHaveText('Checker: 4 ones in the received word, an even number, so E = 0');
  await expect(page.getByTestId('par-table')).not.toContainText('flipped');
  await both(page, '/lab/parity no error', findings);

  await page.getByTestId('par-example-1').click();
  await expect(page.getByTestId('par-answer')).toHaveText('The data 1011001 has 4 ones, so the even parity bit is 0 and the word sent is 10110010. The word received, 10100010, differs in 1 bit; it has 3 ones and the checker gives E = 1: the error is detected.');
  await expect(page.getByTestId('par-step-4')).toHaveText('Word received = 10100010, changed at bit 4 (1 bit flipped)');
  await expect(page.getByTestId('par-step-5')).toHaveText('Checker: 3 ones in the received word, an odd number, so E = 1');
  await expect(page.getByTestId('par-table')).toContainText('flipped');
  await both(page, '/lab/parity one flip', findings);

  await page.getByTestId('par-example-2').click();
  await expect(page.getByTestId('par-answer')).toHaveText('The data 1011001 has 4 ones, so the even parity bit is 0 and the word sent is 10110010. The word received, 10100011, differs in 2 bits; it has 4 ones and the checker gives E = 0: the error is missed.');

  await page.getByTestId('par-example-3').click();
  await expect(page.getByTestId('par-answer')).toHaveText('The data 1100 has 2 ones, so the odd parity bit is 1 and the word sent is 11001. The word received, 11001, is the same and the checker gives E = 0: no error is flagged.');
  await expect(page.getByTestId('par-step-1')).toHaveText('Odd parity: P = NOT 0 = 1');
  await expect(page.getByTestId('par-step-3')).toHaveText('Generator: 3 two-input XOR gates and an inverter; checker: 4 XOR gates and an inverter');
  await both(page, '/lab/parity odd', findings);

  // Switching the kind by hand changes the bit.
  await page.getByTestId('par-kind-even').click();
  await expect(page.getByTestId('par-answer')).toContainText('so the even parity bit is 0 and the word sent is 11000.');

  // Mistakes keep the last answer.
  await page.getByTestId('par-example-0').click();
  await page.getByTestId('par-data').fill('10120');
  await expect(page.getByTestId('par-error')).toHaveText('Type the data bits using only 0 and 1, such as 1011001. Showing the last answer that worked.');
  await expect(page.getByTestId('par-answer')).toContainText('The data 1011001 has 4 ones');
  await page.getByTestId('par-data').fill('1011001');
  await expect(page.getByTestId('par-error')).toHaveCount(0);
  await page.getByTestId('par-received').fill('1011');
  await expect(page.getByTestId('par-error')).toHaveText('The received word must have 8 bits (the 7 data bits and then the parity bit); you typed 4. Showing the last answer that worked.');
  await expect(page.getByTestId('par-answer')).toContainText('no error is flagged');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=parity&seed=7');
  const set = practiceSet(7, 5, ['parity']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Parity generator and checker');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
