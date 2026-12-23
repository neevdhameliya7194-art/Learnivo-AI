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

test('FIFO depth lab: bursts, late pointers, overflow, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('asynchronous fifo');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 650');
  await page.getByTestId('lab-fifo').click();
  await expect(page).toHaveURL(/\/lab\/fifodepth$/);

  await expect(page.getByTestId('fd-answer')).toHaveText('The FIFO needs 51 words. The next power of two is 64.');
  await expect(page.getByTestId('fd-run')).toHaveText('Longest run without a gap: 120 words. At 80 MHz it lasts 1.5 µs.');
  await expect(page.getByTestId('fd-read')).toHaveText('The reader can take in that time: 1.5 × 50 = 75 words.');
  await expect(page.getByTestId('fd-stay')).toHaveText('Must wait in the FIFO: 120 − 75, rounded up = 45.');
  await expect(page.getByTestId('fd-late')).toHaveText('Late pointers: the reader sees a word 2 read clocks late (+4). The writer sees a free place 2 write clocks late (+2).');
  await expect(page.getByTestId('fd-bits')).toHaveText('Together 51. Depth 64 = 2^6: 6 address bits, and pointers of 7 bits.');
  await both(page, '/lab/fifodepth two clocks', findings);
  await page.getByTestId('fd-touch').click();
  await expect(page.getByTestId('fd-answer')).toHaveText('The FIFO needs 96 words. The next power of two is 128.');

  await page.getByTestId('fd-example-1').click();
  await expect(page.getByTestId('fd-answer')).toHaveText('The FIFO needs 32 words. The next power of two is 32.');
  await expect(page.getByTestId('fd-run')).toHaveText('Longest run without a gap: 160 words (two bursts of 80). At 100 MHz it lasts 1.6 µs.');
  await expect(page.getByTestId('fd-late')).toHaveCount(0);
  await both(page, '/lab/fifodepth same clock', findings);
  await page.getByTestId('fd-example-2').click();
  await expect(page.getByTestId('fd-stay')).toHaveText('The reader is fast enough: 1 place for the word on its way.');
  await page.getByTestId('fd-example-3').click();
  await expect(page.getByTestId('fd-answer')).toHaveText('No depth is enough: on average 64 million words come in every second, but only 50 million can go out.');
  await expect(page.getByTestId('fd-over')).toHaveText('The gaps are too short to empty the FIFO: 80 words in 100 write clocks is 64 million words per second.');
  await both(page, '/lab/fifodepth overflow', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('fd-period').fill('50');
  await expect(page.getByTestId('fd-error')).toHaveText('80 words need at least 80 write clocks, so the time from burst to burst cannot be 50. Showing the last answer that worked.');
  await expect(page.getByTestId('fd-answer')).toContainText('No depth is enough');
  await page.getByTestId('fd-period').fill('200');
  await expect(page.getByTestId('fd-error')).toHaveCount(0);
  await expect(page.getByTestId('fd-answer')).toHaveText('The FIFO needs 36 words. The next power of two is 64.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fifodepth&seed=7');
  const set = practiceSet(7, 5, ['fifodepth']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('FIFO depth');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
