import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The shift-register lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Shift-register lab: LFSR, ring and Johnson counters, stepping, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('johnson');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 142');
  await page.getByTestId('lab-shift-register').click();
  await expect(page).toHaveURL(/\/lab\/shiftreg$/);

  await expect(page.getByTestId('sr-answer')).toHaveText('LFSR: period 15, the most possible; output 000100110101111.');
  await expect(page.getByTestId('sr-line').nth(1)).toHaveText('Feedback polynomial x^4 + x^3 + 1 (a tap at bit t gives the term x^t)');
  await expect(page.getByTestId('lab-note')).toHaveText('Clock 0: 1000. Feedback 0 goes into Q1 on the next clock; output Q4 = 0.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Clock 2: 0010. Feedback 1 goes into Q1 on the next clock; output Q4 = 0.');
  await expect(page.getByTestId('sr-table')).toContainText('1001');
  await both(page, '/lab/shiftreg lfsr', findings);

  await page.getByTestId('sr-example-1').click();
  await expect(page.getByTestId('sr-answer')).toHaveText('LFSR: period 6, out of a best of 15; output 000101.');
  await page.getByTestId('sr-example-3').click();
  await expect(page.getByTestId('sr-answer')).toHaveText('Johnson counter: period 8, the most possible; output 00001111.');
  await expect(page.getByTestId('sr-taps')).toHaveCount(0);
  await page.getByTestId('sr-seed').fill('0100');
  await expect(page.getByTestId('sr-line').last()).toContainText('runs in an unused cycle');
  await page.getByTestId('sr-kind-ring').click();
  await page.getByTestId('sr-seed').fill('1000');
  await expect(page.getByTestId('sr-answer')).toHaveText('Ring counter: period 4, the most possible; output 0001.');
  await both(page, '/lab/shiftreg ring', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('sr-kind-lfsr').click();
  await page.getByTestId('sr-taps').fill('2, 3');
  await expect(page.getByTestId('sr-error')).toContainText('Tap 4, the output bit, must be in the list');
  await expect(page.getByTestId('sr-answer')).toContainText('Ring counter: period 4');
  await page.getByTestId('sr-taps').fill('3, 4');
  await expect(page.getByTestId('sr-error')).toHaveCount(0);
  await expect(page.getByTestId('sr-answer')).toContainText('LFSR: period 15');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=shiftreg&seed=7');
  const set = practiceSet(7, 5, ['shiftreg']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Shift-register counters');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
