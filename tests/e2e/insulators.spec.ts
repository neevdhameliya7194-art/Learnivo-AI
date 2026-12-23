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

test('Insulator string lab: shares, guard ring, even string, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('suspension discs');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 564');
  await page.getByTestId('lab-insulator').click();
  await expect(page).toHaveURL(/\/lab\/insulators$/);

  await expect(page.getByTestId('is-answer')).toHaveText('The disc next to the line carries 7.407 kV, within its limit of 11 kV. String efficiency 85.74%.');
  await expect(page.getByTestId('is-working').nth(3)).toHaveText('Voltages from the tower down: 5.519, 6.126, 7.407 kV.');
  await expect(page.getByTestId('is-working').nth(6)).toHaveText('Fewest discs for 33 kV: 2.');
  await both(page, '/lab/insulators 33 kV', findings);

  await page.getByTestId('is-example-1').click();
  await expect(page.getByTestId('is-answer')).toHaveText('The disc next to the line carries 20.76 kV, more than its limit of 18 kV. String efficiency 40.79%.');
  await both(page, '/lab/insulators over the limit', findings);
  await page.getByTestId('is-example-2').click();
  await expect(page.getByTestId('is-answer')).toHaveText('The disc next to the line carries 16.9 kV, within its limit of 18 kV. String efficiency 50.11%.');
  await both(page, '/lab/insulators guard ring', findings);
  await page.getByTestId('is-example-3').click();
  await expect(page.getByTestId('is-answer')).toHaveText('Every disc carries 9.526 kV, within its limit of 11 kV. String efficiency 100%.');

  // Mistakes keep the last answer.
  await page.getByTestId('is-discs').fill('13');
  await expect(page.getByTestId('is-error')).toHaveText('The number of discs must be a whole number from 1 to 12. Showing the last answer that worked.');
  await expect(page.getByTestId('is-answer')).toContainText('9.526 kV');
  await page.getByTestId('is-discs').fill('1');
  await expect(page.getByTestId('is-error')).toHaveCount(0);
  await expect(page.getByTestId('is-answer')).toHaveText('The only disc carries 38.11 kV, more than its limit of 11 kV. String efficiency 100%.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=insulators&seed=7');
  const set = practiceSet(7, 5, ['insulators']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Insulator string');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
