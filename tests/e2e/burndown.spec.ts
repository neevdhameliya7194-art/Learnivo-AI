import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The sprint burndown lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Sprint burndown lab: ahead, behind with added scope, done, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('scrum');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 318');
  await page.getByTestId('lab-sprint').click();
  await expect(page).toHaveURL(/\/lab\/burndown$/);

  await expect(page.getByTestId('bd-answer')).toHaveText('Day 4 of 10: 22 points left against 24 ideal, 2 ahead; on pace to finish on day 8.889.');
  await expect(page.getByTestId('bd-line').nth(3)).toHaveText('At that rate the last points go on day 8.889 (22 ÷ 4.5 = 4.889 more days)');
  await expect(page.getByTestId('bd-line').nth(4)).toHaveText('To finish on day 10, the team needs 3.667 points a day for the last 6 days');
  await expect(page.getByTestId('bd-table')).toContainText('22');
  await both(page, '/lab/burndown ahead', findings);

  await page.getByTestId('bd-example-1').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('Day 3 of 6: 25 points left against 15 ideal, 10 behind; on pace to finish on day 18.');
  await expect(page.getByTestId('bd-line').nth(5)).toHaveText('Work left went up on day 2: scope was added or tasks re-estimated, which the ideal line does not show');
  await both(page, '/lab/burndown scope added', findings);
  await page.getByTestId('bd-example-2').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('Done on day 10 of 10.');
  await expect(page.getByTestId('bd-line').nth(4)).toHaveText('The sprint is over and every point was finished');
  await page.getByTestId('bd-example-3').click();
  await expect(page.getByTestId('bd-answer')).toHaveText('The sprint ended with 3 of 20 points not done.');

  // Mistakes keep the last answer.
  await page.getByTestId('bd-left').fill('15 11 8 3 1');
  await expect(page.getByTestId('bd-error')).toHaveText('There are 5 daily values but the sprint has only 4 days. Showing the last answer that worked.');
  await expect(page.getByTestId('bd-answer')).toHaveText('The sprint ended with 3 of 20 points not done.');
  await page.getByTestId('bd-days').fill('5');
  await expect(page.getByTestId('bd-error')).toHaveCount(0);
  await expect(page.getByTestId('bd-answer')).toHaveText('The sprint ended with 1 of 20 points not done.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=burndown&seed=7');
  const set = practiceSet(7, 5, ['burndown']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Sprint burndown');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
