import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('I/O buffering lab: none, single, double and circular, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('circular buffer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 820');
  await page.getByTestId('lab-buffering').click();
  await expect(page).toHaveURL(/\/lab\/iobuffer$/);

  await expect(page.getByTestId('ib-answer')).toHaveText('6 blocks take 74 ms with a single buffer; the process waits for 20 ms of it. That is 34 ms less than without a buffer.');
  await expect(page.getByTestId('ib-steady')).toHaveText('In the long run, one block every max(T, C) + M = max(10, 8) + 1 = 11 ms.');
  await both(page, '/lab/iobuffer single', findings);
  await page.getByTestId('ib-buffers-2').click();
  await expect(page.getByTestId('ib-answer')).toContainText('6 blocks take 69 ms with a double buffer');
  await expect(page.getByTestId('ib-steady')).toHaveText('In the long run, one block every max(T, C + M) = max(10, 9) = 10 ms.');
  await page.getByTestId('ib-example-2').click();
  await expect(page.getByTestId('ib-answer')).toContainText('8 blocks take 101 ms with a circular buffer of 3');
  await expect(page.getByTestId('ib-steady')).toContainText('no single rule fits');
  await both(page, '/lab/iobuffer uneven', findings);
  await page.getByTestId('ib-example-3').click();
  await expect(page.getByTestId('ib-answer')).toHaveText('6 blocks take 108 ms with no buffer; the process waits for 60 ms of it.');
  await both(page, '/lab/iobuffer none', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('ib-work').fill('8');
  await expect(page.getByTestId('ib-error')).toHaveText('Give the work time of 2 to 10 blocks, with spaces between them. Showing the last answer that worked.');
  await expect(page.getByTestId('ib-answer')).toContainText('108 ms');
  await page.getByTestId('ib-work').fill('8 8');
  await expect(page.getByTestId('ib-error')).toHaveCount(0);
  await expect(page.getByTestId('ib-answer')).toContainText('2 blocks take 36 ms with no buffer');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=iobuffer&seed=7');
  const set = practiceSet(7, 5, ['iobuffer']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Buffering of input and output');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
