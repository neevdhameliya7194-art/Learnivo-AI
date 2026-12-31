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

test('Simpson’s paradox lab: kidney stones, branches, no paradox, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('kidney-stone');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 774');
  await page.getByTestId('lab-simpson’s').click();
  await expect(page).toHaveURL(/\/lab\/simpsonpara$/);

  await expect(page.getByTestId('sp-answer')).toHaveText('Overall B looks better (82.57% against 78%), but A is better in every group. This is Simpson’s paradox.');
  await expect(page.getByTestId('sp-table')).toContainText('93.1%');
  await expect(page.getByTestId('sp-mix-a')).toHaveText('A’s tries: 24.86% Small stones, 75.14% Large stones.');
  await expect(page.getByTestId('sp-adjusted')).toHaveText('If both had the same mix of groups as everyone together, A would succeed 83.25% of the time and B 77.89%.');
  await both(page, '/lab/simpsonpara kidney stones', findings);
  await page.getByTestId('sp-example-1').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('Overall A looks better (74% against 36%), but B is better in every group. This is Simpson’s paradox.');
  await both(page, '/lab/simpsonpara branches', findings);
  await page.getByTestId('sp-example-2').click();
  await expect(page.getByTestId('sp-answer')).toHaveText('Overall A looks better (75% against 50%), and A is also better in every group. No paradox.');
  await both(page, '/lab/simpsonpara no paradox', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('sp-groups').fill('Easy: 9/8, 1/2');
  await expect(page.getByTestId('sp-error')).toHaveText('Give 2 to 4 groups, one on each line. Showing the last answer that worked.');
  await expect(page.getByTestId('sp-answer')).toContainText('No paradox.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=simpsonpara&seed=7');
  const set = practiceSet(7, 5, ['simpsonpara']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Simpson’s paradox');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
