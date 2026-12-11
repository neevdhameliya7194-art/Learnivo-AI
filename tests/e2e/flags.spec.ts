import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The adder flags lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}
test('adder flags lab: signed overflow, unsigned carry, subtraction, widths, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('overflow flag');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 146');
  await page.getByTestId('lab-adder').click();
  await expect(page).toHaveURL(/\/lab\/flags$/);

  await expect(page.getByTestId('flags-answer')).toHaveText('Result 1000 0000: C = 0, V = 1, Z = 0, N = 1');
  await expect(page.getByTestId('flags-operand-0')).toHaveText('A = 0111 1111 (unsigned 127, signed +127)');
  await expect(page.getByTestId('flags-operand-3')).toHaveText('Result = 1000 0000 (unsigned 128, signed −128)');
  await expect(page.getByTestId('flags-flag-v')).toHaveText('V = 1: the carry into the top bit is 1 and the carry out of it is 0; they differ, so the signed result has overflowed.');
  await expect(page.getByTestId('flags-unsigned')).toHaveText('Unsigned: 127 + 1 = 128, and the result reads 128. Correct.');
  await expect(page.getByTestId('flags-signed')).toHaveText('Signed: (+127) + (+1) = +128, which is outside −128 to +127, so the result reads −128. Wrong: V = 1 reports it.');
  await expect(page.getByTestId('flags-table')).toContainText('011111110');
  await both(page, '/lab/flags signed overflow', findings);

  await page.getByTestId('flags-example-1').click();
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 0000 0000: C = 1, V = 0, Z = 1, N = 0');
  await expect(page.getByTestId('flags-unsigned')).toHaveText('Unsigned: 255 + 1 = 256, which is outside 0 to 255, so the result reads 0. Wrong: C = 1 reports it.');
  await expect(page.getByTestId('flags-signed')).toHaveText('Signed: (−1) + (+1) = 0, and the result reads 0. Correct.');

  await page.getByTestId('flags-example-2').click();
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 1111 1110: C = 0, V = 0, Z = 0, N = 1');
  await expect(page.getByTestId('flags-operand-2')).toHaveText("Subtraction is done by adding the two's complement of B: A + NOT B + 1, with NOT B = 1111 1000 and a carry-in of 1.");
  await expect(page.getByTestId('flags-flag-c')).toHaveText('C = 0: no carry out during subtraction means a borrow was needed (A < B as unsigned numbers).');
  await expect(page.getByTestId('flags-table')).toContainText('NOT B');
  await both(page, '/lab/flags subtraction', findings);

  await page.getByTestId('flags-example-3').click();
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 0111 1111: C = 1, V = 1, Z = 0, N = 0');
  await expect(page.getByTestId('flags-signed')).toHaveText('Signed: (−128) − (+1) = −129, which is outside −128 to +127, so the result reads +127. Wrong: V = 1 reports it.');

  await page.getByTestId('flags-example-4').click();
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 1011: C = 0, V = 1, Z = 0, N = 1');
  await expect(page.getByTestId('flags-table')).toContainText('01000');

  // Mistakes keep the last answer; widening the adder removes the overflow.
  await page.getByTestId('flags-a').fill('0b10110');
  await expect(page.getByTestId('flags-error')).toContainText('A has 5 bits, but the adder is 4 bits wide.');
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 1011: C = 0, V = 1, Z = 0, N = 1');
  await page.getByTestId('flags-bits-8').click();
  await expect(page.getByTestId('flags-error')).toHaveCount(0);
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 0001 1011: C = 0, V = 0, Z = 0, N = 0');
  await page.getByTestId('flags-b').fill('300');
  await expect(page.getByTestId('flags-error')).toContainText('B does not fit in 8 bits: use −128 to 255.');
  await page.getByTestId('flags-bits-16').click();
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 0000 0001 0100 0010: C = 0, V = 0, Z = 0, N = 0');
  await page.getByTestId('flags-b').fill('twelve');
  await expect(page.getByTestId('flags-error')).toContainText('"twelve" is not a number.');
  await page.getByTestId('flags-b').fill('0x7FFF');
  await page.getByTestId('flags-a').fill('0x7FFF');
  await expect(page.getByTestId('flags-answer')).toHaveText('Result 1111 1111 1111 1110: C = 0, V = 1, Z = 0, N = 1');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=flags&seed=7');
  const set = practiceSet(7, 5, ['flags']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Carry and overflow flags');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
