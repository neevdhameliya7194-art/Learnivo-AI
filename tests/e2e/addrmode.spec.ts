import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The addressing modes lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Addressing modes lab: effective address and operand in nine modes, invalid addresses, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('addressing');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 148');
  await page.getByTestId('lab-addressing').click();
  await expect(page).toHaveURL(/\/lab\/addrmode$/);

  await expect(page.getByTestId('am-answer')).toHaveText('Indirect: effective address 420, operand 905.');
  await expect(page.getByTestId('am-working')).toHaveText('EA = M[300] = 420; operand = M[420] = 905');
  await expect(page.getByTestId('am-table')).toContainText('Autodecrement');
  await both(page, '/lab/addrmode indirect', findings);

  await page.getByTestId('am-mode-autodec').click();
  await expect(page.getByTestId('am-answer')).toHaveText('Autodecrement: effective address 249, operand 17, and R1 becomes 249.');
  await page.getByTestId('am-mode-relative').click();
  await expect(page.getByTestId('am-answer')).toHaveText('Relative: effective address 402, operand 11.');
  await page.getByTestId('am-mode-immediate').click();
  await expect(page.getByTestId('am-answer')).toHaveText('Immediate: no memory access, operand 300.');

  await page.getByTestId('am-example-1').click();
  await expect(page.getByTestId('am-answer')).toHaveText('Indexed: effective address 1003, operand 21.');
  await page.getByTestId('am-example-2').click();
  await expect(page.getByTestId('am-answer')).toHaveText('Relative: effective address 54, operand 77.');
  await page.getByTestId('am-mode-direct').click();
  await expect(page.getByTestId('am-answer')).toHaveText('Direct: the effective address would be −6, which is not a memory address.');
  await both(page, '/lab/addrmode invalid', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('am-memory').fill('54 77');
  await expect(page.getByTestId('am-error')).toContainText('"54 77" should be an address, a colon and a value, such as 500: 800.');
  await expect(page.getByTestId('am-answer')).toContainText('not a memory address');
  await page.getByTestId('am-memory').fill('54: 77');
  await expect(page.getByTestId('am-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=addrmode&seed=7');
  const set = practiceSet(7, 5, ['addrmode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Addressing modes');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
