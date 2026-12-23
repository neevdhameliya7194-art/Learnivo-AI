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

test('Column compression lab: dictionary, runs, offsets, differences, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('frame of reference');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 625');
  await page.getByTestId('lab-column').click();
  await expect(page).toHaveURL(/\/lab\/colstore$/);

  await expect(page.getByTestId('cs-answer')).toHaveText('Dictionary is the smallest: 152 bits instead of 640, 4.21 times smaller.');
  await expect(page.getByTestId('cs-stored')).toContainText('Dictionary: 0 = Pune, 1 = Delhi, 2 = Surat');
  await expect(page.getByTestId('cs-working')).toHaveText('3 different values need 2 bits per code: 3 × 40 + 16 × 2 = 152 bits.');
  await expect(page.getByTestId('cs-method-delta')).toHaveCount(0);
  await both(page, '/lab/colstore cities', findings);
  await page.getByTestId('cs-method-rle').click();
  await expect(page.getByTestId('cs-working')).toHaveText('14 runs × (40 + 16) bits = 784 bits.');
  await page.getByTestId('cs-sorted').click();
  await expect(page.getByTestId('cs-stored')).toHaveText('(Delhi, 4) (Pune, 8) (Surat, 4)');
  await page.getByTestId('cs-typed').click();

  await page.getByTestId('cs-example-1').click();
  await expect(page.getByTestId('cs-answer')).toHaveText('Delta is the smallest: 65 bits instead of 384, 5.91 times smaller.');
  await page.getByTestId('cs-method-delta').click();
  await expect(page.getByTestId('cs-stored')).toContainText('Differences: +1 +1 +2 +1');
  await both(page, '/lab/colstore numbers', findings);
  await page.getByTestId('cs-example-3').click();
  await expect(page.getByTestId('cs-answer')).toHaveText('Run-length is the smallest: 64 bits instead of 640, 10 times smaller.');
  await page.getByTestId('cs-example-4').click();
  await expect(page.getByTestId('cs-answer')).toHaveText('Nothing is smaller than the plain column here: 144 bits.');

  // Mistakes keep the last answer.
  await page.getByTestId('cs-text').fill('7');
  await expect(page.getByTestId('cs-error')).toHaveText('Type at least 2 values with commas between them. Showing the last answer that worked.');
  await expect(page.getByTestId('cs-answer')).toContainText('144 bits');
  await page.getByTestId('cs-text').fill('1000, 1003, 1001, 1007');
  await expect(page.getByTestId('cs-error')).toHaveCount(0);
  await expect(page.getByTestId('cs-answer')).toHaveText('Frame of reference is the smallest: 44 bits instead of 128, 2.91 times smaller.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=colstore&seed=7');
  const set = practiceSet(7, 5, ['colstore']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Column store compression');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
