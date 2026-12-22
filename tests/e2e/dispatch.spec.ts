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

test('Economic load dispatch lab: equal incremental cost, limits, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('dispatch');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 536');
  await page.getByTestId('lab-economic').click();
  await expect(page).toHaveURL(/\/lab\/dispatch$/);

  await expect(page.getByTestId('ed-answer')).toHaveText('Share 850 MW as 393.2, 334.6, 122.2 MW, at λ = 9.148 ₹/MWh. It costs ₹8194.4 an hour.');
  await expect(page.getByTestId('ed-line').nth(2)).toHaveText('Every unit is within its limits, so this is the answer.');
  await both(page, '/lab/dispatch three', findings);

  await page.getByTestId('ed-example-1').click();
  await expect(page.getByTestId('ed-answer')).toHaveText('Share 850 MW as 600, 187.1, 62.9 MW, at λ = 8.576 ₹/MWh. It costs ₹7252.8 an hour.');
  await expect(page.getByTestId('ed-line').nth(2)).toContainText('Unit 1 is held at its most, 600 MW. The others share the remaining 250 MW at λ = 8.576.');
  await both(page, '/lab/dispatch limit', findings);
  await page.getByTestId('ed-demand').fill('1200');
  await expect(page.getByTestId('ed-answer')).toContainText('with every unit at a limit');

  // Mistakes keep the last answer.
  await page.getByTestId('ed-demand').fill('1300');
  await expect(page.getByTestId('ed-error')).toHaveText('The demand must be from 300 to 1200 MW, the least and the most these units can give together. Showing the last answer that worked.');
  await expect(page.getByTestId('ed-answer')).toContainText('Share 1200 MW');
  await page.getByTestId('ed-demand').fill('500');
  await expect(page.getByTestId('ed-error')).toHaveCount(0);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=dispatch&seed=7');
  const set = practiceSet(7, 5, ['dispatch']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Economic load dispatch');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
