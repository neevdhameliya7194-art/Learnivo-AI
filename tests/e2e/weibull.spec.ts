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

test('Weibull life analysis lab: fit, reliability, early failures and wear-out, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('weibull');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 568');
  await page.getByTestId('lab-weibull').click();
  await expect(page).toHaveURL(/\/lab\/weibull$/);

  await expect(page.getByTestId('wb-answer')).toHaveText('β = 1.427 and η = 76.35: wear-out. The chance of lasting 50 is 57.89%, and 10% have failed by 15.77.');
  await expect(page.getByTestId('wb-line').nth(6)).toHaveText('After surviving 40: R(90)/R(40) = 0.4202 chance of lasting 50 more, against 0.5789 for a new one.');
  await expect(page.getByTestId('wb-table')).toContainText('0.1094');
  await both(page, '/lab/weibull textbook', findings);

  await page.getByTestId('wb-example-1').click();
  await expect(page.getByTestId('wb-answer')).toContainText('β = 0.5251 and η = 132.5: early failures.');
  await expect(page.getByTestId('wb-line').nth(3)).toContainText('It is falling, so weak parts fail early.');
  await both(page, '/lab/weibull early', findings);
  await page.getByTestId('wb-example-2').click();
  await expect(page.getByTestId('wb-answer')).toContainText('The chance of lasting 500 is 79.53%, and 10% have failed by 419.');
  await both(page, '/lab/weibull bearings', findings);
  await page.getByTestId('wb-age').fill('0');
  await expect(page.getByTestId('wb-line')).toHaveCount(6);

  // Mistakes keep the last answer.
  await page.getByTestId('wb-times').fill('5, 5, 5');
  await expect(page.getByTestId('wb-error')).toHaveText('All the times are the same, so no line can be fitted. At least two must differ. Showing the last answer that worked.');
  await expect(page.getByTestId('wb-answer')).toContainText('β = 4.392');
  await page.getByTestId('wb-times').fill('5, 6, 8');
  await expect(page.getByTestId('wb-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=weibull&seed=7');
  const set = practiceSet(7, 5, ['weibull']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Weibull life analysis');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
