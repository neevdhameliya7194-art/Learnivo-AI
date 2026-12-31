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

test('Slab allocator lab: slots, freeing, reaping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('equal slots');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 780');
  await page.getByTestId('lab-slab').click();
  await expect(page).toHaveURL(/\/lab\/slaballoc$/);

  await expect(page.getByTestId('sl-answer')).toHaveText('5 objects fit in a slab; 512 bytes of it are left over. At the end 4 objects use 1 slab.');
  await expect(page.getByTestId('lab-note')).toHaveText('Allocate 7 objects: 1 to 5 in slab 1; 6 and 7 in slab 2. No free slot was left, so slabs 1 and 2 are new.');
  await expect(page.getByTestId('sl-table')).toContainText('8192');
  await both(page, '/lab/slaballoc fill', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Reap: the empty slab 2 goes back to the page allocator.');

  await page.getByTestId('sl-example-1').click();
  await expect(page.getByTestId('sl-answer')).toHaveText('4 objects fit in a slab; 32 bytes of it are left over. At the end 13 objects use 4 slabs.');
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Allocate 3 objects: 17 and 18 in slab 3; 19 in slab 4. No free slot was left, so slab 4 is new.');
  await both(page, '/lab/slaballoc holes', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sl-ops').fill('a2 f1 f1');
  await expect(page.getByTestId('sl-error')).toHaveText('Object 1 is freed twice. Showing the last answer that worked.');
  await expect(page.getByTestId('sl-answer')).toContainText('13 objects use 4 slabs');
  await page.getByTestId('sl-ops').fill('a2 f1');
  await expect(page.getByTestId('sl-error')).toHaveCount(0);
  await expect(page.getByTestId('sl-answer')).toContainText('At the end 1 object uses 1 slab.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=slaballoc&seed=7');
  const set = practiceSet(7, 5, ['slaballoc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Slab allocator');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
