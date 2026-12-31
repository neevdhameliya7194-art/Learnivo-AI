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

test('Error budget lab: incidents, burn rate, alerts, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('objectives');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 813');
  await page.getByTestId('lab-slo').click();
  await expect(page).toHaveURL(/\/lab\/errbudget$/);

  await expect(page.getByTestId('eb-answer')).toHaveText('99.9% over 30 days allows 43.2 minutes of full failure. 26 are used and 17.2 (39.81%) are left.');
  await expect(page.getByTestId('eb-sli')).toHaveText('Measured: 99.9398% of the requests succeeded. Goal: 99.9%.');
  await expect(page.getByTestId('eb-alert-0')).toHaveText('1: 1 h rule after 51.84 s, 6 h rule after 2.16 min, 72 h rule after 4.32 min.');
  await expect(page.getByTestId('eb-rules')).toContainText('14.4');
  await both(page, '/lab/errbudget two incidents', findings);

  await page.getByTestId('eb-example-1').click();
  await expect(page.getByTestId('eb-answer')).toHaveText('99.9% over 30 days allows 43.2 minutes of full failure. 54.7 are used, so the goal is missed. The budget was gone on day 12.');
  await expect(page.getByTestId('eb-alert-1')).toHaveText('2: 6 h rule after 3.6 h, 72 h rule after 7.2 h.');
  await both(page, '/lab/errbudget missed', findings);
  await page.getByTestId('eb-example-2').click();
  await expect(page.getByTestId('eb-alert-0')).toHaveText('1: 72 h rule after 2.333 days.');
  await page.getByTestId('eb-example-3').click();
  await expect(page.getByTestId('eb-answer')).toContainText('99.99% over 30 days allows 4.32 minutes');
  await expect(page.getByTestId('eb-nines')).toContainText('99.95%');

  // Mistakes keep the last answer.
  await page.getByTestId('eb-slo').fill('100');
  await expect(page.getByTestId('eb-error')).toHaveText('The goal must be 50 to 99.999%. A goal of 100% leaves no budget at all. Showing the last answer that worked.');
  await expect(page.getByTestId('eb-answer')).toContainText('99.99% over 30 days');
  await page.getByTestId('eb-slo').fill('99');
  await page.getByTestId('eb-incidents').fill('1 5 1');
  await expect(page.getByTestId('eb-error')).toHaveCount(0);
  await expect(page.getByTestId('eb-answer')).toContainText('99% over 30 days allows 432 minutes');
  await expect(page.getByTestId('eb-alert-0')).toHaveText('1: no alert. It uses the budget too slowly or for too short a time.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=errbudget&seed=7');
  const set = practiceSet(7, 5, ['errbudget']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('SLO and error budget');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
