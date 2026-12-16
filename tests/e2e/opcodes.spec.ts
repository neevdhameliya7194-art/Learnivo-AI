import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The expanding opcodes lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('expanding opcodes lab: the most instructions, exact fits, overflow, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('expanding');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 325');
  await page.getByTestId('lab-expanding').click();
  await expect(page).toHaveURL(/\/lab\/opcodes$/);

  const lines = page.getByTestId('op-line');
  await expect(page.getByTestId('op-answer')).toHaveText('At most 128 1-address instructions.');
  await expect(lines.nth(1)).toHaveText('2-address: opcode 16 − 2 × 6 = 4 bits, 2^4 = 16 codes; 14 used, codes 0000 to 1101.');
  await expect(lines.nth(2)).toHaveText('1-address: opcode 16 − 1 × 6 = 10 bits, the unused codes × 2^6 = 128 codes; all 128 can be used, codes 1110000000 to 1111111111.');
  await expect(lines).toHaveCount(3);
  await both(page, '/lab/opcodes 16-bit', findings);

  await page.getByTestId('op-example-1').click();
  await expect(page.getByTestId('op-answer')).toHaveText('At most 32 0-address instructions.');
  await expect(lines.nth(3)).toHaveText('0-address: opcode 12 − 0 × 4 = 12 bits, the unused codes × 2^4 = 32 codes; all 32 can be used, codes 111111100000 to 111111111111.');
  await page.getByTestId('op-example-2').click();
  await expect(page.getByTestId('op-answer')).toHaveText('The instructions fit, with 3 0-address codes left over.');
  await expect(lines.nth(4)).toHaveText('0-address: opcode 8 − 0 × 2 = 8 bits, the unused codes × 2^2 = 4 codes; 1 used, code 11111100.');
  await expect(page.getByTestId('op-table')).toContainText('111100');
  await both(page, '/lab/opcodes four types', findings);
  await page.getByTestId('op-example-3').click();
  await expect(page.getByTestId('op-answer')).toHaveText('Does not fit: 200 1-address instructions are asked for, but only 128 codes are left.');

  // Mistakes keep the last answer.
  await page.getByTestId('op-n1').fill('');
  await page.getByTestId('op-n2').fill('');
  await page.getByTestId('op-n0').fill('5');
  await expect(page.getByTestId('op-error')).toContainText('Only the last count can be left empty: fill in the 2-address count, or leave the 0-address one empty too.');
  await expect(page.getByTestId('op-answer')).toHaveText('Does not fit: 200 1-address instructions are asked for, but only 128 codes are left.');
  await page.getByTestId('op-n0').fill('');
  await page.getByTestId('op-n3').fill('1');
  await expect(page.getByTestId('op-error')).toContainText('A 3-address instruction needs 3 × 6 = 18 address bits, leaving no bits for the opcode in a 16-bit instruction.');
  await page.getByTestId('op-n3').fill('0');
  await page.getByTestId('op-n2').fill('10');
  await expect(page.getByTestId('op-error')).toHaveCount(0);
  await expect(page.getByTestId('op-answer')).toHaveText('At most 384 1-address instructions.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=opcodes&seed=7');
  const set = practiceSet(7, 5, ['opcodes']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Expanding opcodes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
