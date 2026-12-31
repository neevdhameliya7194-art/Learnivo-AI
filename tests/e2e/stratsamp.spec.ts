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

test('Stratified sampling lab: shares, standard errors, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('neyman allocation');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 820');
  await page.getByTestId('lab-stratified').click();
  await expect(page).toHaveURL(/\/lab\/stratsamp$/);

  await expect(page.getByTestId('sts-answer')).toHaveText('Take 38 from Day scholar, 37 from Hostel and 25 from PG. The standard error is 1.49, against 1.749 with shares by size and 2.442 for a plain random sample.');
  await expect(page.getByTestId('sts-equal')).toHaveText('A plain random sample needs 230 people to be as exact as these 100.');
  await expect(page.getByTestId('sts-mean')).toHaveText('Mean of the whole population: 54.');
  await both(page, '/lab/stratsamp hostel', findings);
  await page.getByTestId('sts-example-1').click();
  await expect(page.getByTestId('sts-answer')).toHaveText('Take 25 from Year 1, 15 from Year 2 and 10 from Year 3. Shares by size are the same here. The standard error is 1.654, against 1.972 for a plain random sample.');
  // Mistakes keep the last answer.
  await page.getByTestId('sts-n').fill('2');
  await expect(page.getByTestId('sts-error')).toHaveText('The sample is a whole number from 3 (one for each group) to 999. Showing the last answer that worked.');
  await expect(page.getByTestId('sts-answer')).toContainText('Take 25');
  await page.getByTestId('sts-n').fill('60');
  await expect(page.getByTestId('sts-error')).toHaveCount(0);
  await expect(page.getByTestId('sts-answer')).toContainText('Take 30 from Year 1, 18 from Year 2 and 12 from Year 3.');
  await page.getByTestId('sts-example-2').click();
  await expect(page.getByTestId('sts-answer')).toContainText('2.312, against 2.31 for');
  await both(page, '/lab/stratsamp alike', findings);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=stratsamp&seed=7');
  const set = practiceSet(7, 5, ['stratsamp']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Stratified sampling');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
