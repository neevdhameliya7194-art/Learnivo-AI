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

test('Coupon collector lab: averages, chances, repeatable runs, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('sticker');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 553');
  await page.getByTestId('lab-coupon').click();
  await expect(page).toHaveURL(/\/lab\/coupon$/);

  await expect(page.getByTestId('cc-answer')).toHaveText('All 6 coupons take 14.7 packets on average. After 15, the chance of being finished is 64.42%.');
  await expect(page.getByTestId('cc-line').nth(5)).toHaveText('For a chance of at least 90%, plan on 23 packets.');
  await expect(page.getByTestId('cc-run')).toHaveText('Run 1 took 9 packets: 6 new and 3 repeats.');
  await expect(page.getByTestId('cc-packets')).toHaveText('[1] [4] [6] 6 [2] 4 [3] 2 [5]');
  await both(page, '/lab/coupon die', findings);
  await page.getByTestId('cc-again').click();
  await expect(page.getByTestId('cc-run')).toHaveText('Run 2 took 8 packets: 6 new and 2 repeats.');

  await page.getByTestId('cc-example-1').click();
  await expect(page.getByTestId('cc-answer')).toHaveText('All 50 coupons take 225 packets on average. After 225, the chance of being finished is 57.89%.');
  await both(page, '/lab/coupon 50 stickers', findings);
  await page.getByTestId('cc-example-2').click();
  await expect(page.getByTestId('cc-line').nth(2)).toHaveText('Adding the waits: 50/5 + 50/4 + 50/3 + 50/2 + 50/1 = 114.2.');
  await page.getByTestId('cc-example-3').click();
  await expect(page.getByTestId('cc-answer')).toHaveText('25 different coupons out of 50 take 34.16 packets on average. After 35, the chance of being finished is 66.96%.');
  await both(page, '/lab/coupon half', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cc-goal').fill('51');
  await expect(page.getByTestId('cc-error')).toHaveText('The goal must be 1 to 50 different coupons. Showing the last answer that worked.');
  await expect(page.getByTestId('cc-answer')).toContainText('25 different coupons out of 50');
  await page.getByTestId('cc-goal').fill('50');
  await expect(page.getByTestId('cc-error')).toHaveCount(0);
  await expect(page.getByTestId('cc-answer')).toContainText('All 50 coupons take 225 packets on average.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=coupon&seed=7');
  const set = practiceSet(7, 5, ['coupon']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Coupon collector');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
