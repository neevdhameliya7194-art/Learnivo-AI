import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The inverted page table lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Inverted page table lab: bit fields, both table sizes, 64-bit, when it is larger, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('inverted frame');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 826');
  await page.getByTestId('lab-inverted').click();
  await expect(page).toHaveURL(/\/lab\/invpt$/);

  await expect(page.getByTestId('ip-answer')).toHaveText('A page table per process takes 3 MB each, 300 MB for all 100 processes. One inverted page table takes 1 MB however many processes run: about 300 times smaller.');
  await expect(page.getByTestId('ip-step-0')).toHaveText('Offset: a 4 KB page has 2^12 bytes, so the offset takes 12 bits.');
  await expect(page.getByTestId('ip-step-3')).toHaveText('Conventional entry: frame number 18 + control 4 = 22 bits, stored in 3 bytes.');
  await expect(page.getByTestId('ip-step-4')).toHaveText('One table per process: 1048576 entries × 3 bytes = 3 MB; for 100 processes: 300 MB.');
  await expect(page.getByTestId('ip-step-5')).toHaveText('Inverted entry: process id 8 + page number 20 + control 4 = 32 bits, stored in 4 bytes.');
  await expect(page.getByTestId('ip-step-6')).toHaveText('One inverted table for everyone: 262144 entries × 4 bytes = 1 MB.');
  await expect(page.getByTestId('ip-step-7')).toHaveText('Conventional ÷ inverted = 300.');
  await both(page, '/lab/invpt 32-bit', findings);

  // A 64-bit address space: a flat table per process is out of the question.
  await page.getByTestId('ip-example-1').click();
  await expect(page.getByTestId('ip-answer')).toHaveText('A page table per process takes 8 PB each, 1.563 EB for all 200 processes. One inverted page table takes 72 MB however many processes run: about 2.386 × 10^10 times smaller.');
  await expect(page.getByTestId('ip-step-0')).toHaveText('Offset: an 8 KB page has 2^13 bytes, so the offset takes 13 bits.');
  await expect(page.getByTestId('ip-step-6')).toHaveText('One inverted table for everyone: 2^23 entries × 9 bytes = 72 MB.');
  await both(page, '/lab/invpt 64-bit', findings);

  // One small process: the inverted table is the larger one.
  await page.getByTestId('ip-example-2').click();
  await expect(page.getByTestId('ip-answer')).toHaveText('A page table per process takes 128 bytes for the one process. One inverted page table takes 32 KB however many processes run: about 256 times larger here, because the virtual address space is small and there are few processes.');
  await expect(page.getByTestId('ip-step-7')).toHaveText('Inverted ÷ conventional = 256.');
  await both(page, '/lab/invpt one small process', findings);

  await page.getByTestId('ip-example-3').click();
  await expect(page.getByTestId('ip-answer')).toContainText('One inverted page table takes 1 GB however many processes run: about 64 times larger here');

  // The inverted table does not change with the number of processes; mistakes keep the last answer.
  await page.getByTestId('ip-example-0').click();
  await page.getByTestId('ip-processes').fill('50');
  await expect(page.getByTestId('ip-answer')).toHaveText('A page table per process takes 3 MB each, 150 MB for all 50 processes. One inverted page table takes 1 MB however many processes run: about 150 times smaller.');
  await page.getByTestId('ip-processes').fill('300');
  await expect(page.getByTestId('ip-error')).toHaveText('300 processes need at least 9 process-id bits to tell them apart. Showing the last answer that worked.');
  await expect(page.getByTestId('ip-answer')).toContainText('150 MB for all 50 processes');
  await page.getByTestId('ip-processes').fill('50');
  await page.getByTestId('ip-page').fill('3');
  await expect(page.getByTestId('ip-error')).toContainText('Page size must be a power of two from 1 to 4096 KB');
  await page.getByTestId('ip-page').fill('4');
  await page.getByTestId('ip-virtual').fill('12');
  await expect(page.getByTestId('ip-error')).toContainText('A 4 KB page needs 12 offset bits, so the virtual address must be longer than 12 bits.');
  await page.getByTestId('ip-virtual').fill('32');
  await expect(page.getByTestId('ip-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=invpt&seed=7');
  const set = practiceSet(7, 5, ['invpt']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Inverted page table');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
