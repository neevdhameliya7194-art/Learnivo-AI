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

test('Meter range lab: shunt, multiplier, loading, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('galvanometer');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 804');
  await page.getByTestId('lab-meter').click();
  await expect(page).toHaveURL(/\/lab\/meterext$/);

  await expect(page.getByTestId('mx-answer')).toHaveText('Put a shunt of 0.1001 Ω across the coil to read up to 1 A. The finished ammeter has 0.1 Ω.');
  await expect(page.getByTestId('mx-reading')).toHaveText('The meter shows 0.597 A. Without it the value is 0.6 A, so it reads 0.4975% low.');
  await both(page, '/lab/meterext ammeter', findings);
  await page.getByTestId('mx-example-1').click();
  await expect(page.getByTestId('mx-answer')).toHaveText('Put a multiplier of 9900 Ω in series with the coil to read up to 10 V. The finished voltmeter has 10000 Ω.');
  await expect(page.getByTestId('mx-reading')).toHaveText('The meter shows 4 V. Without it the value is 6 V, so it reads 33.33% low.');
  await both(page, '/lab/meterext voltmeter', findings);
  await page.getByTestId('mx-example-2').click();
  await expect(page.getByTestId('mx-reading')).toContainText('reads 2.439% low');
  await page.getByTestId('mx-example-3').click();
  await expect(page.getByTestId('mx-reading')).toHaveText('The needle hits the end stop: the meter would have to show 0.5714 A, more than its 0.1 A range.');
  await both(page, '/lab/meterext over range', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('mx-range').fill('0.001');
  await expect(page.getByTestId('mx-error')).toHaveText('The movement alone already reads up to 0.001 A. Choose a larger range. Showing the last answer that worked.');
  await expect(page.getByTestId('mx-answer')).toContainText('a shunt of 1.01 Ω');
  await page.getByTestId('mx-range').fill('2');
  await expect(page.getByTestId('mx-error')).toHaveCount(0);
  await expect(page.getByTestId('mx-answer')).toContainText('read up to 2 A');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=meterext&seed=7');
  const set = practiceSet(7, 5, ['meterext']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Shunts, multipliers and loading');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
