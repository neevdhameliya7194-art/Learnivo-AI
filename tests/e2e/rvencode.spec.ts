import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('RISC-V encoding lab: fields, immediates, decoding, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rv32i');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 518');
  await page.getByTestId('lab-risc-v').click();
  await expect(page).toHaveURL(/\/lab\/rvencode$/);

  await expect(page.getByTestId('rv-answer')).toHaveText('add x9, x20, x21 is 0x015A04B3.');
  await expect(page.getByTestId('rv-does')).toHaveText('R-type. It means: rd = rs1 + rs2.');
  await expect(page.getByTestId('rv-field')).toHaveCount(6);
  await expect(page.getByTestId('rv-field').nth(1)).toHaveText('rs2, bits 24–20: 10101, x21 (s5)');
  await both(page, '/lab/rvencode add', findings);

  await page.getByTestId('rv-example-3').click();
  await expect(page.getByTestId('rv-answer')).toHaveText('bne x10, x11, −16 is 0xFEB518E3.');
  await expect(page.getByTestId('rv-imm')).toContainText('1111111110000 = −16');
  await both(page, '/lab/rvencode branch', findings);
  await page.getByTestId('rv-example-5').click();
  await expect(page.getByTestId('rv-answer')).toHaveText('0x40335293 is srai x5, x6, 3.');

  // Mistakes keep the last answer.
  await page.getByTestId('rv-text').fill('addi x1, x2, 2048');
  await expect(page.getByTestId('rv-error')).toHaveText('The number for addi must be from −2048 to 2047. Showing the last answer that worked.');
  await expect(page.getByTestId('rv-answer')).toHaveText('0x40335293 is srai x5, x6, 3.');
  await page.getByTestId('rv-text').fill('addi sp, sp, -16');
  await expect(page.getByTestId('rv-error')).toHaveCount(0);
  await expect(page.getByTestId('rv-answer')).toHaveText('addi x2, x2, −16 is 0xFF010113.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rvencode&seed=7');
  const set = practiceSet(7, 5, ['rvencode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('RISC-V encoding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
