import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The page-table levels lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Page-table levels lab: bit split, address walk, EAT, x86-64, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('multilevel paging');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 585');
  await page.getByTestId('lab-page-table').click();
  await expect(page).toHaveURL(/\/lab\/ptlevels$/);

  const FIRST = '2 levels: 10 + 10 + 12 bits. A TLB miss costs 3 memory accesses, so EAT = 130 ns.';
  await expect(page.getByTestId('pt-answer')).toHaveText(FIRST);
  await expect(page.getByTestId('pt-line').nth(4)).toHaveText('A single-level table would need 2^20 entries × 4 B = 4 MB');
  await expect(page.getByTestId('pt-line').nth(6)).toHaveText('0x12345678 → level 1 index 72 (0x48), level 2 index 837 (0x345), offset 1656 (0x678)');
  await expect(page.getByTestId('pt-step')).toHaveText('Level 1: 10 bits = 72');
  await expect(page.getByTestId('lab-note')).toHaveText('Level 1: bits 31 to 22 = 72 (0x48), so entry 72 of the level 1 table is read; it points to a level 2 table.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Level 2: bits 21 to 12 = 837 (0x345), so entry 837 of the level 2 table is read; it holds the frame number.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('pt-step')).toHaveText('Offset: 12 bits = 1656');
  await both(page, '/lab/ptlevels 32-bit', findings);

  await page.getByTestId('pt-example-1').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('3 levels: 11 + 11 + 11 + 13 bits. A TLB miss costs 4 memory accesses, so EAT = 135 ns.');
  await expect(page.getByTestId('pt-line').nth(5)).toHaveText('Least table memory (one page in use): outer 8 KB + 2 × 8 KB = 24 KB');
  await page.getByTestId('pt-example-2').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('4 levels: 9 + 9 + 9 + 9 + 12 bits. A TLB miss costs 5 memory accesses, so EAT = 84.2 ns.');
  await expect(page.getByTestId('pt-line').nth(6)).toHaveText('0x7FFDE3A41B28 → level 1 index 255 (0xFF), level 2 index 503 (0x1F7), level 3 index 285 (0x11D), level 4 index 65 (0x41), offset 2856 (0xB28)');
  await both(page, '/lab/ptlevels x86-64', findings);
  await page.getByTestId('pt-example-3').click();
  await expect(page.getByTestId('pt-answer')).toHaveText('1 level: 6 + 10 bits. A TLB miss costs 2 memory accesses, so EAT = 120 ns.');

  // Mistakes keep the last answer.
  await page.getByTestId('pt-example-0').click();
  await page.getByTestId('pt-addr').fill('0xZZ');
  await expect(page.getByTestId('pt-error')).toContainText('Enter the virtual address in hex, such as 0x12345678. Showing the last answer that worked.');
  await expect(page.getByTestId('pt-answer')).toHaveText(FIRST);
  await page.getByTestId('pt-page').fill('3000');
  await expect(page.getByTestId('pt-error')).toContainText('Page size must be a power of two number of bytes, such as 4 KB.');
  await page.getByTestId('pt-page').fill('4 KB');
  await page.getByTestId('pt-addr').fill('0x12345678');
  await expect(page.getByTestId('pt-error')).toHaveCount(0);
  await page.getByTestId('pt-pte').fill('8');
  await expect(page.getByTestId('pt-answer')).toHaveText('3 levels: 2 + 9 + 9 + 12 bits. A TLB miss costs 4 memory accesses, so EAT = 140 ns.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ptlevels&seed=7');
  const set = practiceSet(7, 5, ['ptlevels']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Multilevel page tables');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
