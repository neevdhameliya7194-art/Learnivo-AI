import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The memory interleaving lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Memory interleaving lab: low and high order, waits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('interleaving');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 503');
  await page.getByTestId('lab-memory').click();
  await expect(page).toHaveURL(/\/lab\/interleave$/);

  await expect(page.getByTestId('il-answer')).toHaveText('8 accesses take 11 cycles with low-order interleaving over 4 modules, against 32 with one module: a speedup of 2.909. No request waited for a busy module.');
  await expect(page.getByTestId('il-layout')).toHaveText('Address = word in module (4 bits) | module (2 bits, the lowest). Each module holds 16 words.');
  await expect(page.getByTestId('lab-note')).toHaveText('1. Address 0: module 0 mod 4 = 0, word 0 div 4 = 0. The module is free; it starts at cycle 0 and ends at 4.');
  await expect(page.getByTestId('il-table')).toContainText('000101');
  await both(page, '/lab/interleave low-order', findings);

  await page.getByTestId('il-kind-high').click();
  await expect(page.getByTestId('il-answer')).toHaveText('8 accesses take 32 cycles with high-order interleaving over 4 modules, against 32 with one module: a speedup of 1. 7 requests waited for a busy module.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('2. Address 1: module 1 div 16 = 0, word 1 mod 16 = 1. Module 0 is busy until cycle 4, so the request waits 3 cycles; it starts at cycle 4 and ends at 8.');
  await both(page, '/lab/interleave high-order', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('il-bits').fill('2');
  await expect(page.getByTestId('il-error')).toHaveText('The address width must be a whole number of bits from 3 to 16. Showing the last answer that worked.');
  await expect(page.getByTestId('il-answer')).toContainText('8 accesses take 32 cycles');
  await page.getByTestId('il-bits').fill('6');
  await page.getByTestId('il-addr').fill('0, 16, 32, 48');
  await expect(page.getByTestId('il-error')).toHaveCount(0);
  await expect(page.getByTestId('il-answer')).toHaveText('4 accesses take 7 cycles with high-order interleaving over 4 modules, against 16 with one module: a speedup of 2.286. No request waited for a busy module.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=interleave&seed=7');
  const set = practiceSet(7, 5, ['interleave']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Memory interleaving');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
