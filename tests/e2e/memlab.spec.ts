import { expect, test, type Page } from '@playwright/test';
import { audit, onboard, type Finding } from './helpers';

// The memory management lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('memory lab: allocation, paging translation and TLB access time give the textbook answers', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('lab-memory').filter({ hasText: 'Memory management' }).click();
  await expect(page).toHaveURL(/\/lab\/memory$/);

  // Silberschatz: holes 100, 500, 200, 300, 600 and processes 212, 417, 112, 426.
  await expect(page.getByTestId('mem-fit-title')).toHaveText('First fit: P4 must wait');
  await expect(page.getByTestId('mem-placement').nth(2)).toHaveText('P3 (112): hole 2, which had 288. A hole of 176 is left.');
  await expect(page.getByTestId('mem-free')).toHaveText('Free at the end: 100, 176, 200, 300, 183 (total 959)');
  await expect(page.getByTestId('mem-summary')).toContainText('This is external fragmentation.');
  await expect(page.getByTestId('mem-compare').nth(1)).toHaveText('Best fit: all placed');
  await both(page, '/lab/memory allocation', findings);
  await page.getByTestId('mem-algo-best').click();
  await expect(page.getByTestId('mem-fit-title')).toHaveText('Best fit: all placed');
  await expect(page.getByTestId('mem-free')).toHaveText('Free at the end: 100, 83, 88, 88, 174 (total 533)');
  await page.getByTestId('mem-algo-worst').click();
  await expect(page.getByTestId('mem-placement').nth(0)).toContainText('hole 5, which had 600');
  await page.getByTestId('mem-algo-first').click();
  await page.getByTestId('mem-fixed').click();
  await expect(page.getByTestId('mem-summary').first()).toHaveText('Internal fragmentation (space wasted inside used partitions) = 559.');
  await page.getByTestId('mem-procs').fill('212 big');
  await expect(page.getByText('"big" is not a size. Use whole numbers such as 212 or 212K.')).toBeVisible();
  await expect(page.getByTestId('mem-fit-title')).toHaveText('First fit: P4 must wait');

  // Paging: 16-bit logical, 15-bit physical, 1 KB pages.
  await page.getByText('Paging', { exact: true }).click();
  await expect(page.getByTestId('mem-fields')).toHaveText('Page number 6 bits | Offset 10 bits');
  await expect(page.getByTestId('mem-counts')).toHaveText('64 pages, 32 frames, 5-bit frame numbers');
  await expect(page.getByTestId('mem-physical-address')).toHaveText('Physical address = 1476');
  await expect(page.getByTestId('mem-translate-step').nth(2)).toHaveText('3. Physical address = frame × page size + offset = 1 × 1024 + 452 = 1476.');
  await both(page, '/lab/memory paging', findings);
  await page.getByTestId('mem-address').fill('4500');
  await expect(page.getByTestId('mem-physical-address')).toHaveText('Page fault');
  await page.getByTestId('mem-address').fill('9000');
  await expect(page.getByTestId('mem-physical-address')).toHaveText('Invalid address');
  await page.getByTestId('mem-page').fill('1000');
  await expect(page.getByTestId('mem-paging-error')).toContainText('The page size must be a power of 2');
  await expect(page.getByTestId('mem-fields')).toHaveText('Page number 6 bits | Offset 10 bits');
  await page.getByTestId('mem-page').fill('4096');
  await page.getByTestId('mem-logical').fill('32');
  await page.getByTestId('mem-physical').fill('30');
  await expect(page.getByTestId('mem-counts')).toHaveText('1048576 pages, 262144 frames, 18-bit frame numbers');

  // TLB: 80% hits, 20 ns, 100 ns → 140 ns; 98% → 122 ns.
  await page.getByText('TLB time', { exact: true }).click();
  await expect(page.getByTestId('mem-eat')).toHaveText('Effective access time = 140 ns');
  await page.getByTestId('mem-hit').fill('98');
  await expect(page.getByTestId('mem-eat')).toHaveText('Effective access time = 122 ns');
  await page.getByTestId('mem-hit').fill('120');
  await expect(page.getByTestId('mem-tlb-error')).toContainText('The TLB hit ratio must be from 0 to 100%.');
  await expect(page.getByTestId('mem-eat')).toHaveText('Effective access time = 122 ns');
  await both(page, '/lab/memory tlb', findings);
  expect(findings).toEqual([]);
});
