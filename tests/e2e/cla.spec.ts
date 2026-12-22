import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The carry-lookahead lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('carry-lookahead lab: P and G, each carry and its source, groups, timing, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('carry-lookahead');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 531');
  await page.getByTestId('lab-carry-lookahead').click();
  await expect(page).toHaveURL(/\/lab\/cla$/);

  await expect(page.getByTestId('cla-answer')).toHaveText('1011 + 0110 = 1 0001 (11 + 6 = 17). Carry-out ready after 8Δ by ripple carry, 3Δ with full lookahead.');
  await expect(page.getByTestId('cla-formula')).toHaveText('C1 = G0 + P0·C0');
  await expect(page.getByTestId('lab-note')).toHaveText('C1 = 0. No bit below generates a carry that reaches here: every term is 0.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('cla-numbers')).toHaveText('C2 = 1 + 0·0 + 0·1·0 = 1');
  await expect(page.getByTestId('lab-note')).toHaveText('C2 = 1. Bit 1 generates it: A1 = B1 = 1, so G1 = 1.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('cla-formula')).toHaveText('C4 = G3 + P3·G2 + P3·P2·G1 + P3·P2·P1·G0 + P3·P2·P1·P0·C0');
  await expect(page.getByTestId('lab-note')).toHaveText('C4 (carry-out) = 1. Bit 1 generates it (G1 = 1) and bits 2 and 3 propagate it (all P = 1).');
  await expect(page.getByTestId('cla-group-0')).toHaveText('Bits 0–3: P* = P3·P2·P1·P0 = 0; G* = 1 (the group makes a carry by itself).');
  await expect(page.getByTestId('cla-time-ripple')).toHaveText('Ripple-carry: carry-out after 8Δ, every sum bit after 7Δ.');
  await expect(page.getByTestId('cla-time-full')).toHaveText('Full lookahead (one level): carry-out after 3Δ, every sum bit after 4Δ.');
  await expect(page.getByTestId('cla-time-block')).toHaveCount(0);
  await expect(page.getByTestId('cla-table')).toBeVisible();
  await both(page, '/lab/cla 4-bit', findings);

  await page.getByTestId('cla-example-1').click();
  await expect(page.getByTestId('cla-answer')).toHaveText('1111 + 0000 + 1 = 1 0000 (15 + 0 + 1 = 16). Carry-out ready after 8Δ by ripple carry, 3Δ with full lookahead.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('C4 (carry-out) = 1. The carry-in C0 = 1 travels all the way: bits 0 to 3 propagate it (all P = 1).');
  await expect(page.getByTestId('cla-group-0')).toHaveText('Bits 0–3: P* = P3·P2·P1·P0 = 1; G* = 0 (the group only passes a carry along).');

  await page.getByTestId('cla-example-2').click();
  await expect(page.getByTestId('cla-answer')).toHaveText('1001 1101 + 0110 0111 = 1 0000 0100 (157 + 103 = 260). Carry-out ready after 16Δ by ripple carry, 3Δ with full lookahead, 5Δ with 4-bit blocks.');
  await expect(page.getByTestId('cla-time-block')).toHaveText('4-bit lookahead blocks, rippling: carry-out after 5Δ, every sum bit after 6Δ.');
  await expect(page.getByTestId('cla-group-1')).toHaveText('Bits 4–7: P* = P7·P6·P5·P4 = 1; G* = 0 (the group only passes a carry along).');
  await both(page, '/lab/cla 8-bit', findings);

  await page.getByTestId('cla-example-3').click();
  await expect(page.getByTestId('cla-answer')).toHaveText('1111 1111 1111 1111 + 0000 0000 0000 0001 = 1 0000 0000 0000 0000 (65535 + 1 = 65536). Carry-out ready after 32Δ by ripple carry, 3Δ with full lookahead, 9Δ with 4-bit blocks.');
  await expect(page.getByTestId('cla-time-ripple')).toHaveText('Ripple-carry: carry-out after 32Δ, every sum bit after 31Δ.');
  await expect(page.getByTestId('cla-time-block')).toHaveText('4-bit lookahead blocks, rippling: carry-out after 9Δ, every sum bit after 10Δ.');
  await both(page, '/lab/cla 16-bit', findings);

  // Mistakes keep the last answer; a carry-in and a shorter B are accepted.
  await page.getByTestId('cla-a').fill('1021');
  await expect(page.getByTestId('cla-error')).toHaveText('"1021" is not a binary number: A may contain only 0s and 1s. Showing the last answer that worked.');
  await expect(page.getByTestId('cla-answer')).toContainText('(65535 + 1 = 65536)');
  await page.getByTestId('cla-a').fill('1'.repeat(17));
  await expect(page.getByTestId('cla-error')).toContainText('A has 17 bits; this lab adds up to 16 bits.');
  await page.getByTestId('cla-a').fill('1011');
  await page.getByTestId('cla-b').fill('');
  await expect(page.getByTestId('cla-error')).toContainText('Type B in binary, such as 1011.');
  await page.getByTestId('cla-b').fill('11');
  await page.getByTestId('cla-cin-1').click();
  await expect(page.getByTestId('cla-error')).toHaveCount(0);
  await expect(page.getByTestId('cla-answer')).toHaveText('1011 + 0011 + 1 = 0 1111 (11 + 3 + 1 = 15). Carry-out ready after 8Δ by ripple carry, 3Δ with full lookahead.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cla&seed=7');
  const set = practiceSet(7, 5, ['cla']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Carry-lookahead adder');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
