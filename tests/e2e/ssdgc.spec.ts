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

test('SSD lab: writes, garbage collection, write amplification, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('ssd stale');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 559');
  await page.getByTestId('lab-ssd').click();
  await expect(page).toHaveURL(/\/lab\/ssdgc$/);

  await expect(page.getByTestId('sg-answer')).toHaveText('The computer writes 20 pages; the SSD copies 3 more and erases 3 blocks. Write amplification is 1.15.');
  await expect(page.getByTestId('lab-note')).toHaveText('Write 1: A goes to block 1, page 1.');
  for (let i = 0; i < 12; i++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('No free page is left to write A, so collect. Block 3 has the most stale pages, 3. Copy its live page B to block 4, then erase block 3. Block 3 is the new spare.');
  await both(page, '/lab/ssdgc collecting', findings);

  await page.getByTestId('sg-example-1').click();
  await expect(page.getByTestId('sg-answer')).toContainText('the SSD copies 0 more and erases 3 blocks. Write amplification is 1.');
  await page.getByTestId('sg-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('sg-line').first()).toHaveText('Write amplification = (host writes + copies) / host writes = (25 + 39)/25 = 2.56.');
  await both(page, '/lab/ssdgc almost full', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sg-blocks').fill('3');
  await expect(page.getByTestId('sg-error')).toHaveText('You write 11 different pages, but this SSD can hold 7: one block stays spare, and one more page must be free so that collecting always gains room. Showing the last answer that worked.');
  await expect(page.getByTestId('sg-answer')).toContainText('2.56');
  await page.getByTestId('sg-pages').fill('6');
  await expect(page.getByTestId('sg-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ssdgc&seed=7');
  const set = practiceSet(7, 5, ['ssdgc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('SSD write amplification');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
