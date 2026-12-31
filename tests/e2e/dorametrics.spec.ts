import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The DORA metrics lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('DORA metrics lab: four measures, timeline, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dora');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 804');
  await page.getByTestId('lab-dora').click();
  await expect(page).toHaveURL(/\/lab\/dorametrics$/);

  await expect(page.getByTestId('do-answer')).toHaveText('2 deployments a week, median lead time 24 h, change failure rate 37.5%, median time to restore 4 h.');
  await expect(page.getByTestId('do-steps')).toContainText('Lead times in order: 12, 18, 20, 22, 26, 30, 48, 90. The median is 24 h.');
  await expect(page.getByTestId('do-table')).toContainText('33.25');
  await expect(page.getByTestId('do-gap')).toHaveText('Longest wait between two deployments: 4 days.');
  await both(page, '/lab/dorametrics twice a week', findings);
  await page.getByTestId('do-example-2').click();
  await expect(page.getByTestId('do-answer')).toHaveText('10 deployments a week, median lead time 2.25 h, change failure rate 10%, median time to restore 0.5 h.');
  await both(page, '/lab/dorametrics small and often', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('do-log').fill('1:2 8:3');
  await expect(page.getByTestId('do-error')).toContainText('Day 8 is outside the period of 7 days.');
  await expect(page.getByTestId('do-answer')).toContainText('10 deployments a week');
  await page.getByTestId('do-example-1').click();
  await expect(page.getByTestId('do-error')).toHaveCount(0);
  await expect(page.getByTestId('do-answer')).toHaveText('0.4667 deployments a week, median lead time 375 h, change failure rate 50%, median time to restore 36 h.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dorametrics&seed=7');
  const set = practiceSet(7, 5, ['dorametrics']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('DORA metrics');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
